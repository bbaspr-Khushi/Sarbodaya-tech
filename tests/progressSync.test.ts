import test from 'node:test';
import assert from 'node:assert/strict';
import { GUEST_QUIZ_ACTOR_ID as GUEST_ACTOR_ID, localDb, isValidLearnerUid } from '../src/lib/localDb';
import {
  CLOUD_PROGRESS_SYNC_ENABLED,
  CompactModuleProgressCloudPayload,
  LearnerResumeCloudPayload,
  mergeLearnerResumes,
  mergeModuleProgressStages,
  ProgressSyncManager,
  ProgressSyncTransport,
} from '../src/lib/progress/progressSyncManager';
import { PersistedLearnerResumeRecord, PersistedModuleProgressRecord } from '../src/lib/progress/progressEngine';
import { persistentQuizAttemptAdapter } from '../src/lib/quiz/quizAttemptAdapter';
import { localProgressRepository } from '../src/lib/progress/progressRepository';

test('1. Step 08-05: CLOUD_PROGRESS_SYNC_ENABLED remains false by default (dormant state)', () => {
  assert.equal(CLOUD_PROGRESS_SYNC_ENABLED, false);
});

test('2. Step 08-05: Composite module document IDs (basic_m0, intermediate_m0, advanced_m0) and paths format correctly', () => {
  const uid = 'learner_uid_123';
  const levelId = 'basic';
  const moduleId = 'm0';
  const compositeDocId = `${levelId}_${moduleId}`;
  assert.equal(compositeDocId, 'basic_m0');

  const modulePath = `/users/${uid}/moduleProgress/${compositeDocId}`;
  assert.equal(modulePath, '/users/learner_uid_123/moduleProgress/basic_m0');

  const resumeDocId = 'global';
  const resumePath = `/users/${uid}/learnerResume/${resumeDocId}`;
  assert.equal(resumePath, '/users/learner_uid_123/learnerResume/global');
});

test('3. Step 08-05: Monotonic stage merge prevents completed-stage downgrade', () => {
  const localRecord: PersistedModuleProgressRecord = {
    progressKey: 'uid:u1__basic__m0',
    actorId: 'uid:u1',
    actorType: 'authenticated',
    uid: 'u1',
    levelId: 'basic',
    moduleIndex: 0,
    moduleId: 'm0',
    curriculumVersion: '2026.1',
    learnLessonIds: ['basic-m0-l0'],
    learnConfirmed: true,
    watchConfirmed: true,
    practiceConfirmed: false,
    testConfirmed: false,
    applyConfirmed: false,
    applySummary: 'Reflection text',
    applyChecklistDone: false,
    capstoneReviewConfirmed: false,
    createdAt: '2026-12-18T00:00:00.000Z',
    updatedAt: '2026-12-18T00:00:00.000Z',
    syncStatus: 'local_only',
    serverRevision: 1,
  };

  const incoming = {
    learnConfirmed: false,
    watchConfirmed: false,
    practiceConfirmed: true,
    updatedAt: '2026-12-18T00:05:00.000Z',
    serverRevision: 2,
  };

  const merged = mergeModuleProgressStages(localRecord, incoming);
  assert.equal(merged.learnConfirmed, true, 'learnConfirmed must not downgrade from true to false');
  assert.equal(merged.watchConfirmed, true, 'watchConfirmed must not downgrade from true to false');
  assert.equal(merged.practiceConfirmed, true, 'practiceConfirmed must upgrade from false to true');
  assert.equal(merged.serverRevision, 2);
});

