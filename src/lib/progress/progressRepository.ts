import { LevelId, MethodStepId } from '../../data/platformContent';
import {
  GUEST_ACTOR_ID,
  isValidLearnerUid,
  LearningProgressDatabaseAdapter,
  localDb,
  PracticeAttemptRecord,
} from '../localDb';
import {
  persistentQuizAttemptAdapter,
  QuizAttemptStateAdapter,
} from '../quiz/quizAttemptAdapter';
import {
  CURRICULUM_VERSION,
  getCurriculumLevelMap,
  getCurriculumModuleMap,
  isValidLessonInModule,
  METHOD_STAGE_ORDER,
  VALID_LEVEL_IDS,
} from './curriculumMap';
import {
  APPLY_SUMMARY_MAX_CHARS,
  APPLY_SUMMARY_MIN_NON_WHITESPACE_CHARS,
  calculateLevelProgress,
  calculateModuleProgress,
  calculatePlatformProgress,
  ExpectedActorScope,
  getNonWhitespaceLength,
  LevelProgressSummary,
  ModuleProgressInput,
  ModuleProgressSummary,
  parsePersistedLearnerResumeRecord,
  parsePersistedModuleProgressRecord,
  PersistedLearnerResumeRecord,
  PersistedModuleProgressRecord,
  PlatformProgressSummary,
  ReadOnlyQuizModuleSummary,
  summarizeModuleQuizAttempts,
} from './progressEngine';

export function resolveProgressActorScope(uid: string | null | undefined): ExpectedActorScope {
  if (typeof uid === 'string' && isValidLearnerUid(uid)) {
    return {
      actorType: 'authenticated',
      actorId: `uid:${uid}`,
      uid,
    };
  }
  return {
    actorType: 'guest',
    actorId: GUEST_ACTOR_ID,
    uid: GUEST_ACTOR_ID,
  };
}

export function buildModuleProgressKey(
  actorId: string,
  levelId: LevelId,
  moduleIndex: number
): string {
  return `${actorId}__${levelId}__m${moduleIndex}`;
}

export function buildLevelResumeKey(actorId: string, levelId: LevelId): string {
  return `${actorId}__${levelId}`;
}

export function buildGlobalResumeKey(actorId: string): string {
  return `${actorId}__global`;
}

export interface LoadedModuleProgressResult {
  record: PersistedModuleProgressRecord | null;
  summary: ModuleProgressSummary;
  quizSummary: ReadOnlyQuizModuleSummary;
  corrupted: boolean;
}

export interface LoadedLevelProgressResult {
  summary: LevelProgressSummary;
  recordsByModule: Partial<Record<number, PersistedModuleProgressRecord>>;
  corruptedCount: number;
}

export type StageActionOutcome =
  | {
      ok: true;
      record: PersistedModuleProgressRecord;
      summary: ModuleProgressSummary;
    }
  | {
      ok: false;
      reason:
        | 'invalid_location'
        | 'offline_video_unavailable'
        | 'incomplete_practice_activities'
        | 'apply_requirements_unmet'
        | 'capstone_review_required';
      completedCount?: number;
      totalCount?: number;
      summary?: ModuleProgressSummary;
    };

/**
 * Local IndexedDB v3 Progress & Resume Repository (Step 08-02).
 * - Persists `moduleProgress` and `learnerResume` strictly isolated by actor (`uid:<uid>` vs `__guest__`).
 * - Reads `quizAttempts` via `QuizAttemptStateAdapter` (read-only) and `practiceAttempts` per actor.
 * - Keeps Cloud Sync disabled (`syncStatus: 'local_only'`) until Step 08-05 owner approval.
 */
export class LearningProgressRepository {
  private readonly db: LearningProgressDatabaseAdapter;
  private readonly quizAdapter: QuizAttemptStateAdapter;
  private readonly writeLocks = new Map<string, Promise<unknown>>();

  constructor(
    db: LearningProgressDatabaseAdapter = localDb,
    quizAdapter: QuizAttemptStateAdapter = persistentQuizAttemptAdapter
  ) {
    this.db = db;
    this.quizAdapter = quizAdapter;
  }

  isSupported(): boolean {
    return this.db.isSupported();
  }

