import { BLUEPRINT_LIMITS, LevelId } from '../data/platformContent';
import { PracticeActivityType } from '../data/practiceActivities';
import { PracticeFeedback, PracticeSubmissionPayload } from './practiceStorage';
import type {
  PersistedLearnerResumeRecord,
  PersistedModuleProgressRecord,
} from './progress/progressEngine';

export const LOCAL_DB_NAME = 'aisikau_offline_db';
export const LOCAL_DB_VERSION = 3;
export const GUEST_QUIZ_ACTOR_ID = '__guest__' as const;
export const GUEST_ACTOR_ID = GUEST_QUIZ_ACTOR_ID;

export type AttemptSyncStatus = 'local_only' | 'pending' | 'synced' | 'error';

export interface PracticeAttemptRecord {
  attemptId: string; // Deterministic: `${uid}__${activityId}`
  uid: string;
  levelId: LevelId;
  activityId: string;
  activityType: PracticeActivityType;
  payload: PracticeSubmissionPayload;
  resultSummary: PracticeFeedback | null;
  submitted: boolean;
  completed: boolean;
  createdAt: string;
  updatedAt: string;
  syncStatus: AttemptSyncStatus;
}

export type SyncRecordType = 'practice_attempt' | 'module_progress' | 'learner_resume';
export type SyncOperationType = 'upsert';

export interface SyncQueueItem {
  queueId: string; // Deterministic: `${uid}__${recordType}__${recordId}` (prevents duplicates)
  uid: string;
  recordType: SyncRecordType;
  recordId: string;
  operation: SyncOperationType;
  createdAt: string;
  retryCount: number;
  lastError: string | null;
  nextRetryAt?: string | null;
}

export interface AppMetadataRecord {
  key: string;
  dbVersion: number;
  uid?: string;
  lastSuccessfulSyncAt?: string | null;
  migrationStatus?: 'not_started' | 'completed' | 'partial_skipped';
  migratedCount?: number;
  skippedMalformedCount?: number;
  updatedAt: string;
}

export type QuizAttemptActorType = 'authenticated' | 'guest';

export interface QuizAttemptActorScope {
  actorType: QuizAttemptActorType;
  uid: string; // Firebase UID when authenticated, GUEST_QUIZ_ACTOR_ID when guest
}

export interface PersistedQuizQuestionReview {
  question: {
    id: string;
    levelId: LevelId;
    moduleIndex: number;
    moduleTitle: string;
    lessonRef: string;
    type: 'mcq' | 'true_false' | 'multiple_select' | 'scenario';
    difficulty: 'easy' | 'medium' | 'challenging';
    scenarioContext?: string;
    prompt: string;
    options: string[];
    correctOptionIndex: number;
    correctOptionIndices?: number[];
    explanation: string;
    explanationEn?: string;
  };
  selectedOptionIndex: number | undefined;
  selectedOptionIndices?: number[];
  correctOptionIndex: number;
  correctOptionIndices?: number[];
  status: 'correct' | 'partial' | 'incorrect' | 'unanswered';
  pointsEarned: number;
  selectedOptionText: string | null;
  correctOptionText: string;
}

export interface PersistedQuizAttemptRecord {
  id: string; // Stable deterministic attempt ID
  submissionId: string; // Unique idempotency token preventing duplicate submissions
  scopeKey: string; // Actor + level + module scope key
  actorType: QuizAttemptActorType;
  uid: string;
  attemptNumber: number;
  levelId: LevelId;
  moduleIndex?: number;
  quizTitle: string;
  totalQuestions: number;
  correctCount: number;
  partialCount?: number;
  incorrectCount: number;
  unansweredCount: number;
  pointsEarned?: number;
  maxPoints?: number;
  percentage: number;
  passed: boolean;
  completedAtIso: string;
  completedAtLabel: string;
  selectedAnswers: Record<string, number | number[]>;
  questionResults: PersistedQuizQuestionReview[];
  completionConfirmed: boolean;
  completionPersistedToFirestore: boolean;
  persistenceMode: 'indexeddb_local';
  syncStatus: 'local_only';
  syncPreviewState: 'local_indexeddb' | 'simulated_offline' | 'simulated_pending_sync';
}

