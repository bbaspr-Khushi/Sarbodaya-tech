import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildAttemptId,
  buildQueueId,
  GUEST_ACTOR_ID,
  IndexedDbAdapter,
  isValidLearnerUid,
  LOCAL_DB_NAME,
  LOCAL_DB_VERSION,
} from '../src/lib/localDb';
import { IndexedDbQuizAttemptAdapter } from '../src/lib/quiz/quizAttemptAdapter';
import { scoreQuizAttempt } from '../src/lib/quiz/quizEngine';
import { PROTOTYPE_QUIZ_QUESTIONS } from '../src/data/quizPrototypeData';
import {
  buildGlobalResumeKey,
  buildLevelResumeKey,
  buildModuleProgressKey,
  LearningProgressRepository,
} from '../src/lib/progress/progressRepository';
import {
  loadPracticeSubmissionsForActor,
  persistPracticeSubmissionForActor,
} from '../src/lib/practiceSessionPersistence';
import { CLOUD_PRACTICE_SYNC_ENABLED, PracticeSyncManager } from '../src/lib/syncManager';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

interface StoredObjectStore {
  name: string;
  keyPath: string;
  indexes: Map<string, { keyPath: string | string[]; unique: boolean }>;
  rows: Map<string, Record<string, unknown>>;
}

class FakeIndexedDbEnvironmentV3 {
  version = 0;
  readonly stores = new Map<string, StoredObjectStore>();
  failOpen = false;
  failBlocked = false;
  failTransaction = false;
  failQuotaExceeded = false;

  seedV2Database(): void {
    this.version = 2;
    this.stores.set('practiceAttempts', {
      name: 'practiceAttempts',
      keyPath: 'attemptId',
      indexes: new Map([
        ['by_uid', { keyPath: 'uid', unique: false }],
        ['by_createdAt', { keyPath: 'createdAt', unique: false }],
        ['by_syncStatus', { keyPath: 'syncStatus', unique: false }],
        ['by_uid_syncStatus', { keyPath: ['uid', 'syncStatus'], unique: false }],
        ['by_uid_level', { keyPath: ['uid', 'levelId'], unique: false }],
      ]),
      rows: new Map([
        [
          buildAttemptId('uid_v2_learner', 'basic-m0-l0'),
          {
            attemptId: buildAttemptId('uid_v2_learner', 'basic-m0-l0'),
            uid: 'uid_v2_learner',
            levelId: 'basic',
            activityId: 'basic-m0-l0',
            activityType: 'scenario',
            payload: { selectedOptionIds: ['voice_typing'] },
            resultSummary: null,
            submitted: true,
            completed: true,
            createdAt: '2026-12-16T08:00:00.000Z',
            updatedAt: '2026-12-16T08:00:00.000Z',
            syncStatus: 'pending',
          },
        ],
      ]),
    });

    this.stores.set('syncQueue', {
      name: 'syncQueue',
      keyPath: 'queueId',
      indexes: new Map([
        ['by_uid', { keyPath: 'uid', unique: false }],
        ['by_createdAt', { keyPath: 'createdAt', unique: false }],
        ['by_recordId', { keyPath: 'recordId', unique: false }],
      ]),
      rows: new Map([
        [
          buildQueueId('uid_v2_learner', 'practice_attempt', buildAttemptId('uid_v2_learner', 'basic-m0-l0')),
          {
            queueId: buildQueueId('uid_v2_learner', 'practice_attempt', buildAttemptId('uid_v2_learner', 'basic-m0-l0')),
            uid: 'uid_v2_learner',
            recordType: 'practice_attempt',
            recordId: buildAttemptId('uid_v2_learner', 'basic-m0-l0'),
            operation: 'upsert',
            createdAt: '2026-12-16T08:00:00.000Z',
            retryCount: 0,
            lastError: null,
          },
        ],
      ]),
    });

    this.stores.set('appMetadata', {
      name: 'appMetadata',
      keyPath: 'key',
      indexes: new Map(),
      rows: new Map([
        [
          'migration_uid_v2_learner',
          {
            key: 'migration_uid_v2_learner',
            dbVersion: 2,
            uid: 'uid_v2_learner',
            migrationStatus: 'completed',
            migratedCount: 1,
            skippedMalformedCount: 0,
            updatedAt: '2026-12-16T08:00:00.000Z',
          },
        ],
      ]),
    });

    const scopeKey = 'uid:uid_v2_learner__basic__m0';
    this.stores.set('quizAttempts', {
      name: 'quizAttempts',
      keyPath: 'id',
      indexes: new Map([
        ['by_uid', { keyPath: 'uid', unique: false }],
        ['by_scopeKey', { keyPath: 'scopeKey', unique: false }],
        ['by_levelId', { keyPath: 'levelId', unique: false }],
        ['by_moduleIndex', { keyPath: 'moduleIndex', unique: false }],
        ['by_completedAt', { keyPath: 'completedAtIso', unique: false }],
        ['by_submissionId', { keyPath: 'submissionId', unique: true }],
      ]),
      rows: new Map([
        [
          `quiz__${scopeKey}__a1__sub-v2-1`,
          {
            id: `quiz__${scopeKey}__a1__sub-v2-1`,
            submissionId: 'sub-v2-1',
            scopeKey,
            actorType: 'authenticated',
            uid: 'uid_v2_learner',
            attemptNumber: 1,
            levelId: 'basic',
            moduleIndex: 0,
            quizTitle: 'Basic Module 1 Quiz',
            totalQuestions: 5,
            correctCount: 5,
            incorrectCount: 0,
            unansweredCount: 0,
            percentage: 100,
            passed: true,
            completedAtIso: '2026-12-16T09:00:00.000Z',
            completedAtLabel: '2026-12-16',
            selectedAnswers: {},
            questionResults: [],
            completionConfirmed: true,
            completionPersistedToFirestore: false,
            persistenceMode: 'indexeddb_local',
            syncStatus: 'local_only',
            syncPreviewState: 'local_indexeddb',
          },
        ],
      ]),
    });
  }