  private withLock<T>(lockKey: string, task: () => Promise<T>): Promise<T> {
    const prev = this.writeLocks.get(lockKey) ?? Promise.resolve();
    const next = prev.then(task, task);
    this.writeLocks.set(
      lockKey,
      next.catch(() => undefined)
    );
    return next;
  }

  private async loadPracticeAttemptsForActor(
    actor: ExpectedActorScope
  ): Promise<PracticeAttemptRecord[]> {
    if (actor.actorType === 'authenticated') {
      return this.db.getAttemptsByUser(actor.uid);
    }
    return this.db.getGuestAttempts();
  }

  private extractModulePracticeActivitySets(
    attempts: ReadonlyArray<PracticeAttemptRecord>,
    moduleActivityIds: ReadonlyArray<string>
  ): { completedIds: string[]; attemptedIds: string[] } {
    const allowed = new Set(moduleActivityIds);
    const completedIds: string[] = [];
    const attemptedIds: string[] = [];

    for (const att of attempts) {
      if (!allowed.has(att.activityId)) continue;
      if (att.completed) {
        completedIds.push(att.activityId);
      }
      if (att.submitted || att.completed) {
        attemptedIds.push(att.activityId);
      }
    }

    return { completedIds, attemptedIds };
  }

  private async loadQuizSummaryForModule(
    uid: string | null | undefined,
    levelId: LevelId,
    moduleIndex: number
  ): Promise<ReadOnlyQuizModuleSummary> {
    const modMap = getCurriculumModuleMap(levelId, moduleIndex);
    if (!modMap || !modMap.hasDedicatedQuizQuestions || !this.quizAdapter.isSupported()) {
      return summarizeModuleQuizAttempts([]);
    }
    try {
      const state = await this.quizAdapter.loadScopeState(uid, levelId, moduleIndex);
      return summarizeModuleQuizAttempts(state.attempts);
    } catch {
      return summarizeModuleQuizAttempts([]);
    }
  }

  private buildModuleInput(
    levelId: LevelId,
    moduleIndex: number,
    record: PersistedModuleProgressRecord | null,
    practiceAttempts: ReadonlyArray<PracticeAttemptRecord>,
    watchOfflineVideoBlocked?: boolean
  ): ModuleProgressInput {
    const modMap = getCurriculumModuleMap(levelId, moduleIndex)!;
    const practiceSets = this.extractModulePracticeActivitySets(
      practiceAttempts,
      modMap.practiceActivityIds
    );

    return {
      levelId,
      moduleIndex,
      learnConfirmedLessonIds: record?.learnLessonIds ?? [],
      watchConfirmed: record?.watchConfirmed ?? false,
      watchOfflineVideoBlocked,
      completedPracticeActivityIds: practiceSets.completedIds,
      attemptedPracticeActivityIds: practiceSets.attemptedIds,
      practiceConfirmed: record?.practiceConfirmed ?? false,
      applySummary: record?.applySummary ?? '',
      applyChecklistDone: record?.applyChecklistDone ?? false,
      applyConfirmed: record?.applyConfirmed ?? false,
      capstoneReviewConfirmed: record?.capstoneReviewConfirmed ?? false,
      updatedAt: record?.updatedAt,
    };
  }

  private buildDefaultRecord(
    actor: ExpectedActorScope,
    levelId: LevelId,
    moduleIndex: number,
    nowIso: string
  ): PersistedModuleProgressRecord {
    return {
      progressKey: buildModuleProgressKey(actor.actorId, levelId, moduleIndex),
      actorId: actor.actorId,
      actorType: actor.actorType,
      uid: actor.uid,
      levelId,
      moduleIndex,
      moduleId: `m${moduleIndex}`,
      curriculumVersion: CURRICULUM_VERSION,
      learnLessonIds: [],
      learnConfirmed: false,
      watchConfirmed: false,
      practiceConfirmed: false,
      testConfirmed: false,
      applyConfirmed: false,
      applySummary: '',
      applyChecklistDone: false,
      capstoneReviewConfirmed: false,
      createdAt: nowIso,
      updatedAt: nowIso,
      // Step 08-02 boundary: keep 'local_only' until Step 08-05 approves Firestore schema & rules
      syncStatus: 'local_only',
    };
  }