export type SaveQuizAttemptTxResult =
  | {
      ok: true;
      record: PersistedQuizAttemptRecord;
      totalInScope: number;
    }
  | {
      ok: false;
      reason: 'duplicate_submission' | 'max_attempts_reached';
      totalInScope: number;
    };

export interface QuizAttemptDatabaseAdapter {
  isSupported(): boolean;
  getQuizAttemptsByScopeRaw(scopeKey: string): Promise<unknown[]>;
  saveQuizAttemptTransaction(params: {
    scopeKey: string;
    maxAttempts: number;
    buildRecord: (attemptNumber: number) => PersistedQuizAttemptRecord;
    submissionId: string;
    isValidRecordForScope: (raw: unknown) => boolean;
  }): Promise<SaveQuizAttemptTxResult>;
  updateQuizAttemptCompletionTransaction(
    attemptId: string,
    scopeKey: string,
    persistedToFirestore: boolean
  ): Promise<PersistedQuizAttemptRecord | null>;
}

export interface GuestPracticeDatabaseAdapter {
  isSupported(): boolean;
  getGuestAttempt(activityId: string): Promise<PracticeAttemptRecord | null>;
  getGuestAttempts(): Promise<PracticeAttemptRecord[]>;
  putGuestAttempt(record: PracticeAttemptRecord): Promise<void>;
}

export interface LearningProgressDatabaseAdapter extends GuestPracticeDatabaseAdapter {
  getAttemptsByUser(uid: string): Promise<PracticeAttemptRecord[]>;
  getModuleProgressRaw(progressKey: string): Promise<unknown | null>;
  getModuleProgressByActorLevelRaw(actorId: string, levelId: LevelId): Promise<unknown[]>;
  putModuleProgress(record: PersistedModuleProgressRecord): Promise<void>;
  getLearnerResumeRaw(resumeKey: string): Promise<unknown | null>;
  putLearnerResume(record: PersistedLearnerResumeRecord): Promise<void>;
}

export function isValidLearnerUid(uid: unknown): uid is string {
  return (
    typeof uid === 'string' &&
    uid.length >= 1 &&
    uid.length <= BLUEPRINT_LIMITS.UID_MAX &&
    uid !== GUEST_QUIZ_ACTOR_ID &&
    BLUEPRINT_LIMITS.VALID_ID_PATTERN.test(uid)
  );
}

export function buildAttemptId(uid: string, activityId: string): string {
  return `${uid}__${activityId}`;
}

export function buildQueueId(
  uid: string,
  recordType: SyncRecordType,
  recordId: string
): string {
  return `${uid}__${recordType}__${recordId}`;
}

export interface LocalDatabaseAdapter {
  isSupported(): boolean;
  getAttempt(uid: string, activityId: string): Promise<PracticeAttemptRecord | null>;
  getAttemptsByUser(uid: string): Promise<PracticeAttemptRecord[]>;
  putAttempt(record: PracticeAttemptRecord): Promise<void>;
  getQueueByUser(uid: string): Promise<SyncQueueItem[]>;
  getQueueItem(queueId: string): Promise<SyncQueueItem | null>;
  putQueueItem(item: SyncQueueItem): Promise<void>;
  deleteQueueItem(queueId: string): Promise<void>;
  getMetadata(key: string): Promise<AppMetadataRecord | null>;
  putMetadata(record: AppMetadataRecord): Promise<void>;
}

/**
 * Applies additive, non-destructive IndexedDB schema migrations (v1 -> v2 -> v3).
 * Preserves existing v1/v2 stores (`practiceAttempts`, `syncQueue`, `appMetadata`, `quizAttempts`)
 * and all records, creating missing stores only if they do not already exist.
 */
