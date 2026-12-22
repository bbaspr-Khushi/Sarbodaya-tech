import { getPracticeActivityById } from '../data/practiceActivities';
import {
  AttemptSyncStatus,
  buildAttemptId,
  GUEST_ACTOR_ID,
  GuestPracticeDatabaseAdapter,
  isValidLearnerUid,
  LocalDatabaseAdapter,
  localDb,
  PracticeAttemptRecord,
} from './localDb';
import { migrateLegacyPracticeStorage } from './practiceMigration';
import { PracticeSubmissionState, StorageLike } from './practiceStorage';
import { PracticeSyncManager, syncManager, SyncStatusSnapshot } from './syncManager';

export type PracticePersistenceDb = LocalDatabaseAdapter & GuestPracticeDatabaseAdapter;

export function attemptToSubmissionState(
  record: PracticeAttemptRecord
): PracticeSubmissionState {
  return {
    activityId: record.activityId,
    levelId: record.levelId,
    payload: record.payload,
    submitted: record.submitted,
    completed: record.completed,
    feedback: record.resultSummary,
    updatedAt: record.updatedAt,
  };
}

export async function loadPracticeSubmissionsForActor(
  uid: string | null | undefined,
  db: PracticePersistenceDb = localDb,
  legacyStorage?: StorageLike | null
): Promise<{
  practiceMap: Record<string, PracticeSubmissionState>;
  createdAtCache: Record<string, string>;
}> {
  if (!db.isSupported()) {
    return { practiceMap: {}, createdAtCache: {} };
  }

  let attempts: PracticeAttemptRecord[];
  if (typeof uid === 'string' && isValidLearnerUid(uid)) {
    await migrateLegacyPracticeStorage(uid, db, legacyStorage);
    attempts = await db.getAttemptsByUser(uid);
  } else {
    attempts = await db.getGuestAttempts();
  }

  const practiceMap: Record<string, PracticeSubmissionState> = {};
  const createdAtCache: Record<string, string> = {};
  for (const rec of attempts) {
    practiceMap[rec.activityId] = attemptToSubmissionState(rec);
    createdAtCache[rec.activityId] = rec.createdAt;
  }

  return { practiceMap, createdAtCache };
}

export async function persistPracticeSubmissionForActor(params: {
  uid: string | null | undefined;
  activityId: string;
  nextState: PracticeSubmissionState;
  createdAt: string;
  nowIso?: string;
  db?: PracticePersistenceDb;
  syncMgr?: PracticeSyncManager;
}): Promise<{
  record: PracticeAttemptRecord;
  snapshot: SyncStatusSnapshot;
}> {
  const db = params.db ?? localDb;
  const syncMgr = params.syncMgr ?? syncManager;
  const nowIso = params.nowIso ?? new Date().toISOString();
  const activityDef = getPracticeActivityById(params.activityId);

  if (typeof params.uid === 'string' && isValidLearnerUid(params.uid)) {
    const targetUid = params.uid;
    const attemptId = buildAttemptId(targetUid, params.activityId);
    const needsSync = params.nextState.submitted || params.nextState.completed;
    const syncStatus: AttemptSyncStatus = needsSync ? 'pending' : 'local_only';

    const record: PracticeAttemptRecord = {
      attemptId,
      uid: targetUid,
      levelId: params.nextState.levelId,
      activityId: params.activityId,
      activityType: activityDef?.type ?? 'prompt',
      payload: params.nextState.payload,
      resultSummary: params.nextState.feedback,
      submitted: params.nextState.submitted,
      completed: params.nextState.completed,
      createdAt: params.createdAt,
      updatedAt: nowIso,
      syncStatus,
    };

    if (db.isSupported()) {
      await db.putAttempt(record);
      if (needsSync) {
        await syncMgr.enqueuePracticeAttempt(targetUid, attemptId);
        const summary = await syncMgr.synchronizePending(targetUid);
        return { record, snapshot: summary.snapshot };
      }
    }

    return {
      record,
      snapshot: await syncMgr.getSyncSnapshot(targetUid),
    };
  }

  // Guest mode: persist strictly under isolated guest scope, NEVER enqueue in syncQueue
  const guestRecord: PracticeAttemptRecord = {
    attemptId: buildAttemptId(GUEST_ACTOR_ID, params.activityId),
    uid: GUEST_ACTOR_ID,
    levelId: params.nextState.levelId,
    activityId: params.activityId,
    activityType: activityDef?.type ?? 'prompt',
    payload: params.nextState.payload,
    resultSummary: params.nextState.feedback,
    submitted: params.nextState.submitted,
    completed: params.nextState.completed,
    createdAt: params.createdAt,
    updatedAt: nowIso,
    syncStatus: 'local_only',
  };

  if (db.isSupported()) {
    await db.putGuestAttempt(guestRecord);
  }

  return {
    record: guestRecord,
    snapshot: await syncMgr.getSyncSnapshot(null),
  };
}