  createFactory(): IDBFactory {
    if (typeof (globalThis as { IDBKeyRange?: unknown }).IDBKeyRange === 'undefined') {
      (globalThis as { IDBKeyRange: unknown }).IDBKeyRange = {
        only: (value: unknown) => ({ lower: value, upper: value }),
      };
    }

    const env = this;

    const makeRequest = <T,>(executor: (req: IDBRequest<T>) => void): IDBRequest<T> => {
      const req = {
        result: undefined as unknown as T,
        error: null,
        onsuccess: null as ((ev: Event) => void) | null,
        onerror: null as ((ev: Event) => void) | null,
      } as unknown as IDBRequest<T>;
      queueMicrotask(() => executor(req));
      return req;
    };

    const fakeDatabase = {
      name: LOCAL_DB_NAME,
      get version() {
        return env.version;
      },
      get objectStoreNames() {
        const names = Array.from(env.stores.keys());
        return {
          contains: (name: string) => env.stores.has(name),
          length: names.length,
          item: (idx: number) => names[idx] ?? null,
          [Symbol.iterator]: () => names[Symbol.iterator](),
        } as unknown as DOMStringList;
      },
      onversionchange: null,
      close: () => undefined,
      createObjectStore: (name: string, options?: IDBObjectStoreParameters) => {
        const store: StoredObjectStore = {
          name,
          keyPath: String(options?.keyPath ?? 'id'),
          indexes: new Map(),
          rows: new Map(),
        };
        env.stores.set(name, store);
        return {
          createIndex: (
            idxName: string,
            keyPath: string | string[],
            idxOpts?: IDBIndexParameters
          ) => {
            store.indexes.set(idxName, {
              keyPath,
              unique: Boolean(idxOpts?.unique),
            });
            return {} as IDBIndex;
          },
        } as unknown as IDBObjectStore;
      },
      transaction: (storeNames: string | string[]) => {
        const names = Array.isArray(storeNames) ? storeNames : [storeNames];
        for (const n of names) {
          if (!env.stores.has(n)) {
            throw new Error(`Object store "${n}" does not exist`);
          }
        }
        const tx = {
          error: null as Error | null,
          oncomplete: null as ((ev: Event) => void) | null,
          onerror: null as ((ev: Event) => void) | null,
          onabort: null as ((ev: Event) => void) | null,
          objectStore: (name: string) => {
            const store = env.stores.get(name)!;
            return {
              get: (key: unknown) =>
                makeRequest((req) => {
                  if (env.failTransaction) {
                    (req as unknown as { error: Error }).error = new Error('Simulated IDB get failure');
                    req.onerror?.(new Event('error'));
                    return;
                  }
                  const row = store.rows.get(String(key));
                  (req as unknown as { result: unknown }).result = row
                    ? structuredClone(row)
                    : undefined;
                  req.onsuccess?.(new Event('success'));
                }),
              put: (value: Record<string, unknown>) =>
                makeRequest((req) => {
                  if (env.failTransaction || env.failQuotaExceeded) {
                    const err = new Error(
                      env.failQuotaExceeded ? 'QuotaExceededError: storage limit reached' : 'Simulated IDB put failure'
                    );
                    if (env.failQuotaExceeded) err.name = 'QuotaExceededError';
                    (req as unknown as { error: Error }).error = err;
                    (tx as unknown as { error: Error | null }).error = err;
                    req.onerror?.(new Event('error'));
                    return;
                  }
                  const pk = String(value[store.keyPath]);
                  store.rows.set(pk, structuredClone(value));
                  (req as unknown as { result: unknown }).result = pk;
                  req.onsuccess?.(new Event('success'));
                }),
              delete: (key: unknown) =>
                makeRequest((req) => {
                  store.rows.delete(String(key));
                  req.onsuccess?.(new Event('success'));
                }),
              index: (idxName: string) => {
                const idx = store.indexes.get(idxName);
                if (!idx) throw new Error(`Index "${idxName}" missing on "${name}"`);
                const matchKey = (row: Record<string, unknown>, target: unknown) => {
                  if (Array.isArray(idx.keyPath)) {
                    const arr = Array.isArray(target) ? target : [];
                    return idx.keyPath.every((k, i) => row[k] === arr[i]);
                  }
                  return row[idx.keyPath] === target;
                };
                return {
                  getAll: (range?: { lower?: unknown }) =>
                    makeRequest((req) => {
                      if (env.failTransaction) {
                        (req as unknown as { error: Error }).error = new Error('Simulated IDB index error');
                        req.onerror?.(new Event('error'));
                        return;
                      }
                      const rows = Array.from(store.rows.values()).filter((r) =>
                        range ? matchKey(r, range.lower) : true
                      );
                      (req as unknown as { result: unknown }).result = structuredClone(rows);
                      req.onsuccess?.(new Event('success'));
                    }),
                  get: (key: unknown) =>
                    makeRequest((req) => {
                      const found = Array.from(store.rows.values()).find((r) => matchKey(r, key));
                      (req as unknown as { result: unknown }).result = found
                        ? structuredClone(found)
                        : undefined;
                      req.onsuccess?.(new Event('success'));
                    }),
                };
              },
            };
          },
        } as unknown as IDBTransaction;

        setTimeout(() => {
          if (env.failTransaction || tx.error) {
            if (!tx.error) {
              (tx as unknown as { error: Error | null }).error = new Error('Simulated IDB transaction error');
            }
            tx.onerror?.(new Event('error'));
          } else {
            tx.oncomplete?.(new Event('complete'));
          }
        }, 5);

        return tx;
      },
    } as unknown as IDBDatabase;

    return {
      open: (_name: string, targetVersion?: number) => {
        const openReq = {
          result: fakeDatabase,
          error: null,
          onupgradeneeded: null as ((ev: IDBVersionChangeEvent) => void) | null,
          onsuccess: null as ((ev: Event) => void) | null,
          onerror: null as ((ev: Event) => void) | null,
          onblocked: null as ((ev: Event) => void) | null,
        } as unknown as IDBOpenDBRequest;

        queueMicrotask(() => {
          if (env.failOpen) {
            (openReq as unknown as { error: Error }).error = new Error('Simulated IDB open failure');
            openReq.onerror?.(new Event('error'));
            return;
          }
          if (env.failBlocked) {
            openReq.onblocked?.(new Event('blocked') as unknown as IDBVersionChangeEvent);
            return;
          }
          const requestedVersion = targetVersion ?? 1;
          if (requestedVersion < env.version) {
            const verErr = new Error('VersionError: requested version is lower than existing');
            verErr.name = 'VersionError';
            (openReq as unknown as { error: Error }).error = verErr;
            openReq.onerror?.(new Event('error'));
            return;
          }
          if (requestedVersion > env.version) {
            env.version = requestedVersion;
            openReq.onupgradeneeded?.(new Event('upgradeneeded') as unknown as IDBVersionChangeEvent);
          }
          openReq.onsuccess?.(new Event('success'));
        });

        return openReq;
      },
    } as unknown as IDBFactory;
  }
}