export function applyLocalDbMigrations(db: IDBDatabase): void {
  if (!db.objectStoreNames.contains('practiceAttempts')) {
    const attempts = db.createObjectStore('practiceAttempts', {
      keyPath: 'attemptId',
    });
    attempts.createIndex('by_uid', 'uid', { unique: false });
    attempts.createIndex('by_createdAt', 'createdAt', { unique: false });
    attempts.createIndex('by_syncStatus', 'syncStatus', { unique: false });
    attempts.createIndex('by_uid_syncStatus', ['uid', 'syncStatus'], { unique: false });
    attempts.createIndex('by_uid_level', ['uid', 'levelId'], { unique: false });
  }

  if (!db.objectStoreNames.contains('syncQueue')) {
    const queue = db.createObjectStore('syncQueue', {
      keyPath: 'queueId',
    });
    queue.createIndex('by_uid', 'uid', { unique: false });
    queue.createIndex('by_createdAt', 'createdAt', { unique: false });
    queue.createIndex('by_recordId', 'recordId', { unique: false });
  }

  if (!db.objectStoreNames.contains('appMetadata')) {
    db.createObjectStore('appMetadata', { keyPath: 'key' });
  }

  // Step 07C-04 (v2): Persistent local Quiz Attempts store
  if (!db.objectStoreNames.contains('quizAttempts')) {
    const quizAttempts = db.createObjectStore('quizAttempts', {
      keyPath: 'id',
    });
    quizAttempts.createIndex('by_uid', 'uid', { unique: false });
    quizAttempts.createIndex('by_scopeKey', 'scopeKey', { unique: false });
    quizAttempts.createIndex('by_levelId', 'levelId', { unique: false });
    quizAttempts.createIndex('by_moduleIndex', 'moduleIndex', { unique: false });
    quizAttempts.createIndex('by_completedAt', 'completedAtIso', { unique: false });
    quizAttempts.createIndex('by_submissionId', 'submissionId', { unique: true });
  }

  // Step 08-02 (v3): Persistent local moduleProgress and learnerResume stores
  if (!db.objectStoreNames.contains('moduleProgress')) {
    const moduleProgress = db.createObjectStore('moduleProgress', {
      keyPath: 'progressKey',
    });
    moduleProgress.createIndex('by_actorId', 'actorId', { unique: false });
    moduleProgress.createIndex('by_uid', 'uid', { unique: false });
    moduleProgress.createIndex('by_actor_level', ['actorId', 'levelId'], { unique: false });
    moduleProgress.createIndex('by_syncStatus', 'syncStatus', { unique: false });
    moduleProgress.createIndex('by_updatedAt', 'updatedAt', { unique: false });
  }

  if (!db.objectStoreNames.contains('learnerResume')) {
    const learnerResume = db.createObjectStore('learnerResume', {
      keyPath: 'resumeKey',
    });
    learnerResume.createIndex('by_actorId', 'actorId', { unique: false });
    learnerResume.createIndex('by_uid', 'uid', { unique: false });
    learnerResume.createIndex('by_updatedAt', 'updatedAt', { unique: false });
  }
}

function getIdbFactory(): IDBFactory | null {
  if (typeof globalThis === 'undefined') return null;
  try {
    return globalThis.indexedDB ?? null;
  } catch {
    return null;
  }
}

function reqToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'));
  });
}

function txToPromise(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
  });
}