  async loadModuleProgress(
    uid: string | null | undefined,
    levelId: LevelId,
    moduleIndex: number,
    options?: { watchOfflineVideoBlocked?: boolean }
  ): Promise<LoadedModuleProgressResult> {
    const modMap = getCurriculumModuleMap(levelId, moduleIndex);
    if (!modMap) {
      throw new Error(`Invalid module location: ${levelId}/${moduleIndex}`);
    }
    const actor = resolveProgressActorScope(uid);
    const progressKey = buildModuleProgressKey(actor.actorId, levelId, moduleIndex);

    const [rawRecord, practiceAttempts, quizSummary] = await Promise.all([
      this.db.getModuleProgressRaw(progressKey),
      this.loadPracticeAttemptsForActor(actor),
      this.loadQuizSummaryForModule(uid, levelId, moduleIndex),
    ]);

    let record: PersistedModuleProgressRecord | null = null;
    let corrupted = false;
    if (rawRecord !== null && rawRecord !== undefined) {
      record = parsePersistedModuleProgressRecord(rawRecord, actor);
      if (!record) {
        corrupted = true;
      }
    }

    const input = this.buildModuleInput(
      levelId,
      moduleIndex,
      record,
      practiceAttempts,
      options?.watchOfflineVideoBlocked
    );
    const summary = calculateModuleProgress(input, quizSummary);

    return { record, summary, quizSummary, corrupted };
  }

  async loadLevelProgress(
    uid: string | null | undefined,
    levelId: LevelId,
    options?: {
      isEnrolledInFirestore?: boolean;
      legacyEnrollment?: {
        status?: 'enrolled' | 'in_progress' | 'completed';
        completedSteps?: MethodStepId[];
      } | null;
      watchOfflineVideoBlockedByModule?: Partial<Record<number, boolean>>;
    }
  ): Promise<LoadedLevelProgressResult> {
    const actor = resolveProgressActorScope(uid);
    const levelMap = getCurriculumLevelMap(levelId);

    const [rawRows, practiceAttempts, quizSummaries] = await Promise.all([
      this.db.getModuleProgressByActorLevelRaw(actor.actorId, levelId),
      this.loadPracticeAttemptsForActor(actor),
      Promise.all(
        levelMap.modules.map((mod) =>
          this.loadQuizSummaryForModule(uid, levelId, mod.moduleIndex)
        )
      ),
    ]);

    const recordsByModule: Partial<Record<number, PersistedModuleProgressRecord>> = {};
    let corruptedCount = 0;

    for (const raw of rawRows) {
      const parsed = parsePersistedModuleProgressRecord(raw, actor);
      if (parsed && parsed.levelId === levelId) {
        recordsByModule[parsed.moduleIndex] = parsed;
      } else {
        corruptedCount += 1;
      }
    }

    const moduleInputs: ModuleProgressInput[] = levelMap.modules.map((mod) =>
      this.buildModuleInput(
        levelId,
        mod.moduleIndex,
        recordsByModule[mod.moduleIndex] ?? null,
        practiceAttempts,
        options?.watchOfflineVideoBlockedByModule?.[mod.moduleIndex]
      )
    );

    const quizSummariesByModule: Partial<Record<number, ReadOnlyQuizModuleSummary>> = {};
    levelMap.modules.forEach((mod, idx) => {
      quizSummariesByModule[mod.moduleIndex] = quizSummaries[idx];
    });

    const summary = calculateLevelProgress({
      levelId,
      moduleInputs,
      quizSummariesByModule,
      isEnrolledInFirestore: options?.isEnrolledInFirestore,
      legacyEnrollment: options?.legacyEnrollment,
    });

    return { summary, recordsByModule, corruptedCount };
  }