test('19. Additive v2 -> v3 migration creates moduleProgress and learnerResume stores + indexes without modifying v1/v2 data', async () => {
  const env = new FakeIndexedDbEnvironmentV3();
  env.seedV2Database();

  const db = new IndexedDbAdapter(env.createFactory());
  assert.equal(LOCAL_DB_VERSION, 3);

  // Trigger open/upgrade via reading existing v2 practice data
  const v2Practice = await db.getAttemptsByUser('uid_v2_learner');
  assert.equal(v2Practice.length, 1);
  assert.equal(v2Practice[0].activityId, 'basic-m0-l0');

  const v2Queue = await db.getQueueByUser('uid_v2_learner');
  assert.equal(v2Queue.length, 1);

  const v2Quiz = await db.getQuizAttemptsByScopeRaw('uid:uid_v2_learner__basic__m0');
  assert.equal(v2Quiz.length, 1);

  const v2Meta = await db.getMetadata('migration_uid_v2_learner');
  assert.equal(v2Meta?.dbVersion, 2);

  // Verify v3 stores & indexes
  const modStore = env.stores.get('moduleProgress');
  assert.ok(modStore);
  assert.equal(modStore.keyPath, 'progressKey');
  for (const idx of ['by_actorId', 'by_uid', 'by_actor_level', 'by_syncStatus', 'by_updatedAt']) {
    assert.ok(modStore.indexes.has(idx), `Missing index ${idx} on moduleProgress`);
  }

  const resumeStore = env.stores.get('learnerResume');
  assert.ok(resumeStore);
  assert.equal(resumeStore.keyPath, 'resumeKey');
  for (const idx of ['by_actorId', 'by_uid', 'by_updatedAt']) {
    assert.ok(resumeStore.indexes.has(idx), `Missing index ${idx} on learnerResume`);
  }
});

