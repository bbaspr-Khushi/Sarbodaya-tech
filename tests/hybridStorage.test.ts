import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AppMetadataRecord,
  buildAttemptId,
  isValidLearnerUid,
  LOCAL_DB_VERSION,
  LocalDatabaseAdapter,
  PracticeAttemptRecord,
  SyncQueueItem,
} from '../src/lib/localDb';
import { migrateLegacyPracticeStorage } from '../src/lib/practiceMigration';
import {
  CLOUD_PRACTICE_SYNC_ENABLED,
  PracticeSyncManager,
  SyncTransport,
} from '../src/lib/syncManager';
import { StorageLike } from '../src/lib/practiceStorage';

class InMemoryLocalDb implements LocalDatabaseAdapter {
  private attempts = new Map<string, PracticeAttemptRecord>();
  private queue = new Map<string, SyncQueueItem>();
  private metadata = new Map<string, AppMetadataRecord>();

  isSupported(): boolean {
    return true;
  }

  async getAttempt(uid: string, activityId: string): Promise<PracticeAttemptRecord | null> {
    if (!isValidLearnerUid(uid)) return null;
    const rec = this.attempts.get(buildAttemptId(uid, activityId));
    return rec && rec.uid === uid ? rec : null;
  }

  async getAttemptsByUser(uid: string): Promise<PracticeAttemptRecord[]> {
    if (!isValidLearnerUid(uid)) return [];
    return Array.from(this.attempts.values()).filter((r) => r.uid === uid);
  }

  async putAttempt(record: PracticeAttemptRecord): Promise<void> {
    if (!isValidLearnerUid(record.uid)) return;
    this.attempts.set(record.attemptId, record);
  }

