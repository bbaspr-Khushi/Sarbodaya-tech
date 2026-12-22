import { LevelId } from '../data/platformContent';
import { getPracticeActivityById } from '../data/practiceActivities';
import {
  getPracticeStorageKey,
  PracticeSubmissionState,
  StorageLike,
} from './practiceStorage';
import {
  buildAttemptId,
  buildQueueId,
  isValidLearnerUid,
  LOCAL_DB_VERSION,
  LocalDatabaseAdapter,
  localDb,
  PracticeAttemptRecord,
} from './localDb';

export interface MigrationResult {
  status: 'already_migrated' | 'completed' | 'partial_skipped' | 'unavailable';
  migratedCount: number;
  skippedMalformedCount: number;
}

const VALID_LEVELS = new Set<LevelId>(['basic', 'intermediate', 'advanced']);

function getSafeLocalStorage(): StorageLike | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

/**
 * Safely migrates existing UID-scoped localStorage practice records into IndexedDB.
 * - Preserves original timestamps and identifiers where available.
 * - Prevents duplicate migration using appMetadata (`migration_<uid>`) + attempt existence checks.
 * - Never deletes original localStorage records automatically.
 */
export async function migrateLegacyPracticeStorage(
  uid: string,
  db: LocalDatabaseAdapter = localDb,
  storage: StorageLike | null = getSafeLocalStorage()
): Promise<MigrationResult> {
  if (!isValidLearnerUid(uid) || !db.isSupported()) {
    return { status: 'unavailable', migratedCount: 0, skippedMalformedCount: 0 };
  }

  const metaKey = `migration_${uid}`;
  const existingMeta = await db.getMetadata(metaKey);
  if (existingMeta?.migrationStatus === 'completed') {
    return {
      status: 'already_migrated',
      migratedCount: existingMeta.migratedCount ?? 0,
      skippedMalformedCount: existingMeta.skippedMalformedCount ?? 0,
    };
  }

  const storageKey = getPracticeStorageKey(uid);
  if (!storageKey || !storage) {
    return { status: 'unavailable', migratedCount: 0, skippedMalformedCount: 0 };
  }

  let parsedRaw: unknown = null;
  try {
    const rawJson = storage.getItem(storageKey);
    if (!rawJson) {
      await db.putMetadata({
        key: metaKey,
        dbVersion: LOCAL_DB_VERSION,
        uid,
        migrationStatus: 'completed',
        migratedCount: 0,
        skippedMalformedCount: 0,
        updatedAt: new Date().toISOString(),
      });
      return { status: 'completed', migratedCount: 0, skippedMalformedCount: 0 };
    }
    parsedRaw = JSON.parse(rawJson);
  } catch {
    // Malformed top-level JSON; preserve legacy string safely without crashing
    await db.putMetadata({
      key: metaKey,
      dbVersion: LOCAL_DB_VERSION,
      uid,
      migrationStatus: 'partial_skipped',
      migratedCount: 0,
      skippedMalformedCount: 1,
      updatedAt: new Date().toISOString(),
    });
    return { status: 'partial_skipped', migratedCount: 0, skippedMalformedCount: 1 };
  }

  if (!isPlainObject(parsedRaw)) {
    await db.putMetadata({
      key: metaKey,
      dbVersion: LOCAL_DB_VERSION,
      uid,
      migrationStatus: 'partial_skipped',
      migratedCount: 0,
      skippedMalformedCount: 1,
      updatedAt: new Date().toISOString(),
    });
    return { status: 'partial_skipped', migratedCount: 0, skippedMalformedCount: 1 };
  }

  let migratedCount = 0;
  let skippedMalformedCount = 0;

  for (const [entryKey, rawValue] of Object.entries(parsedRaw)) {
    if (!isPlainObject(rawValue)) {
      skippedMalformedCount += 1;
      continue;
    }

    const rawRecord = rawValue as Partial<PracticeSubmissionState>;
    const activityId =
      typeof rawRecord.activityId === 'string' && rawRecord.activityId.trim()
        ? rawRecord.activityId.trim()
        : entryKey;

    const activityDef = getPracticeActivityById(activityId);
    const levelId =
      rawRecord.levelId && VALID_LEVELS.has(rawRecord.levelId)
        ? rawRecord.levelId
        : activityDef?.levelId;

    if (!activityDef || !levelId || !isPlainObject(rawRecord.payload)) {
      skippedMalformedCount += 1;
      continue;
    }

    const attemptId = buildAttemptId(uid, activityId);
    const existingAttempt = await db.getAttempt(uid, activityId);
    if (existingAttempt) {
      // Do not duplicate or clobber newer IndexedDB records
      continue;
    }

    const timestamp =
      typeof rawRecord.updatedAt === 'string' && !Number.isNaN(Date.parse(rawRecord.updatedAt))
        ? rawRecord.updatedAt
        : new Date().toISOString();

    const submitted = Boolean(rawRecord.submitted);
    const completed = Boolean(rawRecord.completed);
    const needsSync = submitted || completed;

    const migratedAttempt: PracticeAttemptRecord = {
      attemptId,
      uid,
      levelId,
      activityId,
      activityType: activityDef.type,
      payload: rawRecord.payload as PracticeSubmissionState['payload'],
      resultSummary: isPlainObject(rawRecord.feedback)
        ? (rawRecord.feedback as PracticeAttemptRecord['resultSummary'])
        : null,
      submitted,
      completed,
      createdAt: timestamp,
      updatedAt: timestamp,
      syncStatus: needsSync ? 'pending' : 'local_only',
    };

    await db.putAttempt(migratedAttempt);

    if (needsSync) {
      const queueId = buildQueueId(uid, 'practice_attempt', attemptId);
      const existingQueue = await db.getQueueItem(queueId);
      if (!existingQueue) {
        await db.putQueueItem({
          queueId,
          uid,
          recordType: 'practice_attempt',
          recordId: attemptId,
          operation: 'upsert',
          createdAt: timestamp,
          retryCount: 0,
          lastError: null,
        });
      }
    }

    migratedCount += 1;
  }

  const finalStatus: MigrationResult['status'] =
    skippedMalformedCount > 0 ? 'partial_skipped' : 'completed';

  await db.putMetadata({
    key: metaKey,
    dbVersion: LOCAL_DB_VERSION,
    uid,
    migrationStatus: finalStatus,
    migratedCount,
    skippedMalformedCount,
    updatedAt: new Date().toISOString(),
  });

  // Legacy localStorage key is intentionally retained until migration is verified.
  return {
    status: finalStatus,
    migratedCount,
    skippedMalformedCount,
  };
}
