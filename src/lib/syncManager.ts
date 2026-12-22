import {
  buildQueueId,
  isValidLearnerUid,
  LOCAL_DB_VERSION,
  LocalDatabaseAdapter,
  localDb,
  PracticeAttemptRecord,
  SyncQueueItem,
} from './localDb';

/**
 * Step 07A Boundary:
 * Cloud writes for the proposed `practiceAttempts` Firestore subcollection MUST remain disabled
 * until the schema and corresponding security rules receive explicit owner approval.
 */
export const CLOUD_PRACTICE_SYNC_ENABLED = false;

export type UiSyncState = 'offline' | 'pending' | 'synced' | 'error' | 'idle';

export interface SyncStatusSnapshot {
  state: UiSyncState;
  isOnline: boolean;
  cloudSyncEnabled: boolean;
  pendingCount: number;
  errorCount: number;
  lastSuccessfulSyncAt: string | null;
  lastError: string | null;
}

export interface SyncTransport {
  syncPracticeAttempt: (
    record: PracticeAttemptRecord
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
}

export interface SyncRunSummary {
  ran: boolean;
  skippedReason?: 'already_running' | 'offline' | 'cloud_disabled' | 'invalid_uid';
  syncedCount: number;
  failedCount: number;
  snapshot: SyncStatusSnapshot;
}

export class PracticeSyncManager {
  private readonly db: LocalDatabaseAdapter;
  private readonly transport: SyncTransport | null;
  private readonly cloudSyncEnabled: boolean;
  private readonly isOnlineFn: () => boolean;
  private readonly inFlightByUid = new Map<string, Promise<SyncRunSummary>>();

  constructor(options?: {
    db?: LocalDatabaseAdapter;
    transport?: SyncTransport | null;
    cloudSyncEnabled?: boolean;
    isOnline?: () => boolean;
  }) {
    this.db = options?.db ?? localDb;
    this.transport = options?.transport ?? null;
    this.cloudSyncEnabled = options?.cloudSyncEnabled ?? CLOUD_PRACTICE_SYNC_ENABLED;
    this.isOnlineFn =
      options?.isOnline ??
      (() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  }

  isOnline(): boolean {
    return this.isOnlineFn();
  }

  async enqueuePracticeAttempt(uid: string, attemptId: string): Promise<void> {
    if (!isValidLearnerUid(uid) || !this.db.isSupported()) return;
    const queueId = buildQueueId(uid, 'practice_attempt', attemptId);
    const existing = await this.db.getQueueItem(queueId);

    // Prevent duplicate queue entries using deterministic queueId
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
      recordType: 'practice_attempt',
      recordId: attemptId,
      operation: 'upsert',
      createdAt: new Date().toISOString(),
      retryCount: 0,
      lastError: null,
    };
    await this.db.putQueueItem(queueItem);
  }

  async getSyncSnapshot(uid: string | null | undefined): Promise<SyncStatusSnapshot> {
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

    const [queueItems, meta, attempts] = await Promise.all([
      this.db.getQueueByUser(uid),
      this.db.getMetadata(`sync_meta_${uid}`),
      this.db.getAttemptsByUser(uid),
    ]);

    const errorItems = queueItems.filter((item) => Boolean(item.lastError));
    const pendingCount = queueItems.length;
    const errorCount = errorItems.length;
    const lastError = errorItems[errorItems.length - 1]?.lastError ?? null;
    const lastSuccessfulSyncAt = meta?.lastSuccessfulSyncAt ?? null;

    let state: UiSyncState = 'idle';
    if (!isOnline) {
      state = 'offline';
    } else if (errorCount > 0) {
      state = 'error';
    } else if (pendingCount > 0) {
      state = 'pending';
    } else if (lastSuccessfulSyncAt || attempts.some((a) => a.syncStatus === 'synced')) {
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

  async synchronizePending(uid: string): Promise<SyncRunSummary> {
    if (!isValidLearnerUid(uid) || !this.db.isSupported()) {
      return {
        ran: false,
        skippedReason: 'invalid_uid',
        syncedCount: 0,
        failedCount: 0,
        snapshot: await this.getSyncSnapshot(uid),
      };
    }

    // Prevent concurrent duplicate synchronization for the same learner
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

  private async executeSyncRun(uid: string): Promise<SyncRunSummary> {
    if (!this.isOnlineFn()) {
      return {
        ran: false,
        skippedReason: 'offline',
        syncedCount: 0,
        failedCount: 0,
        snapshot: await this.getSyncSnapshot(uid),
      };
    }

    // Keep cloud writes disabled until Firestore schema & security rules are approved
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
      if (item.uid !== uid || item.recordType !== 'practice_attempt') continue;

      const attempts = await this.db.getAttemptsByUser(uid);
      const targetAttempt = attempts.find((a) => a.attemptId === item.recordId);

      if (!targetAttempt) {
        // Orphaned queue item for a missing record
        await this.db.deleteQueueItem(item.queueId);
        continue;
      }

      try {
        const result = await this.transport.syncPracticeAttempt(targetAttempt);
        if (result.ok) {
          // Mark synced ONLY after explicit confirmation from transport
          await this.db.putAttempt({
            ...targetAttempt,
            syncStatus: 'synced',
          });
          await this.db.deleteQueueItem(item.queueId);
          syncedCount += 1;
        } else {
          await this.recordQueueFailure(item, targetAttempt, result.error);
          failedCount += 1;
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Temporary sync failure';
        await this.recordQueueFailure(item, targetAttempt, msg);
        failedCount += 1;
      }
    }

    if (syncedCount > 0) {
      await this.db.putMetadata({
        key: `sync_meta_${uid}`,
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

  private async recordQueueFailure(
    item: SyncQueueItem,
    attempt: PracticeAttemptRecord,
    errorMessage: string
  ): Promise<void> {
    await this.db.putQueueItem({
      ...item,
      retryCount: item.retryCount + 1,
      lastError: errorMessage,
    });
    await this.db.putAttempt({
      ...attempt,
      syncStatus: 'error',
    });
  }
}

export const syncManager = new PracticeSyncManager();