test('20, 21 & 23. Progress, Resume, Quiz read-only integration, and concurrent writes persist reliably across simulated reload', async () => {
  const env = new FakeIndexedDbEnvironmentV3();
  const uid = 'uid_reload_test';
  const db1 = new IndexedDbAdapter(env.createFactory());
  const quiz1 = new IndexedDbQuizAttemptAdapter(db1, 3);
  const repo1 = new LearningProgressRepository(db1, quiz1);

  // 1. Concurrent stage writes on same module serialize safely without lost updates
  const [learnRes, watchRes, resumeRes] = await Promise.all([
    repo1.confirmLearnLesson(uid, 'basic', 0, 'basic-m0-l0'),
    repo1.confirmWatchStage(uid, 'basic', 0),
    repo1.saveLearnerResume(uid, {
      levelId: 'basic',
      moduleIndex: 0,
      lessonId: 'basic-m0-l0',
      stageId: 'watch',
    }),
  ]);
  assert.equal(learnRes.ok, true);
  assert.equal(watchRes.ok, true);
  assert.ok(resumeRes);

  // Idempotent re-confirm does not duplicate
  const repeatLearn = await repo1.confirmLearnLesson(uid, 'basic', 0, 'basic-m0-l0');
  assert.equal(repeatLearn.ok, true);
  if (repeatLearn.ok) {
    assert.deepEqual(repeatLearn.record.learnLessonIds, ['basic-m0-l0']);
  }

  // 2. Practice gate blocks premature confirmation until module activity is completed
  const blockedPractice = await repo1.confirmPracticeStage(uid, 'basic', 0);
  assert.equal(blockedPractice.ok, false);
  if (!blockedPractice.ok) {
    assert.equal(blockedPractice.reason, 'incomplete_practice_activities');
  }

  await persistPracticeSubmissionForActor({
    uid,
    activityId: 'basic-m0-l0',
    createdAt: '2026-12-18T00:10:00.000Z',
    nowIso: '2026-12-18T00:10:00.000Z',
    db: db1,
    syncMgr: new PracticeSyncManager({ db: db1, isOnline: () => true }),
    nextState: {
      activityId: 'basic-m0-l0',
      levelId: 'basic',
      payload: { selectedOptionIds: ['voice_typing'] },
      submitted: true,
      completed: true,
      feedback: null,
      updatedAt: '2026-12-18T00:10:00.000Z',
    },
  });

  const practiceConfirmed = await repo1.confirmPracticeStage(uid, 'basic', 0);
  assert.equal(practiceConfirmed.ok, true);

  // 3. Quiz attempt read-only integration (pass >=70% + explicit confirmation)
  const questions = PROTOTYPE_QUIZ_QUESTIONS.basic;
  const passAnswers = Object.fromEntries(questions.map((q) => [q.id, q.correctOptionIndex]));
  const quizAttempt = await quiz1.recordAttempt({
    submissionId: 'sub-progress-int-1',
    uid,
    levelId: 'basic',
    moduleIndex: 0,
    quizTitle: 'Module 1 Quiz',
    scoring: scoreQuizAttempt(questions, passAnswers),
    selectedAnswers: passAnswers,
    syncPreviewState: 'local_indexeddb',
  });
  assert.equal(quizAttempt.ok, true);
  if (quizAttempt.ok) {
    await quiz1.markCompletionConfirmed(uid, 'basic', 0, quizAttempt.record.id, false);
  }

  // 4. Draft Apply keeps module at 80% in_progress; full Apply completes module at 100%
  const applyDraft = await repo1.saveApplyProgress(uid, 'basic', 0, {
    summary: 'छोटो मस्यौदा',
    checklistDone: false,
    submit: true,
  });
  assert.equal(applyDraft.ok, false);

  const loadedBeforeApply = await repo1.loadModuleProgress(uid, 'basic', 0);
  assert.equal(loadedBeforeApply.summary.completedStagesCount, 4);
  assert.equal(loadedBeforeApply.summary.progressPercent, 80);
  assert.equal(loadedBeforeApply.summary.status, 'in_progress');

  const applySubmit = await repo1.saveApplyProgress(uid, 'basic', 0, {
    summary: 'मैले दैनिक अध्ययनमा नेपाली Voice Typing र AI सारांश अभ्यास सफलतापूर्वक लागू गरेँ।',
    checklistDone: true,
    submit: true,
  });
  assert.equal(applySubmit.ok, true);

  // Simulated browser reload -> fresh adapter + repository instances
  const db2 = new IndexedDbAdapter(env.createFactory());
  const quiz2 = new IndexedDbQuizAttemptAdapter(db2, 3);
  const repo2 = new LearningProgressRepository(db2, quiz2);

  const reloadedMod = await repo2.loadModuleProgress(uid, 'basic', 0);
  assert.equal(reloadedMod.summary.status, 'completed');
  assert.equal(reloadedMod.summary.completedStagesCount, 5);
  assert.equal(reloadedMod.summary.progressPercent, 100);
  assert.equal(reloadedMod.record?.syncStatus, 'local_only');

  const reloadedLevel = await repo2.loadLevelProgress(uid, 'basic');
  assert.equal(reloadedLevel.summary.completedModulesCount, 1);
  assert.equal(reloadedLevel.summary.completedStagesCount, 5);
  assert.equal(reloadedLevel.summary.progressPercent, 25); // 5 / 20

  const reloadedResumeLevel = await repo2.loadLearnerResume(uid, 'basic');
  assert.equal(reloadedResumeLevel?.lastLessonId, 'basic-m0-l0');
  assert.equal(reloadedResumeLevel?.lastStageId, 'watch');

  const reloadedResumeGlobal = await repo2.loadLearnerResume(uid);
  assert.equal(reloadedResumeGlobal?.levelId, 'basic');
  assert.equal(reloadedResumeGlobal?.lastLessonId, 'basic-m0-l0');
});