  async loadPlatformProgress(
    uid: string | null | undefined,
    optionsByLevel?: Partial<
      Record<
        LevelId,
        {
          isEnrolledInFirestore?: boolean;
          legacyEnrollment?: {
            status?: 'enrolled' | 'in_progress' | 'completed';
            completedSteps?: MethodStepId[];
          } | null;
        }
      >
    >
  ): Promise<{ summary: PlatformProgressSummary; corruptedCount: number }> {
    const levelResults = await Promise.all(
      VALID_LEVEL_IDS.map((lvl) => this.loadLevelProgress(uid, lvl, optionsByLevel?.[lvl]))
    );

    const byLevel = {} as Record<
      LevelId,
      {
        moduleInputs: ModuleProgressInput[];
        quizSummariesByModule: Partial<Record<number, ReadOnlyQuizModuleSummary>>;
        isEnrolledInFirestore?: boolean;
        legacyEnrollment?: {
          status?: 'enrolled' | 'in_progress' | 'completed';
          completedSteps?: MethodStepId[];
        } | null;
      }
    >;

    const actor = resolveProgressActorScope(uid);
    const practiceAttempts = await this.loadPracticeAttemptsForActor(actor);
    let corruptedCount = 0;

    VALID_LEVEL_IDS.forEach((lvl, idx) => {
      const res = levelResults[idx];
      corruptedCount += res.corruptedCount;
      const levelMap = getCurriculumLevelMap(lvl);
      const quizSummariesByModule: Partial<Record<number, ReadOnlyQuizModuleSummary>> = {};
      const moduleInputs = levelMap.modules.map((mod) => {
        const modSum = res.summary.modules[mod.moduleIndex];
        quizSummariesByModule[mod.moduleIndex] = {
          attemptsUsed: modSum.testSubProgress.attemptsUsed,
          maxAttempts: modSum.testSubProgress.maxAttempts,
          remainingAttempts: modSum.testSubProgress.remainingAttempts,
          bestScorePercent: modSum.testSubProgress.bestScorePercent,
          latestScorePercent: modSum.testSubProgress.bestScorePercent,
          hasPassedAttempt: modSum.testSubProgress.hasPassedAttempt,
          hasPassedAndConfirmed: modSum.testSubProgress.hasPassedAndConfirmed,
          latestAttemptAtIso: null,
        };
        return this.buildModuleInput(
          lvl,
          mod.moduleIndex,
          res.recordsByModule[mod.moduleIndex] ?? null,
          practiceAttempts
        );
      });

      byLevel[lvl] = {
        moduleInputs,
        quizSummariesByModule,
        isEnrolledInFirestore: optionsByLevel?.[lvl]?.isEnrolledInFirestore,
        legacyEnrollment: optionsByLevel?.[lvl]?.legacyEnrollment,
      };
    });

    return {
      summary: calculatePlatformProgress({ byLevel }),
      corruptedCount,
    };
  }

  async confirmLearnLesson(
    uid: string | null | undefined,
    levelId: LevelId,
    moduleIndex: number,
    lessonId: string
  ): Promise<StageActionOutcome> {
    const modMap = getCurriculumModuleMap(levelId, moduleIndex);
    if (!modMap || !isValidLessonInModule(levelId, moduleIndex, lessonId)) {
      return { ok: false, reason: 'invalid_location' };
    }

    const actor = resolveProgressActorScope(uid);
    const progressKey = buildModuleProgressKey(actor.actorId, levelId, moduleIndex);

    return this.withLock(progressKey, async () => {
      const nowIso = new Date().toISOString();
      const [rawExisting, practiceAttempts, quizSummary] = await Promise.all([
        this.db.getModuleProgressRaw(progressKey),
        this.loadPracticeAttemptsForActor(actor),
        this.loadQuizSummaryForModule(uid, levelId, moduleIndex),
      ]);

      const base =
        parsePersistedModuleProgressRecord(rawExisting, actor) ??
        this.buildDefaultRecord(actor, levelId, moduleIndex, nowIso);

      const nextLessons = base.learnLessonIds.includes(lessonId)
        ? base.learnLessonIds
        : [...base.learnLessonIds, lessonId];

      const updated: PersistedModuleProgressRecord = {
        ...base,
        learnLessonIds: nextLessons,
        learnConfirmed: nextLessons.length >= modMap.lessonIds.length,
        updatedAt: nowIso,
        syncStatus: 'local_only',
      };

      await this.db.putModuleProgress(updated);
      const summary = calculateModuleProgress(
        this.buildModuleInput(levelId, moduleIndex, updated, practiceAttempts),
        quizSummary
      );
      return { ok: true, record: updated, summary };
    });
  }

