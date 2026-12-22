import {
  buildQueueId,
  isValidLearnerUid,
  LOCAL_DB_VERSION,
  LearningProgressDatabaseAdapter,
  LocalDatabaseAdapter,
  localDb,
  SyncQueueItem,
} from '../localDb';
import {
  PersistedLearnerResumeRecord,
  PersistedModuleProgressRecord,
} from './progressEngine';

/**
   * Step 08-05 Boundary:
   * Cloud progress sync is implemented and dormant, but MUST remain disabled
   * until explicit project owner approval and security rules deployment.
   */
export const CLOUD_PROGRESS_SYNC_ENABLED = false;

export type ProgressSyncUiState = 'offline' | 'pending' | 'synced' | 'error' | 'idle';

export interface ProgressSyncStatusSnapshot {
  state: ProgressSyncUiState;
  isOnline: boolean;
  cloudSyncEnabled: boolean;
  pendingCount: number;
  errorCount: number;
  lastSuccessfulSyncAt: string | null;
  lastError: string | null;
}

export interface CompactModuleProgressCloudPayload {
  userId: string;
  levelId: string;
  moduleId: string;
  compositeDocId: string; // e.g. 'basic_m0'
  learnConfirmed: boolean;
  watchConfirmed: boolean;
  practiceConfirmed: boolean;
  testConfirmed: boolean;
  applyConfirmed: boolean;
  applyChecklistDone: boolean;
  capstoneReviewConfirmed: boolean;
  serverRevision: number;
  clientUpdatedAt: string;
}

export interface LearnerResumeCloudPayload {
  userId: string;
  resumeDocumentId: string; // 'global' | 'basic' | 'intermediate' | 'advanced'
  levelId: string;
  lastModuleIndex: number;
  lastLessonId: string;
  lastStageId: string;
  serverRevision: number;
  clientUpdatedAt: string;
}

export interface ProgressSyncTransport {
  syncModuleProgress: (
    payload: CompactModuleProgressCloudPayload
  ) => Promise<{ ok: true; serverRevision: number } | { ok: false; error: string }>;
  syncLearnerResume: (
    payload: LearnerResumeCloudPayload
  ) => Promise<{ ok: true; serverRevision: number } | { ok: false; error: string }>;
}

export interface ProgressSyncRunSummary {
  ran: boolean;
  skippedReason?: 'already_running' | 'offline' | 'cloud_disabled' | 'invalid_uid';
  syncedCount: number;
  failedCount: number;
  snapshot: ProgressSyncStatusSnapshot;
}

/**
 * Enforces monotonic stage merging: once a stage completion flag is true locally or remotely,
 * it can never be downgraded to false.
 */
export function mergeModuleProgressStages(
  local: PersistedModuleProgressRecord,
  incoming: Partial<PersistedModuleProgressRecord>
): PersistedModuleProgressRecord {
  return {
    ...local,
    learnConfirmed: local.learnConfirmed || Boolean(incoming.learnConfirmed),
    watchConfirmed: local.watchConfirmed || Boolean(incoming.watchConfirmed),
    practiceConfirmed: local.practiceConfirmed || Boolean(incoming.practiceConfirmed),
    testConfirmed: local.testConfirmed || Boolean(incoming.testConfirmed),
    applyConfirmed: local.applyConfirmed || Boolean(incoming.applyConfirmed),
    applyChecklistDone: local.applyChecklistDone || Boolean(incoming.applyChecklistDone),
    capstoneReviewConfirmed: local.capstoneReviewConfirmed || Boolean(incoming.capstoneReviewConfirmed),
    updatedAt: incoming.updatedAt && incoming.updatedAt > local.updatedAt ? incoming.updatedAt : local.updatedAt,
    serverRevision: Math.max(local.serverRevision ?? 0, incoming.serverRevision ?? 0),
  };
}

/**
 * Resolves learner resume conflicts using latest valid clientUpdatedAt timestamp (or revision).
 */
export function mergeLearnerResumes(
  local: PersistedLearnerResumeRecord,
  incoming: PersistedLearnerResumeRecord
): PersistedLearnerResumeRecord {
  if (incoming.updatedAt >= local.updatedAt) {
    return {
      ...incoming,
      serverRevision: Math.max(local.serverRevision ?? 0, incoming.serverRevision ?? 0),
    };
  }
  return local;
}

export class ProgressSyncManager {
  private readonly db: LocalDatabaseAdapter & LearningProgressDatabaseAdapter;
  private readonly transport: ProgressSyncTransport | null;
  private readonly cloudSyncEnabled: boolean;
  private readonly isOnlineFn: () => boolean;
  private readonly inFlightByUid = new Map<string, Promise<ProgressSyncRunSummary>>();