test('22, 24, 25, 26 & 27. Guest Practice & Progress persist offline across reload, isolate strictly from signed-in UIDs, never enqueue syncQueue, and block __guest__ UID spoofing', async () => {
  assert.equal(isValidLearnerUid(GUEST_ACTOR_ID), false);
  assert.equal(isValidLearnerUid('__guest__'), false);
  assert.equal(isValidLearnerUid('valid_uid_123'), true);

  const env = new FakeIndexedDbEnvironmentV3();
  const db1 = new IndexedDbAdapter(env.createFactory());
  const syncMgr1 = new PracticeSyncManager({ db: db1, isOnline: () => true });
  const quiz1 = new IndexedDbQuizAttemptAdapter(db1, 3);
  const repo1 = new LearningProgressRepository(db1, quiz1);

  // Guest submits Practice attempt & confirms Learn/Watch/Resume
  const guestPracticeRes = await persistPracticeSubmissionForActor({
    uid: null,
    activityId: 'basic-m2-l0',
    createdAt: '2026-12-18T00:20:00.000Z',
    nowIso: '2026-12-18T00:20:00.000Z',
    db: db1,
    syncMgr: syncMgr1,
    nextState: {
      activityId: 'basic-m2-l0',
      levelId: 'basic',
      payload: { promptText: 'अतिथि मोडको अभ्यास Prompt यहाँ छ।' },
      submitted: true,
      completed: true,
      feedback: null,
      updatedAt: '2026-12-18T00:20:00.000Z',
    },
  });
  assert.equal(guestPracticeRes.record.uid, GUEST_ACTOR_ID);
  assert.equal(guestPracticeRes.record.syncStatus, 'local_only');
  assert.equal(env.stores.get('syncQueue')!.rows.size, 0);

  await repo1.confirmLearnLesson(null, 'basic', 2, 'basic-m2-l0');
  await repo1.confirmWatchStage(null, 'basic', 2);
  await repo1.confirmPracticeStage(null, 'basic', 2);
  await repo1.saveLearnerResume(null, {
    levelId: 'basic',
    moduleIndex: 2,
    lessonId: 'basic-m2-l0',
    stageId: 'practice',
  });

  // Attempting syncManager.enqueuePracticeAttempt with GUEST_ACTOR_ID is rejected
  await syncMgr1.enqueuePracticeAttempt(GUEST_ACTOR_ID, 'forged');
  assert.equal(env.stores.get('syncQueue')!.rows.size, 0);

  // Simulated browser reload as Guest -> Practice + Progress + Resume are retained!
  const db2 = new IndexedDbAdapter(env.createFactory());
  const quiz2 = new IndexedDbQuizAttemptAdapter(db2, 3);
  const repo2 = new LearningProgressRepository(db2, quiz2);

  const hydratedGuestPractice = await loadPracticeSubmissionsForActor(null, db2);
  assert.equal(hydratedGuestPractice.practiceMap['basic-m2-l0']?.completed, true);
  assert.equal(
    hydratedGuestPractice.practiceMap['basic-m2-l0']?.payload.promptText,
    'अतिथि मोडको अभ्यास Prompt यहाँ छ।'
  );

  const guestModProgress = await repo2.loadModuleProgress(null, 'basic', 2);
  assert.equal(guestModProgress.summary.completedStagesCount, 3);
  assert.equal(guestModProgress.summary.progressPercent, 60);
  assert.equal(guestModProgress.record?.actorType, 'guest');
  assert.equal(guestModProgress.record?.syncStatus, 'local_only');

  const guestResume = await repo2.loadLearnerResume(null);
  assert.equal(guestResume?.lastLessonId, 'basic-m2-l0');

  // Guest signs in later as User A -> ZERO auto-transfer of Practice, Progress, or Resume!
  const userAPractice = await loadPracticeSubmissionsForActor('uid_signed_in_A', db2);
  assert.deepEqual(userAPractice.practiceMap, {});

  const userALevel = await repo2.loadLevelProgress('uid_signed_in_A', 'basic');
  assert.equal(userALevel.summary.completedStagesCount, 0);
  assert.equal(userALevel.summary.progressPercent, 0);
  assert.equal(await repo2.loadLearnerResume('uid_signed_in_A'), null);

  // Signed-in User A submits Practice -> queued cleanly in syncQueue (cloud disabled) while Guest remains untouched
  const syncMgr2 = new PracticeSyncManager({ db: db2, isOnline: () => true });
  await persistPracticeSubmissionForActor({
    uid: 'uid_signed_in_A',
    activityId: 'basic-m0-l0',
    createdAt: '2026-12-18T00:25:00.000Z',
    nowIso: '2026-12-18T00:25:00.000Z',
    db: db2,
    syncMgr: syncMgr2,
    nextState: {
      activityId: 'basic-m0-l0',
      levelId: 'basic',
      payload: { selectedOptionIds: ['voice_typing'] },
      submitted: true,
      completed: true,
      feedback: null,
      updatedAt: '2026-12-18T00:25:00.000Z',
    },
  });
  const userAQueue = await db2.getQueueByUser('uid_signed_in_A');
  assert.equal(userAQueue.length, 1);

  // User B still isolated from both Guest and User A
  const userBPlatform = await repo2.loadPlatformProgress('uid_signed_in_B');
  assert.equal(userBPlatform.summary.completedStagesCount, 0);
  assert.equal(await repo2.loadLearnerResume('uid_signed_in_B'), null);
});