  async confirmWatchStage(
    uid: string | null | undefined,
    levelId: LevelId,
    moduleIndex: number,
    options?: { watchOfflineVideoBlocked?: boolean }
  ): Promise<StageActionOutcome> {
    const modMap = getCurriculumModuleMap(levelId, moduleIndex);
    if (!modMap) {
      return { ok: false, reason: 'invalid_location' };
    }
    if (options?.watchOfflineVideoBlocked) {
      return { ok: false, reason: 'offline_video_unavailable' };
    }

    const actor = resolveProgressActorScope(uid);
    const progressKey = buildModuleProgressKey(actor.actorId, levelId, moduleIndex);

    return this.withLock(progressKey, async () => {
      const nowIso = new Date().toISOString();
      const [rawExisting, practiceAttempts, quizSummary] = await Promise.all([
        this.db.getModuleProgressRaw(progressKey),
        this.loadPracticeAttemptsForActor(actor),
        this.loadQuizSummaryForModule(uid, levelId, moduleIndex),
      ]);

      const base =
        parsePersistedModuleProgressRecord(rawExisting, actor) ??
        this.buildDefaultRecord(actor, levelId, moduleIndex, nowIso);

      const updated: PersistedModuleProgressRecord = {
        ...base,
        watchConfirmed: true,
        updatedAt: nowIso,
        syncStatus: 'local_only',
      };

      await this.db.putModuleProgress(updated);
      const summary = calculateModuleProgress(
        this.buildModuleInput(levelId, moduleIndex, updated, practiceAttempts),
        quizSummary
      );
      return { ok: true, record: updated, summary };
    });
  }

  async confirmPracticeStage(
    uid: string | null | undefined,
    levelId: LevelId,
    moduleIndex: number
  ): Promise<StageActionOutcome> {
    const modMap = getCurriculumModuleMap(levelId, moduleIndex);
    if (!modMap) {
      return { ok: false, reason: 'invalid_location' };
    }

    const actor = resolveProgressActorScope(uid);
    const progressKey = buildModuleProgressKey(actor.actorId, levelId, moduleIndex);

    return this.withLock(progressKey, async () => {
      const nowIso = new Date().toISOString();
      const [rawExisting, practiceAttempts, quizSummary] = await Promise.all([
        this.db.getModuleProgressRaw(progressKey),
        this.loadPracticeAttemptsForActor(actor),
        this.loadQuizSummaryForModule(uid, levelId, moduleIndex),
      ]);

      const base =
        parsePersistedModuleProgressRecord(rawExisting, actor) ??
        this.buildDefaultRecord(actor, levelId, moduleIndex, nowIso);

      const { completedIds } = this.extractModulePracticeActivitySets(
        practiceAttempts,
        modMap.practiceActivityIds
      );
      const totalCount = modMap.practiceActivityIds.length;
      const completedCount = completedIds.length;

      if (completedCount < totalCount) {
        const summary = calculateModuleProgress(
          this.buildModuleInput(levelId, moduleIndex, base, practiceAttempts),
          quizSummary
        );
        return {
          ok: false,
          reason: 'incomplete_practice_activities',
          completedCount,
          totalCount,
          summary,
        };
      }

      const updated: PersistedModuleProgressRecord = {
        ...base,
        practiceConfirmed: true,
        updatedAt: nowIso,
        syncStatus: 'local_only',
      };

      await this.db.putModuleProgress(updated);
      const summary = calculateModuleProgress(
        this.buildModuleInput(levelId, moduleIndex, updated, practiceAttempts),
        quizSummary
      );
      return { ok: true, record: updated, summary };
    });
  }

