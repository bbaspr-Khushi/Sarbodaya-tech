import { LevelId } from '../../data/platformContent';
import {
  GUEST_QUIZ_ACTOR_ID,
  isValidLearnerUid,
  localDb,
  PersistedQuizAttemptRecord,
  QuizAttemptActorScope,
  QuizAttemptDatabaseAdapter,
} from '../localDb';
import {
  MAX_QUIZ_ATTEMPTS,
  QuestionReviewResult,
  QuizScoringResult,
} from './quizEngine';

export type QuizAttemptPersistenceMode = 'indexeddb_local';
export type QuizAttemptSyncPreviewState =
  | 'local_indexeddb'
  | 'simulated_offline'
  | 'simulated_pending_sync';

export interface QuizAttemptRecord extends Omit<PersistedQuizAttemptRecord, 'questionResults'> {
  questionResults: QuestionReviewResult[];
}

export interface QuizRetryStatus {
  attemptsUsed: number;
  maxAttempts: number;
  remainingAttempts: number;
  isExhausted: boolean;
}

export interface LoadedQuizScopeState {
  scopeKey: string;
  actor: QuizAttemptActorScope;
  attempts: QuizAttemptRecord[];
  retryStatus: QuizRetryStatus;
  corruptedCount: number;
}

export interface RecordQuizAttemptInput {
  submissionId: string;
  uid: string | null | undefined;
  levelId: LevelId;
  moduleIndex?: number;
  quizTitle: string;
  scoring: QuizScoringResult;
  selectedAnswers: Record<string, number>;
  completedAtIso?: string;
  completedAtLabel?: string;
  syncPreviewState: QuizAttemptSyncPreviewState;
}

export type RecordQuizAttemptOutcome =
  | {
      ok: true;
      record: QuizAttemptRecord;
      attempts: QuizAttemptRecord[];
      retryStatus: QuizRetryStatus;
    }
  | {
      ok: false;
      reason: 'max_attempts_reached' | 'duplicate_submission';
      retryStatus: QuizRetryStatus;
    };

export interface QuizAttemptStateAdapter {
  isSupported(): boolean;
  getScopeKey(uid: string | null | undefined, levelId: LevelId, moduleIndex?: number): string;
  loadScopeState(
    uid: string | null | undefined,
    levelId: LevelId,
    moduleIndex?: number
  ): Promise<LoadedQuizScopeState>;
  recordAttempt(input: RecordQuizAttemptInput): Promise<RecordQuizAttemptOutcome>;
  markCompletionConfirmed(
    uid: string | null | undefined,
    levelId: LevelId,
    moduleIndex: number | undefined,
    attemptId: string,
    persistedToFirestore: boolean
  ): Promise<QuizAttemptRecord | null>;
}

const VALID_LEVELS = new Set<LevelId>(['basic', 'intermediate', 'advanced']);

export function resolveQuizActorScope(uid: string | null | undefined): QuizAttemptActorScope {
  if (typeof uid === 'string' && isValidLearnerUid(uid)) {
    return {
      actorType: 'authenticated',
      uid,
    };
  }
  return {
    actorType: 'guest',
    uid: GUEST_QUIZ_ACTOR_ID,
  };
}

export function buildQuizScopeKey(
  uid: string | null | undefined,
  levelId: LevelId,
  moduleIndex?: number
): string {
  const actor = resolveQuizActorScope(uid);
  const actorPart =
    actor.actorType === 'authenticated' ? `uid:${actor.uid}` : 'guest';
  const modulePart =
    typeof moduleIndex === 'number' && Number.isInteger(moduleIndex) && moduleIndex >= 0
      ? `m${moduleIndex}`
      : 'level';
  return `${actorPart}__${levelId}__${modulePart}`;
}

export function buildQuizAttemptId(
  scopeKey: string,
  attemptNumber: number,
  submissionId: string
): string {
  return `quiz__${scopeKey}__a${attemptNumber}__${submissionId}`;
}