test('28. Corrupted IndexedDB rows and IndexedDB error/unavailable/blocked/quota states are handled safely', async () => {
  const env = new FakeIndexedDbEnvironmentV3();
  const db = new IndexedDbAdapter(env.createFactory());
  const quiz = new IndexedDbQuizAttemptAdapter(db, 3);
  const repo = new LearningProgressRepository(db, quiz);

  // Seed 1 valid record & 1 corrupted record for uid_corrupt_check
  await repo.confirmLearnLesson('uid_corrupt_check', 'basic', 0, 'basic-m0-l0');
  const badKey = buildModuleProgressKey('uid:uid_corrupt_check', 'basic', 1);
  env.stores.get('moduleProgress')!.rows.set(badKey, {
    progressKey: badKey,
    actorId: 'uid:uid_corrupt_check',
    actorType: 'authenticated',
    uid: 'uid_corrupt_check',
    levelId: 'basic',
    moduleIndex: 99, // invalid module index
  });

  const corruptedResumeKey = buildLevelResumeKey('uid:uid_corrupt_check', 'basic');
  env.stores.get('learnerResume')!.rows.set(corruptedResumeKey, {
    resumeKey: corruptedResumeKey,
    actorId: 'uid:uid_corrupt_check',
    actorType: 'authenticated',
    uid: 'uid_corrupt_check',
    levelId: 'basic',
    lastModuleIndex: 0,
    lastLessonId: 'invalid-lesson',
    lastStageId: 'learn',
    updatedAt: 'not-a-date',
  });
  const badGlobalResumeKey = buildGlobalResumeKey('uid:uid_corrupt_check');
  env.stores.get('learnerResume')!.rows.set(badGlobalResumeKey, 'not-an-object' as unknown as Record<string, unknown>);

  const levelRes = await repo.loadLevelProgress('uid_corrupt_check', 'basic');
  assert.equal(levelRes.corruptedCount, 1);
  assert.equal(levelRes.summary.modules[0].stages.learn.status, 'completed');
  assert.equal(await repo.loadLearnerResume('uid_corrupt_check', 'basic'), null);
  assert.equal(await repo.loadLearnerResume('uid_corrupt_check'), null);

  // QuotaExceededError propagates instead of falsely reporting success
  env.failQuotaExceeded = true;
  await assert.rejects(
    () => repo.confirmWatchStage('uid_corrupt_check', 'basic', 0),
    /QuotaExceededError/
  );
  env.failQuotaExceeded = false;

  // Transaction failure propagates
  env.failTransaction = true;
  await assert.rejects(() => repo.loadModuleProgress('uid_corrupt_check', 'basic', 0));
  env.failTransaction = false;

  // Downgrade VersionError propagates cleanly
  const downgradeEnv = new FakeIndexedDbEnvironmentV3();
  downgradeEnv.version = 99;
  const downgradeRepo = new LearningProgressRepository(
    new IndexedDbAdapter(downgradeEnv.createFactory()),
    new IndexedDbQuizAttemptAdapter(new IndexedDbAdapter(downgradeEnv.createFactory()), 3)
  );
  await assert.rejects(() => downgradeRepo.loadModuleProgress('uid_x', 'basic', 0), /VersionError/);

  // Blocked upgrade propagates cleanly
  const blockedEnv = new FakeIndexedDbEnvironmentV3();
  blockedEnv.failBlocked = true;
  const blockedRepo = new LearningProgressRepository(
    new IndexedDbAdapter(blockedEnv.createFactory()),
    new IndexedDbQuizAttemptAdapter(new IndexedDbAdapter(blockedEnv.createFactory()), 3)
  );
  await assert.rejects(() => blockedRepo.loadModuleProgress('uid_x', 'basic', 0), /blocked/i);

  // Unsupported environment
  const unsupportedRepo = new LearningProgressRepository(
    new IndexedDbAdapter(null),
    new IndexedDbQuizAttemptAdapter(new IndexedDbAdapter(null), 3)
  );
  assert.equal(unsupportedRepo.isSupported(), false);
  await assert.rejects(() => unsupportedRepo.loadModuleProgress('uid_x', 'basic', 0), /unavailable/i);
});

test('29. Cloud Sync stays disabled and existing Firestore security rule boundaries remain intact', () => {
  assert.equal(CLOUD_PRACTICE_SYNC_ENABLED, false);
  const prodRules = fs.readFileSync(path.join(ROOT_DIR, 'firestore.rules'), 'utf8');
  assert.match(prodRules, /match \/users\/\{userId\}/);
  assert.match(prodRules, /match \/enrollments\/\{levelId\}/);
  assert.match(prodRules, /match \/contactInquiries\/\{inquiryId\}/);
});