export class IndexedDbAdapter
  implements
    LocalDatabaseAdapter,
    QuizAttemptDatabaseAdapter,
    LearningProgressDatabaseAdapter
{
  private readonly factory: IDBFactory | null;
  private dbPromise: Promise<IDBDatabase> | null = null;

  constructor(factory: IDBFactory | null = getIdbFactory()) {
    this.factory = factory;
  }

  isSupported(): boolean {
    return this.factory !== null;
  }

  private openDb(): Promise<IDBDatabase> {
    if (!this.factory) {
      return Promise.reject(new Error('IndexedDB is unavailable in this environment'));
    }
    if (this.dbPromise) return this.dbPromise;

    this.dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      const request = this.factory!.open(LOCAL_DB_NAME, LOCAL_DB_VERSION);

      request.onupgradeneeded = () => {
        applyLocalDbMigrations(request.result);
      };

      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          this.dbPromise = null;
        };
        resolve(db);
      };

      request.onerror = () => {
        this.dbPromise = null;
        reject(request.error ?? new Error('Failed to open IndexedDB'));
      };

      request.onblocked = () => {
        this.dbPromise = null;
        reject(new Error('IndexedDB upgrade blocked by another open tab'));
      };
    });

    return this.dbPromise;
  }

  async close(): Promise<void> {
    if (!this.dbPromise) return;
    try {
      const db = await this.dbPromise;
      db.close();
    } catch {
      // Ignore close error if open failed
    } finally {
      this.dbPromise = null;
    }
  }

  async getAttempt(uid: string, activityId: string): Promise<PracticeAttemptRecord | null> {
    if (!isValidLearnerUid(uid) || !this.isSupported()) return null;
    const db = await this.openDb();
    const tx = db.transaction('practiceAttempts', 'readonly');
    const store = tx.objectStore('practiceAttempts');
    const record = await reqToPromise(store.get(buildAttemptId(uid, activityId)));
    await txToPromise(tx);
    if (!record || record.uid !== uid) return null;
    return record as PracticeAttemptRecord;
  }

  async getAttemptsByUser(uid: string): Promise<PracticeAttemptRecord[]> {
    if (!isValidLearnerUid(uid) || !this.isSupported()) return [];
    const db = await this.openDb();
    const tx = db.transaction('practiceAttempts', 'readonly');
    const index = tx.objectStore('practiceAttempts').index('by_uid');
    const records = await reqToPromise(index.getAll(IDBKeyRange.only(uid)));
    await txToPromise(tx);
    return (records as PracticeAttemptRecord[]).filter((r) => r.uid === uid);
  }

  async putAttempt(record: PracticeAttemptRecord): Promise<void> {
    if (!isValidLearnerUid(record.uid) || !this.isSupported()) return;
    const db = await this.openDb();
    const tx = db.transaction('practiceAttempts', 'readwrite');
    tx.objectStore('practiceAttempts').put(record);
    await txToPromise(tx);
  }

  async getGuestAttempt(activityId: string): Promise<PracticeAttemptRecord | null> {
    if (!this.isSupported()) return null;
    const db = await this.openDb();
    const tx = db.transaction('practiceAttempts', 'readonly');
    const store = tx.objectStore('practiceAttempts');
    const record = await reqToPromise(store.get(buildAttemptId(GUEST_QUIZ_ACTOR_ID, activityId)));
    await txToPromise(tx);
    if (!record || record.uid !== GUEST_QUIZ_ACTOR_ID) return null;
    return {
      ...(record as PracticeAttemptRecord),
      syncStatus: 'local_only',
    };
  }

  async getGuestAttempts(): Promise<PracticeAttemptRecord[]> {
    if (!this.isSupported()) return [];
    const db = await this.openDb();
    const tx = db.transaction('practiceAttempts', 'readonly');
    const index = tx.objectStore('practiceAttempts').index('by_uid');
    const records = await reqToPromise(index.getAll(IDBKeyRange.only(GUEST_QUIZ_ACTOR_ID)));
    await txToPromise(tx);
    return (records as PracticeAttemptRecord[])
      .filter((r) => r.uid === GUEST_QUIZ_ACTOR_ID)
      .map((r) => ({ ...r, syncStatus: 'local_only' as const }));
  }

  async putGuestAttempt(record: PracticeAttemptRecord): Promise<void> {
    if (!this.isSupported()) {
      throw new Error('IndexedDB is unavailable in this environment');
    }
    const sanitizedGuestRecord: PracticeAttemptRecord = {
      ...record,
      attemptId: buildAttemptId(GUEST_QUIZ_ACTOR_ID, record.activityId),
      uid: GUEST_QUIZ_ACTOR_ID,
      syncStatus: 'local_only',
    };
    const db = await this.openDb();
    const tx = db.transaction('practiceAttempts', 'readwrite');
    tx.objectStore('practiceAttempts').put(sanitizedGuestRecord);
    await txToPromise(tx);
  }

  async getQueueByUser(uid: string): Promise<SyncQueueItem[]> {
    if (!isValidLearnerUid(uid) || !this.isSupported()) return [];
    const db = await this.openDb();
    const tx = db.transaction('syncQueue', 'readonly');
    const index = tx.objectStore('syncQueue').index('by_uid');
    const items = await reqToPromise(index.getAll(IDBKeyRange.only(uid)));
    await txToPromise(tx);
    return (items as SyncQueueItem[])
      .filter((item) => item.uid === uid)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async getQueueItem(queueId: string): Promise<SyncQueueItem | null> {
    if (!this.isSupported()) return null;
    const db = await this.openDb();
    const tx = db.transaction('syncQueue', 'readonly');
    const item = await reqToPromise(tx.objectStore('syncQueue').get(queueId));
    await txToPromise(tx);
    return (item as SyncQueueItem | undefined) ?? null;
  }

  async putQueueItem(item: SyncQueueItem): Promise<void> {
    if (!isValidLearnerUid(item.uid) || !this.isSupported()) return;
    const db = await this.openDb();
    const tx = db.transaction('syncQueue', 'readwrite');
    tx.objectStore('syncQueue').put(item);
    await txToPromise(tx);
  }

  async deleteQueueItem(queueId: string): Promise<void> {
    if (!this.isSupported()) return;
    const db = await this.openDb();
    const tx = db.transaction('syncQueue', 'readwrite');
    tx.objectStore('syncQueue').delete(queueId);
    await txToPromise(tx);
  }

  async getMetadata(key: string): Promise<AppMetadataRecord | null> {
    if (!this.isSupported()) return null;
    const db = await this.openDb();
    const tx = db.transaction('appMetadata', 'readonly');
    const rec = await reqToPromise(tx.objectStore('appMetadata').get(key));
    await txToPromise(tx);
    return (rec as AppMetadataRecord | undefined) ?? null;
  }

  async putMetadata(record: AppMetadataRecord): Promise<void> {
    if (!this.isSupported()) return;
    const db = await this.openDb();
    const tx = db.transaction('appMetadata', 'readwrite');
    tx.objectStore('appMetadata').put(record);
    await txToPromise(tx);
  }

  async getQuizAttemptsByScopeRaw(scopeKey: string): Promise<unknown[]> {
    if (!this.isSupported()) {
      throw new Error('IndexedDB is unavailable in this environment');
    }
    const db = await this.openDb();
    const tx = db.transaction('quizAttempts', 'readonly');
    const index = tx.objectStore('quizAttempts').index('by_scopeKey');
    const records = await reqToPromise(index.getAll(IDBKeyRange.only(scopeKey)));
    await txToPromise(tx);
    return Array.isArray(records) ? records : [];
  }

  async saveQuizAttemptTransaction(params: {
    scopeKey: string;
    maxAttempts: number;
    buildRecord: (attemptNumber: number) => PersistedQuizAttemptRecord;
    submissionId: string;
    isValidRecordForScope: (raw: unknown) => boolean;
  }): Promise<SaveQuizAttemptTxResult> {
    if (!this.isSupported()) {
      throw new Error('IndexedDB is unavailable in this environment');
    }
    const db = await this.openDb();
    const tx = db.transaction('quizAttempts', 'readwrite');
    const store = tx.objectStore('quizAttempts');
    const scopeIndex = store.index('by_scopeKey');
    const submissionIndex = store.index('by_submissionId');

    const [existingInScopeRaw, existingBySubmission] = await Promise.all([
      reqToPromise(scopeIndex.getAll(IDBKeyRange.only(params.scopeKey))),
      reqToPromise(submissionIndex.get(params.submissionId)),
    ]);

    const validRecords = (Array.isArray(existingInScopeRaw) ? existingInScopeRaw : []).filter(
      params.isValidRecordForScope
    );

    if (
      existingBySubmission ||
      validRecords.some(
        (rec) => (rec as Partial<PersistedQuizAttemptRecord>).submissionId === params.submissionId
      )
    ) {
      await txToPromise(tx);
      return {
        ok: false,
        reason: 'duplicate_submission',
        totalInScope: validRecords.length,
      };
    }

    if (validRecords.length >= params.maxAttempts) {
      await txToPromise(tx);
      return {
        ok: false,
        reason: 'max_attempts_reached',
        totalInScope: validRecords.length,
      };
    }

    const nextAttemptNumber = validRecords.length + 1;
    const record = params.buildRecord(nextAttemptNumber);
    store.put(record);
    await txToPromise(tx);

    return {
      ok: true,
      record,
      totalInScope: nextAttemptNumber,
    };
  }

  async updateQuizAttemptCompletionTransaction(
    attemptId: string,
    scopeKey: string,
    persistedToFirestore: boolean
  ): Promise<PersistedQuizAttemptRecord | null> {
    if (!this.isSupported()) {
      throw new Error('IndexedDB is unavailable in this environment');
    }
    const db = await this.openDb();
    const tx = db.transaction('quizAttempts', 'readwrite');
    const store = tx.objectStore('quizAttempts');
    const existingRaw = await reqToPromise(store.get(attemptId));

    if (!existingRaw || typeof existingRaw !== 'object') {
      await txToPromise(tx);
      return null;
    }

    const existing = existingRaw as PersistedQuizAttemptRecord;
    if (existing.scopeKey !== scopeKey) {
      await txToPromise(tx);
      return null;
    }

    const updated: PersistedQuizAttemptRecord = {
      ...existing,
      completionConfirmed: true,
      completionPersistedToFirestore:
        Boolean(existing.completionPersistedToFirestore) || persistedToFirestore,
    };

    store.put(updated);
    await txToPromise(tx);
    return updated;
  }

  async getModuleProgressRaw(progressKey: string): Promise<unknown | null> {
    if (!this.isSupported()) {
      throw new Error('IndexedDB is unavailable in this environment');
    }
    const db = await this.openDb();
    const tx = db.transaction('moduleProgress', 'readonly');
    const record = await reqToPromise(tx.objectStore('moduleProgress').get(progressKey));
    await txToPromise(tx);
    return record ?? null;
  }

  async getModuleProgressByActorLevelRaw(
    actorId: string,
    levelId: LevelId
  ): Promise<unknown[]> {
    if (!this.isSupported()) {
      throw new Error('IndexedDB is unavailable in this environment');
    }
    const db = await this.openDb();
    const tx = db.transaction('moduleProgress', 'readonly');
    const index = tx.objectStore('moduleProgress').index('by_actor_level');
    const records = await reqToPromise(index.getAll(IDBKeyRange.only([actorId, levelId])));
    await txToPromise(tx);
    return Array.isArray(records) ? records : [];
  }

  async getModuleProgressByActorRaw(actorId: string): Promise<unknown[]> {
    if (!this.isSupported()) {
      throw new Error('IndexedDB is unavailable in this environment');
    }
    const db = await this.openDb();
    const tx = db.transaction('moduleProgress', 'readonly');
    const index = tx.objectStore('moduleProgress').index('by_actorId');
    const records = await reqToPromise(index.getAll(IDBKeyRange.only(actorId)));
    await txToPromise(tx);
    return Array.isArray(records) ? records : [];
  }

  async putModuleProgress(record: PersistedModuleProgressRecord): Promise<void> {
    if (!this.isSupported()) {
      throw new Error('IndexedDB is unavailable in this environment');
    }
    const enforcedRecord: PersistedModuleProgressRecord =
      record.actorType === 'guest'
        ? {
            ...record,
            actorId: GUEST_QUIZ_ACTOR_ID,
            uid: GUEST_QUIZ_ACTOR_ID,
            syncStatus: 'local_only',
            serverRevision: 0,
          }
        : record;
    const db = await this.openDb();
    const tx = db.transaction('moduleProgress', 'readwrite');
    tx.objectStore('moduleProgress').put(enforcedRecord);
    await txToPromise(tx);
  }

  async getLearnerResumeRaw(resumeKey: string): Promise<unknown | null> {
    if (!this.isSupported()) {
      throw new Error('IndexedDB is unavailable in this environment');
    }
    const db = await this.openDb();
    const tx = db.transaction('learnerResume', 'readonly');
    const record = await reqToPromise(tx.objectStore('learnerResume').get(resumeKey));
    await txToPromise(tx);
    return record ?? null;
  }

  async getLearnerResumesByActorRaw(actorId: string): Promise<unknown[]> {
    if (!this.isSupported()) {
      throw new Error('IndexedDB is unavailable in this environment');
    }
    const db = await this.openDb();
    const tx = db.transaction('learnerResume', 'readonly');
    const index = tx.objectStore('learnerResume').index('by_actorId');
    const records = await reqToPromise(index.getAll(IDBKeyRange.only(actorId)));
    await txToPromise(tx);
    return Array.isArray(records) ? records : [];
  }

  async putLearnerResume(record: PersistedLearnerResumeRecord): Promise<void> {
    if (!this.isSupported()) {
      throw new Error('IndexedDB is unavailable in this environment');
    }
    const enforcedRecord: PersistedLearnerResumeRecord =
      record.actorType === 'guest'
        ? {
            ...record,
            actorId: GUEST_QUIZ_ACTOR_ID,
            uid: GUEST_QUIZ_ACTOR_ID,
            serverRevision: 0,
          }
        : record;
    const db = await this.openDb();
    const tx = db.transaction('learnerResume', 'readwrite');
    tx.objectStore('learnerResume').put(enforcedRecord);
    await txToPromise(tx);
  }
}

export const localDb = new IndexedDbAdapter();