export function formatAttemptTimestamp(date: Date): { iso: string; label: string } {
  const iso = date.toISOString();
  try {
    const label = new Intl.DateTimeFormat('ne-NP', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
    return { iso, label };
  } catch {
    return { iso, label: iso };
  }
}

export function computeRetryStatus(
  attemptsUsed: number,
  maxAttempts: number = MAX_QUIZ_ATTEMPTS
): QuizRetryStatus {
  const safeUsed = Math.max(0, attemptsUsed);
  const remainingAttempts = Math.max(0, maxAttempts - safeUsed);
  return {
    attemptsUsed: safeUsed,
    maxAttempts,
    remainingAttempts,
    isExhausted: safeUsed >= maxAttempts,
  };
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

/**
 * Validates and sanitizes raw IndexedDB records so corrupted/incomplete entries
 * or cross-user records never crash the UI or leak across UID/guest scopes.
 */
export function parsePersistedQuizAttemptRecord(
  raw: unknown,
  expectedActor: QuizAttemptActorScope,
  expectedScopeKey: string
): QuizAttemptRecord | null {
  if (!isPlainObject(raw)) return null;

  if (raw.scopeKey !== expectedScopeKey) return null;
  if (raw.actorType !== expectedActor.actorType || raw.uid !== expectedActor.uid) return null;

  if (typeof raw.id !== 'string' || !raw.id.trim()) return null;
  if (typeof raw.submissionId !== 'string' || !raw.submissionId.trim()) return null;
  if (!VALID_LEVELS.has(raw.levelId as LevelId)) return null;
  if (typeof raw.quizTitle !== 'string' || !raw.quizTitle.trim()) return null;

  if (
    typeof raw.attemptNumber !== 'number' ||
    !Number.isInteger(raw.attemptNumber) ||
    raw.attemptNumber < 1
  ) {
    return null;
  }

  if (
    typeof raw.totalQuestions !== 'number' ||
    !Number.isInteger(raw.totalQuestions) ||
    raw.totalQuestions < 0 ||
    typeof raw.correctCount !== 'number' ||
    !Number.isInteger(raw.correctCount) ||
    raw.correctCount < 0 ||
    typeof raw.incorrectCount !== 'number' ||
    !Number.isInteger(raw.incorrectCount) ||
    raw.incorrectCount < 0 ||
    typeof raw.unansweredCount !== 'number' ||
    !Number.isInteger(raw.unansweredCount) ||
    raw.unansweredCount < 0 ||
    typeof raw.percentage !== 'number' ||
    !Number.isFinite(raw.percentage) ||
    typeof raw.passed !== 'boolean'
  ) {
    return null;
  }

  if (typeof raw.completedAtIso !== 'string' || Number.isNaN(Date.parse(raw.completedAtIso))) {
    return null;
  }

  if (!Array.isArray(raw.questionResults)) return null;
  const validResults = raw.questionResults.every((res) => {
    if (!isPlainObject(res)) return false;
    if (!isPlainObject(res.question)) return false;
    if (typeof res.question.id !== 'string' || typeof res.question.prompt !== 'string') return false;
    if (res.status !== 'correct' && res.status !== 'incorrect' && res.status !== 'unanswered') {
      return false;
    }
    return typeof res.correctOptionText === 'string';
  });
  if (!validResults) return null;

  const safeAnswers: Record<string, number> = {};
  if (isPlainObject(raw.selectedAnswers)) {
    for (const [qId, optIdx] of Object.entries(raw.selectedAnswers)) {
      if (typeof optIdx === 'number' && Number.isInteger(optIdx) && optIdx >= 0) {
        safeAnswers[qId] = optIdx;
      }
    }
  }

  const moduleIndex =
    typeof raw.moduleIndex === 'number' &&
    Number.isInteger(raw.moduleIndex) &&
    raw.moduleIndex >= 0
      ? raw.moduleIndex
      : undefined;

  const syncPreviewState: QuizAttemptSyncPreviewState =
    raw.syncPreviewState === 'simulated_offline' ||
    raw.syncPreviewState === 'simulated_pending_sync'
      ? raw.syncPreviewState
      : 'local_indexeddb';

  return {
    id: raw.id,
    submissionId: raw.submissionId,
    scopeKey: expectedScopeKey,
    actorType: expectedActor.actorType,
    uid: expectedActor.uid,
    attemptNumber: raw.attemptNumber,
    levelId: raw.levelId as LevelId,
    ...(moduleIndex !== undefined ? { moduleIndex } : {}),
    quizTitle: raw.quizTitle,
    totalQuestions: raw.totalQuestions,
    correctCount: raw.correctCount,
    incorrectCount: raw.incorrectCount,
    unansweredCount: raw.unansweredCount,
    percentage: raw.percentage,
    passed: raw.passed,
    completedAtIso: raw.completedAtIso,
    completedAtLabel:
      typeof raw.completedAtLabel === 'string' && raw.completedAtLabel.trim()
        ? raw.completedAtLabel
        : raw.completedAtIso,
    selectedAnswers: safeAnswers,
    questionResults: raw.questionResults as QuestionReviewResult[],
    completionConfirmed: Boolean(raw.completionConfirmed),
    completionPersistedToFirestore: Boolean(raw.completionPersistedToFirestore),
    persistenceMode: 'indexeddb_local',
    syncStatus: 'local_only',
    syncPreviewState,
  };
}

/**
 * Persistent IndexedDB Quiz Attempt State Adapter (Step 07C-04).
 * - Persists Quiz Attempts in the `quizAttempts` store of `aisikau_offline_db` (v2).
 * - Strictly isolates authenticated UIDs and guest learners (never auto-transfers guest records).
 * - Uses atomic IndexedDB readwrite transactions for attempt counting, duplicate blocking, and saving.
 * - Keeps Cloud Sync disabled (`syncStatus: 'local_only'`).
 */
export class IndexedDbQuizAttemptAdapter implements QuizAttemptStateAdapter {
  private readonly db: QuizAttemptDatabaseAdapter;
  private readonly maxAttempts: number;
  private readonly writeLocks = new Map<string, Promise<unknown>>();

  constructor(
    db: QuizAttemptDatabaseAdapter = localDb,
    maxAttempts: number = MAX_QUIZ_ATTEMPTS
  ) {
    this.db = db;
    this.maxAttempts = maxAttempts;
  }

  isSupported(): boolean {
    return this.db.isSupported();
  }

  getScopeKey(uid: string | null | undefined, levelId: LevelId, moduleIndex?: number): string {
    return buildQuizScopeKey(uid, levelId, moduleIndex);
  }

  private withScopeLock<T>(scopeKey: string, task: () => Promise<T>): Promise<T> {
    const previous = this.writeLocks.get(scopeKey) ?? Promise.resolve();
    const next = previous.then(task, task);
    this.writeLocks.set(
      scopeKey,
      next.catch(() => undefined)
    );
    return next;
  }

  async loadScopeState(
    uid: string | null | undefined,
    levelId: LevelId,
    moduleIndex?: number
  ): Promise<LoadedQuizScopeState> {
    const actor = resolveQuizActorScope(uid);
    const scopeKey = buildQuizScopeKey(uid, levelId, moduleIndex);
    const rawRecords = await this.db.getQuizAttemptsByScopeRaw(scopeKey);

    const attempts: QuizAttemptRecord[] = [];
    let corruptedCount = 0;

    for (const raw of rawRecords) {
      const parsed = parsePersistedQuizAttemptRecord(raw, actor, scopeKey);
      if (parsed) {
        attempts.push(parsed);
      } else {
        corruptedCount += 1;
      }
    }

    attempts.sort((a, b) => b.attemptNumber - a.attemptNumber);

    return {
      scopeKey,
      actor,
      attempts,
      retryStatus: computeRetryStatus(attempts.length, this.maxAttempts),
      corruptedCount,
    };
  }

  async recordAttempt(input: RecordQuizAttemptInput): Promise<RecordQuizAttemptOutcome> {
    const actor = resolveQuizActorScope(input.uid);
    const scopeKey = buildQuizScopeKey(input.uid, input.levelId, input.moduleIndex);

    return this.withScopeLock(scopeKey, async () => {
      const timestamp = formatAttemptTimestamp(new Date());
      const completedAtIso = input.completedAtIso ?? timestamp.iso;
      const completedAtLabel = input.completedAtLabel ?? timestamp.label;

      const txResult = await this.db.saveQuizAttemptTransaction({
        scopeKey,
        maxAttempts: this.maxAttempts,
        submissionId: input.submissionId,
        isValidRecordForScope: (raw) =>
          parsePersistedQuizAttemptRecord(raw, actor, scopeKey) !== null,
        buildRecord: (attemptNumber) => ({
          id: buildQuizAttemptId(scopeKey, attemptNumber, input.submissionId),
          submissionId: input.submissionId,
          scopeKey,
          actorType: actor.actorType,
          uid: actor.uid,
          attemptNumber,
          levelId: input.levelId,
          ...(typeof input.moduleIndex === 'number' && input.moduleIndex >= 0
            ? { moduleIndex: input.moduleIndex }
            : {}),
          quizTitle: input.quizTitle,
          totalQuestions: input.scoring.totalQuestions,
          correctCount: input.scoring.correctCount,
          incorrectCount: input.scoring.incorrectCount,
          unansweredCount: input.scoring.unansweredCount,
          percentage: input.scoring.percentage,
          passed: input.scoring.passed,
          completedAtIso,
          completedAtLabel,
          selectedAnswers: { ...input.selectedAnswers },
          questionResults: input.scoring.questionResults,
          completionConfirmed: false,
          completionPersistedToFirestore: false,
          persistenceMode: 'indexeddb_local',
          syncStatus: 'local_only',
          syncPreviewState: input.syncPreviewState,
        }),
      });

      if (!txResult.ok) {
        return {
          ok: false,
          reason: txResult.reason,
          retryStatus: computeRetryStatus(txResult.totalInScope, this.maxAttempts),
        };
      }

      const freshState = await this.loadScopeState(input.uid, input.levelId, input.moduleIndex);
      const savedRecord =
        freshState.attempts.find((a) => a.id === txResult.record.id) ??
        (txResult.record as QuizAttemptRecord);

      return {
        ok: true,
        record: savedRecord,
        attempts: freshState.attempts,
        retryStatus: freshState.retryStatus,
      };
    });
  }

  async markCompletionConfirmed(
    uid: string | null | undefined,
    levelId: LevelId,
    moduleIndex: number | undefined,
    attemptId: string,
    persistedToFirestore: boolean
  ): Promise<QuizAttemptRecord | null> {
    const actor = resolveQuizActorScope(uid);
    const scopeKey = buildQuizScopeKey(uid, levelId, moduleIndex);

    return this.withScopeLock(scopeKey, async () => {
      const updated = await this.db.updateQuizAttemptCompletionTransaction(
        attemptId,
        scopeKey,
        persistedToFirestore
      );
      if (!updated) return null;
      return parsePersistedQuizAttemptRecord(updated, actor, scopeKey);
    });
  }
}

export const persistentQuizAttemptAdapter = new IndexedDbQuizAttemptAdapter(
  localDb,
  MAX_QUIZ_ATTEMPTS
);