  async saveApplyProgress(
    uid: string | null | undefined,
    levelId: LevelId,
    moduleIndex: number,
    input: {
      summary: string;
      checklistDone: boolean;
      capstoneReviewConfirmed?: boolean;
      submit: boolean;
    }
  ): Promise<StageActionOutcome> {
    const modMap = getCurriculumModuleMap(levelId, moduleIndex);
    if (!modMap) {
      return { ok: false, reason: 'invalid_location' };
    }

    const actor = resolveProgressActorScope(uid);
    const progressKey = buildModuleProgressKey(actor.actorId, levelId, moduleIndex);

    return this.withLock(progressKey, async () => {
      const nowIso = new Date().toISOString();
      const [rawExisting, practiceAttempts, quizSummary] = await Promise.all([
        this.db.getModuleProgressRaw(progressKey),
        this.loadPracticeAttemptsForActor(actor),
        this.loadQuizSummaryForModule(uid, levelId, moduleIndex),
      ]);

      const base =
        parsePersistedModuleProgressRecord(rawExisting, actor) ??
        this.buildDefaultRecord(actor, levelId, moduleIndex, nowIso);

      const safeSummary =
        typeof input.summary === 'string'
          ? input.summary.trim().slice(0, APPLY_SUMMARY_MAX_CHARS)
          : '';
      const nonWsLen = getNonWhitespaceLength(safeSummary);
      const checklistDone = Boolean(input.checklistDone);
      const capstoneOk = modMap.isCapstoneModule
        ? Boolean(input.capstoneReviewConfirmed)
        : true;
      const meetsAllRequirements =
        nonWsLen >= APPLY_SUMMARY_MIN_NON_WHITESPACE_CHARS && checklistDone && capstoneOk;

      const updated: PersistedModuleProgressRecord = {
        ...base,
        applySummary: safeSummary,
        applyChecklistDone: checklistDone,
        capstoneReviewConfirmed: modMap.isCapstoneModule
          ? Boolean(input.capstoneReviewConfirmed)
          : false,
        applyConfirmed: Boolean(input.submit && meetsAllRequirements) || (base.applyConfirmed && meetsAllRequirements),
        updatedAt: nowIso,
        syncStatus: 'local_only',
      };

      await this.db.putModuleProgress(updated);
      const summary = calculateModuleProgress(
        this.buildModuleInput(levelId, moduleIndex, updated, practiceAttempts),
        quizSummary
      );

      if (input.submit && !meetsAllRequirements) {
        return {
          ok: false,
          reason:
            modMap.isCapstoneModule && !capstoneOk
              ? 'capstone_review_required'
              : 'apply_requirements_unmet',
          summary,
        };
      }

      return { ok: true, record: updated, summary };
    });
  }

  async saveLearnerResume(
    uid: string | null | undefined,
    location: {
      levelId: LevelId;
      moduleIndex: number;
      lessonId: string;
      stageId: MethodStepId;
    }
  ): Promise<PersistedLearnerResumeRecord | null> {
    if (
      !isValidLessonInModule(location.levelId, location.moduleIndex, location.lessonId) ||
      !METHOD_STAGE_ORDER.includes(location.stageId)
    ) {
      return null;
    }

    const actor = resolveProgressActorScope(uid);
    const levelKey = buildLevelResumeKey(actor.actorId, location.levelId);
    const globalKey = buildGlobalResumeKey(actor.actorId);
    const nowIso = new Date().toISOString();

    return this.withLock(globalKey, async () => {
      const levelRecord: PersistedLearnerResumeRecord = {
        resumeKey: levelKey,
        actorId: actor.actorId,
        actorType: actor.actorType,
        uid: actor.uid,
        levelId: location.levelId,
        lastModuleIndex: location.moduleIndex,
        lastLessonId: location.lessonId,
        lastStageId: location.stageId,
        updatedAt: nowIso,
      };
      const globalRecord: PersistedLearnerResumeRecord = {
        ...levelRecord,
        resumeKey: globalKey,
      };

      await this.db.putLearnerResume(levelRecord);
      await this.db.putLearnerResume(globalRecord);
      return levelRecord;
    });
  }

  async loadLearnerResume(
    uid: string | null | undefined,
    levelId?: LevelId
  ): Promise<PersistedLearnerResumeRecord | null> {
    const actor = resolveProgressActorScope(uid);
    const resumeKey = levelId
      ? buildLevelResumeKey(actor.actorId, levelId)
      : buildGlobalResumeKey(actor.actorId);

    const raw = await this.db.getLearnerResumeRaw(resumeKey);
    if (!raw) return null;
    const parsed = parsePersistedLearnerResumeRecord(raw, actor, resumeKey);
    if (!parsed) return null;
    if (levelId && parsed.levelId !== levelId) return null;
    return parsed;
  }
}

export const localProgressRepository = new LearningProgressRepository(
  localDb,
  persistentQuizAttemptAdapter
);