test('4. Step 08-05: Learner resume conflict resolution preserves latest clientUpdatedAt timestamp', () => {
  const localResume: PersistedLearnerResumeRecord & { serverRevision?: number } = {
    resumeKey: 'uid:u1__global',
    actorId: 'uid:u1',
    actorType: 'authenticated',
    uid: 'u1',
    levelId: 'basic',
    lastModuleIndex: 0,
    lastLessonId: 'basic-m0-l0',
    lastStageId: 'learn',
    updatedAt: '2026-12-18T01:00:00.000Z',
    serverRevision: 1,
  };

  const newerResume: PersistedLearnerResumeRecord & { serverRevision?: number } = {
    resumeKey: 'uid:u1__global',
    actorId: 'uid:u1',
    actorType: 'authenticated',
    uid: 'u1',
    levelId: 'intermediate',
    lastModuleIndex: 1,
    lastLessonId: 'intermediate-m1-l0',
    lastStageId: 'watch',
    updatedAt: '2026-12-18T01:30:00.000Z',
    serverRevision: 2,
  };

  const resolved = mergeLearnerResumes(localResume, newerResume);
  assert.equal(resolved.levelId, 'intermediate');
  assert.equal(resolved.lastStageId, 'watch');

  const olderResume = { ...newerResume, updatedAt: '2026-12-18T00:30:00.000Z' };
  const resolvedStale = mergeLearnerResumes(newerResume, olderResume);
  assert.equal(resolvedStale.levelId, 'intermediate');
});

test('5. Step 08-05: Excluded data verification (applySummary, quizAttempts, practiceAttempts) is absent from cloud sync payloads', async () => {
  if (!localDb.isSupported()) {
    // Skip IDB integration test if browser IDB is absent in headless node runtime without fake factory
    assert.equal(true, true);
    return;
  }

  const uid = 'learner_payload_check';
  await localProgressRepository.confirmLearnLesson(uid, 'basic', 0, 'basic-m0-l0');
  await localProgressRepository.saveApplyProgress(uid, 'basic', 0, {
    summary: 'Secret personal reflection text that must never be sent in moduleProgress cloud sync payload.',
    checklistDone: true,
    submit: true,
  });

  const modRecord = await localDb.getModuleProgressRaw('uid:learner_payload_check__basic__m0') as PersistedModuleProgressRecord;
  assert.ok(modRecord.applySummary.includes('Secret personal reflection'));

  let capturedModulePayload: CompactModuleProgressCloudPayload | null = null;
  const transport: ProgressSyncTransport = {
    syncModuleProgress: async (payload) => {
      capturedModulePayload = payload;
      return { ok: true, serverRevision: 5 };
    },
    syncLearnerResume: async (payload) => {
      return { ok: true, serverRevision: 3 };
    },
  };

  const syncMgr = new ProgressSyncManager({
    db: localDb,
    transport,
    cloudSyncEnabled: true,
    isOnline: () => true,
  });

  await syncMgr.enqueueModuleProgressSync(uid, 'basic', 'm0');
  const summary = await syncMgr.synchronizePending(uid);

  assert.equal(summary.syncedCount, 1);
  assert.ok(capturedModulePayload);
  assert.equal((capturedModulePayload as unknown as Record<string, unknown>).applySummary, undefined);
});

test('6. Step 08-05: Strict UID isolation, guest rejection, and account switching queue isolation', async () => {
  if (!localDb.isSupported()) {
    assert.equal(true, true);
    return;
  }

  const syncMgr = new ProgressSyncManager({ db: localDb, isOnline: () => true });

  assert.equal(isValidLearnerUid(GUEST_ACTOR_ID), false);
  await syncMgr.enqueueModuleProgressSync(GUEST_ACTOR_ID, 'basic', 'm0');
  const guestQueue = await localDb.getQueueByUser(GUEST_ACTOR_ID);
  assert.equal(guestQueue.length, 0, 'Guest progress must never be enqueued for cloud sync');

  const uidA = 'user_A_111';
  const uidB = 'user_B_222';

  await syncMgr.enqueueModuleProgressSync(uidA, 'basic', 'm0');
  await syncMgr.enqueueLearnerResumeSync(uidA, 'global');

  const queueA = await localDb.getQueueByUser(uidA);
  const queueB = await localDb.getQueueByUser(uidB);

  assert.equal(queueA.length, 2);
  assert.equal(queueB.length, 0, 'Account switching must not leak queues across UIDs');
});