  async getQueueByUser(uid: string): Promise<SyncQueueItem[]> {
    if (!isValidLearnerUid(uid)) return [];
    return Array.from(this.queue.values())
      .filter((item) => item.uid === uid)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async getQueueItem(queueId: string): Promise<SyncQueueItem | null> {
    return this.queue.get(queueId) ?? null;
  }

  async putQueueItem(item: SyncQueueItem): Promise<void> {
    if (!isValidLearnerUid(item.uid)) return;
    this.queue.set(item.queueId, item);
  }

  async deleteQueueItem(queueId: string): Promise<void> {
    this.queue.delete(queueId);
  }

  async getMetadata(key: string): Promise<AppMetadataRecord | null> {
    return this.metadata.get(key) ?? null;
  }

  async putMetadata(record: AppMetadataRecord): Promise<void> {
    this.metadata.set(record.key, record);
  }
}

function createMemoryStorage(initial: Record<string, string> = {}): StorageLike {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

test('Cloud sync for new practiceAttempts stays disabled by default in Step 07A', () => {
  assert.equal(CLOUD_PRACTICE_SYNC_ENABLED, false);
});

test('Safe migration preserves timestamps, skips malformed records, prevents duplicates, and retains localStorage', async () => {
  const db = new InMemoryLocalDb();
  const uid = 'learner_migration_1';
  const legacyKey = `aisikau_practice_v1_${uid}`;
  const originalPayload = JSON.stringify({
    'basic-m2-l0': {
      activityId: 'basic-m2-l0',
      levelId: 'basic',
      payload: { promptText: 'म कक्षा ७ को विद्यार्थी हुँ। सरल व्याख्या बनाउनुहोस्।' },
      submitted: true,
      completed: true,
      feedback: {
        status: 'strong',
        headline: 'धेरै राम्रो!',
        strengths: ['स्पष्ट छ'],
        improvements: [],
        nextStep: 'अघि बढ्नुहोस्',
      },
      updatedAt: '2026-12-16T10:15:00.000Z',
    },
    malformed_entry: {
      activityId: 'nonexistent-activity-id',
      payload: 'not-an-object',
    },
  });

  const storage = createMemoryStorage({ [legacyKey]: originalPayload });

  // First migration
  const firstRun = await migrateLegacyPracticeStorage(uid, db, storage);
  assert.equal(firstRun.status, 'partial_skipped');
  assert.equal(firstRun.migratedCount, 1);
  assert.equal(firstRun.skippedMalformedCount, 1);

  // Original localStorage record is preserved intact
  assert.equal(storage.getItem(legacyKey), originalPayload);

  // Verify IndexedDB record & queue
  const attempts = await db.getAttemptsByUser(uid);
  assert.equal(attempts.length, 1);
  assert.equal(attempts[0].createdAt, '2026-12-16T10:15:00.000Z');
  assert.equal(attempts[0].updatedAt, '2026-12-16T10:15:00.000Z');
  assert.equal(attempts[0].syncStatus, 'pending');

  const queue = await db.getQueueByUser(uid);
  assert.equal(queue.length, 1);
  assert.equal(queue[0].recordId, attempts[0].attemptId);

  // Second migration on a clean state without malformed failure should not duplicate
  const meta = await db.getMetadata(`migration_${uid}`);
  assert.equal(meta?.dbVersion, LOCAL_DB_VERSION);

  // Simulate already completed migration metadata check
  await db.putMetadata({
    key: `migration_${uid}`,
    dbVersion: LOCAL_DB_VERSION,
    uid,
    migrationStatus: 'completed',
    migratedCount: 1,
    skippedMalformedCount: 0,
    updatedAt: new Date().toISOString(),
  });
  const secondRun = await migrateLegacyPracticeStorage(uid, db, storage);
  assert.equal(secondRun.status, 'already_migrated');
  assert.equal((await db.getAttemptsByUser(uid)).length, 1);
});

test('SyncManager isolates learners by UID, prevents duplicates, tracks retries, and never fakes synced status', async () => {
  const db = new InMemoryLocalDb();
  const uidA = 'user_A_999';
  const uidB = 'user_B_888';

  await db.putAttempt({
    attemptId: buildAttemptId(uidA, 'basic-m0-l0'),
    uid: uidA,
    levelId: 'basic',
    activityId: 'basic-m0-l0',
    activityType: 'scenario',
    payload: { selectedOptionIds: ['voice_typing'] },
    resultSummary: null,
    submitted: true,
    completed: true,
    createdAt: '2026-12-17T08:00:00.000Z',
    updatedAt: '2026-12-17T08:00:00.000Z',
    syncStatus: 'pending',
  });

  // Default manager keeps cloud disabled and never marks synced
  const defaultMgr = new PracticeSyncManager({ db, isOnline: () => true });
  await defaultMgr.enqueuePracticeAttempt(uidA, buildAttemptId(uidA, 'basic-m0-l0'));
  await defaultMgr.enqueuePracticeAttempt(uidA, buildAttemptId(uidA, 'basic-m0-l0')); // duplicate call
  assert.equal((await db.getQueueByUser(uidA)).length, 1);
  assert.equal((await db.getQueueByUser(uidB)).length, 0);

  const disabledSummary = await defaultMgr.synchronizePending(uidA);
  assert.equal(disabledSummary.ran, false);
  assert.equal(disabledSummary.skippedReason, 'cloud_disabled');
  assert.equal(disabledSummary.snapshot.state, 'pending');
  assert.equal(disabledSummary.snapshot.pendingCount, 1);

  // Offline handling
  let online = false;
  let shouldSucceed = false;
  const mockTransport: SyncTransport = {
    syncPracticeAttempt: async () => {
      await new Promise((r) => setTimeout(r, 15));
      return shouldSucceed
        ? { ok: true }
        : { ok: false, error: 'Simulated temporary network timeout' };
    },
  };

  const activeMgr = new PracticeSyncManager({
    db,
    transport: mockTransport,
    cloudSyncEnabled: true,
    isOnline: () => online,
  });

  const offlineRun = await activeMgr.synchronizePending(uidA);
  assert.equal(offlineRun.skippedReason, 'offline');
  assert.equal(offlineRun.snapshot.state, 'offline');

  // Online temporary failure increments retryCount and sets error state
  online = true;
  const [run1, run2] = await Promise.all([
    activeMgr.synchronizePending(uidA),
    activeMgr.synchronizePending(uidA),
  ]);
  assert.equal(run1.failedCount, 1);
  assert.equal(run2.skippedReason, 'already_running');
  assert.equal(run1.snapshot.state, 'error');
  assert.equal((await db.getQueueByUser(uidA))[0].retryCount, 1);

  // Retry succeeds -> clears queue and confirms synced
  shouldSucceed = true;
  const retryRun = await activeMgr.synchronizePending(uidA);
  assert.equal(retryRun.syncedCount, 1);
  assert.equal(retryRun.snapshot.state, 'synced');
  assert.equal((await db.getQueueByUser(uidA)).length, 0);
  assert.equal((await db.getAttempt(uidA, 'basic-m0-l0'))?.syncStatus, 'synced');

  // Learner B remains completely isolated
  assert.deepEqual(await db.getAttemptsByUser(uidB), []);
  assert.equal((await activeMgr.getSyncSnapshot(uidB)).state, 'idle');
});