  constructor(options?: {
    db?: LocalDatabaseAdapter & LearningProgressDatabaseAdapter;
    transport?: ProgressSyncTransport | null;
    cloudSyncEnabled?: boolean;
    isOnline?: () => boolean;
  }) {
    this.db = options?.db ?? localDb;
    this.transport = options?.transport ?? null;
    this.cloudSyncEnabled = options?.cloudSyncEnabled ?? CLOUD_PROGRESS_SYNC_ENABLED;
    this.isOnlineFn =
      options?.isOnline ??
      (() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  }

  isOnline(): boolean {
    return this.isOnlineFn();
  }

  async enqueueModuleProgressSync(uid: string, levelId: string, moduleId: string): Promise<void> {
    if (!isValidLearnerUid(uid) || !this.db.isSupported()) return;
    const recordId = `${levelId}_${moduleId}`;
    const queueId = buildQueueId(uid, 'module_progress', recordId);
    const existing = await this.db.getQueueItem(queueId);

    if (existing) {
      await this.db.putQueueItem({
        ...existing,
        lastError: null,
      });
      return;
    }

    const queueItem: SyncQueueItem = {
      queueId,
      uid,
      recordType: 'module_progress',
      recordId,
      operation: 'upsert',
      createdAt: new Date().toISOString(),
      retryCount: 0,
      lastError: null,
    };
    await this.db.putQueueItem(queueItem);
  }

  async enqueueLearnerResumeSync(uid: string, resumeDocumentId: string): Promise<void> {
    if (!isValidLearnerUid(uid) || !this.db.isSupported()) return;
    const queueId = buildQueueId(uid, 'learner_resume', resumeDocumentId);
    const existing = await this.db.getQueueItem(queueId);

    if (existing) {
      await this.db.putQueueItem({
        ...existing,
        lastError: null,
      });
      return;
    }

    const queueItem: SyncQueueItem = {
      queueId,
      uid,
      recordType: 'learner_resume',
      recordId: resumeDocumentId,
      operation: 'upsert',
      createdAt: new Date().toISOString(),
      retryCount: 0,
      lastError: null,
    };
    await this.db.putQueueItem(queueItem);
  }

  async getSyncSnapshot(uid: string | null | undefined): Promise<ProgressSyncStatusSnapshot> {
    const isOnline = this.isOnlineFn();
    if (!uid || !isValidLearnerUid(uid) || !this.db.isSupported()) {
      return {
        state: isOnline ? 'idle' : 'offline',
        isOnline,
        cloudSyncEnabled: this.cloudSyncEnabled,
        pendingCount: 0,
        errorCount: 0,
        lastSuccessfulSyncAt: null,
        lastError: null,
      };
    }

    const [queueItems, meta] = await Promise.all([
      this.db.getQueueByUser(uid),
      this.db.getMetadata(`progress_sync_meta_${uid}`),
    ]);

    const progressQueue = queueItems.filter(
      (item) => item.recordType === 'module_progress' || item.recordType === 'learner_resume'
    );
    const errorItems = progressQueue.filter((item) => Boolean(item.lastError));
    const pendingCount = progressQueue.length;
    const errorCount = errorItems.length;
    const lastError = errorItems[errorItems.length - 1]?.lastError ?? null;
    const lastSuccessfulSyncAt = meta?.lastSuccessfulSyncAt ?? null;

    let state: ProgressSyncUiState = 'idle';
    if (!isOnline) {
      state = 'offline';
    } else if (errorCount > 0) {
      state = 'error';
    } else if (pendingCount > 0) {
      state = 'pending';
    } else if (lastSuccessfulSyncAt) {
      state = 'synced';
    }

    return {
      state,
      isOnline,
      cloudSyncEnabled: this.cloudSyncEnabled,
      pendingCount,
      errorCount,
      lastSuccessfulSyncAt,
      lastError,
    };
  }

  async synchronizePending(uid: string): Promise<ProgressSyncRunSummary> {
    if (!isValidLearnerUid(uid) || !this.db.isSupported()) {
      return {
        ran: false,
        skippedReason: 'invalid_uid',
        syncedCount: 0,
        failedCount: 0,
        snapshot: await this.getSyncSnapshot(uid),
      };
    }

    const active = this.inFlightByUid.get(uid);
    if (active) {
      const prev = await active;
      return { ...prev, skippedReason: 'already_running' };
    }

    const runPromise = this.executeSyncRun(uid);
    this.inFlightByUid.set(uid, runPromise);
    try {
      return await runPromise;
    } finally {
      this.inFlightByUid.delete(uid);
    }
  }

  private async executeSyncRun(uid: string): Promise<ProgressSyncRunSummary> {
    if (!this.isOnlineFn()) {
      return {
        ran: false,
        skippedReason: 'offline',
        syncedCount: 0,
        failedCount: 0,
        snapshot: await this.getSyncSnapshot(uid),
      };
    }

    if (!this.cloudSyncEnabled || !this.transport) {
      return {
        ran: false,
        skippedReason: 'cloud_disabled',
        syncedCount: 0,
        failedCount: 0,
        snapshot: await this.getSyncSnapshot(uid),
      };
    }

    const queue = await this.db.getQueueByUser(uid);
    let syncedCount = 0;
    let failedCount = 0;

    for (const item of queue) {
      if (item.uid !== uid) continue;

      if (item.recordType === 'module_progress') {
        const [levelId, moduleId] = item.recordId.split('_');
        if (!levelId || !moduleId) {
          await this.db.deleteQueueItem(item.queueId);
          continue;
        }
        const actorId = `uid:${uid}`;
        const progressKey = `${actorId}__${levelId}__${moduleId}`;
        const raw = await this.db.getModuleProgressRaw(progressKey);
        if (!raw || typeof raw !== 'object') {
          await this.db.deleteQueueItem(item.queueId);
          continue;
        }
        const record = raw as PersistedModuleProgressRecord;
        const payload: CompactModuleProgressCloudPayload = {
          userId: uid,
          levelId,
          moduleId,
          compositeDocId: item.recordId,
          learnConfirmed: record.learnConfirmed,
          watchConfirmed: record.watchConfirmed,
          practiceConfirmed: record.practiceConfirmed,
          testConfirmed: record.testConfirmed,
          applyConfirmed: record.applyConfirmed,
          applyChecklistDone: record.applyChecklistDone,
          capstoneReviewConfirmed: record.capstoneReviewConfirmed,
          serverRevision: record.serverRevision ?? 0,
          clientUpdatedAt: record.updatedAt,
        };

        try {
          const res = await this.transport.syncModuleProgress(payload);
          if (res.ok) {
            await this.db.putModuleProgress({
              ...record,
              serverRevision: res.serverRevision,
              syncStatus: 'synced',
            });
            await this.db.deleteQueueItem(item.queueId);
            syncedCount += 1;
          } else {
            await this.recordFailure(item, res.error);
            failedCount += 1;
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Sync failure';
          await this.recordFailure(item, msg);
          failedCount += 1;
        }
      } else if (item.recordType === 'learner_resume') {
        const resumeDocId = item.recordId;
        const actorId = `uid:${uid}`;
        const resumeKey = resumeDocId === 'global' ? `${actorId}__global` : `${actorId}__${resumeDocId}`;
        const raw = await this.db.getLearnerResumeRaw(resumeKey);
        if (!raw || typeof raw !== 'object') {
          await this.db.deleteQueueItem(item.queueId);
          continue;
        }
        const record = raw as PersistedLearnerResumeRecord & { serverRevision?: number };
        const payload: LearnerResumeCloudPayload = {
          userId: uid,
          resumeDocumentId: resumeDocId,
          levelId: record.levelId,
          lastModuleIndex: record.lastModuleIndex,
          lastLessonId: record.lastLessonId,
          lastStageId: record.lastStageId,
          serverRevision: record.serverRevision ?? 0,
          clientUpdatedAt: record.updatedAt,
        };

        try {
          const res = await this.transport.syncLearnerResume(payload);
          if (res.ok) {
            await this.db.putLearnerResume({
              ...record,
              serverRevision: res.serverRevision,
            });
            await this.db.deleteQueueItem(item.queueId);
            syncedCount += 1;
          } else {
            await this.recordFailure(item, res.error);
            failedCount += 1;
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Sync failure';
          await this.recordFailure(item, msg);
          failedCount += 1;
        }
      }
    }

    if (syncedCount > 0) {
      await this.db.putMetadata({
        key: `progress_sync_meta_${uid}`,
        dbVersion: LOCAL_DB_VERSION,
        uid,
        lastSuccessfulSyncAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    }

    return {
      ran: true,
      syncedCount,
      failedCount,
      snapshot: await this.getSyncSnapshot(uid),
    };
  }

  private async recordFailure(item: SyncQueueItem, errorMessage: string): Promise<void> {
    const backoffMs = Math.min(30000, 1000 * Math.pow(2, item.retryCount));
    const nextRetryAt = new Date(Date.now() + backoffMs).toISOString();
    await this.db.putQueueItem({
      ...item,
      retryCount: item.retryCount + 1,
      lastError: errorMessage,
      nextRetryAt,
    });
  }
}

export const progressSyncManager = new ProgressSyncManager();
