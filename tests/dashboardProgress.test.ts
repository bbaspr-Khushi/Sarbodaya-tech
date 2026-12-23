import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { COURSE_LEVELS, LevelId } from '../src/data/platformContent';
import { PROTOTYPE_QUIZ_QUESTIONS } from '../src/data/quizPrototypeData';
import {
  buildAttemptId,
  GUEST_ACTOR_ID,
  IndexedDbAdapter,
  LOCAL_DB_VERSION,
} from '../src/lib/localDb';
import { IndexedDbQuizAttemptAdapter } from '../src/lib/quiz/quizAttemptAdapter';
import { scoreQuizAttempt } from '../src/lib/quiz/quizEngine';
import {
  buildGlobalResumeKey,
  buildLevelResumeKey,
  buildModuleProgressKey,
  LearningProgressRepository,
} from '../src/lib/progress/progressRepository';
import {
  createCoursePlayerService,
  resolveInitialCourseLocation,
} from '../src/lib/progress/coursePlayerController';
import { getCurriculumMapping } from '../src/lib/progress/curriculumMap';
import {
  computeDashboardMetrics,
  createDashboardProgressService,
  resolveContinueLearningTarget,
  resolveLevelContinueTarget,
  resolveModuleResumeTarget,
  validateResumeDestination,
} from '../src/lib/progress/dashboardProgressController';
import { CLOUD_PRACTICE_SYNC_ENABLED, PracticeSyncManager } from '../src/lib/syncManager';
import { LevelEnrollment } from '../src/contexts/AuthContext';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

interface StoredObjectStore {
  name: string;
  keyPath: string;
  indexes: Map<string, { keyPath: string | string[]; unique: boolean }>;
  rows: Map<string, Record<string, unknown>>;
}

class InMemoryIndexedDbEnv {
  version = 0;
  readonly stores = new Map<string, StoredObjectStore>();
  failWrite = false;
  failRead = false;

  private ensureStore(
    name: string,
    keyPath: string,
    indexes: Array<[string, string | string[], boolean]> = []
  ): void {
    if (!this.stores.has(name)) {
      this.stores.set(name, {
        name,
        keyPath,
        indexes: new Map(
          indexes.map(([idxName, idxKeyPath, unique]) => [
            idxName,
            { keyPath: idxKeyPath, unique },
          ])
        ),
        rows: new Map(),
      });
    }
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

    const getIndexKey = (row: Record<string, unknown>, keyPath: string | string[]) => {
      if (Array.isArray(keyPath)) {
        return keyPath.map((k) => row[k]);
      }
      return row[keyPath];
    };

    const keyEquals = (a: unknown, b: unknown): boolean => {
      if (Array.isArray(a) && Array.isArray(b)) {
        return a.length === b.length && a.every((item, i) => item === b[i]);
      }
      return a === b;
    };

    const fakeDatabase = {
      name: 'ai_sikau_local_db',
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
                  if (env.failRead) {
                    const err = new Error('IndexedDB read failure');
                    (req as unknown as { error: Error }).error = err;
                    (tx as unknown as { error: Error | null }).error = err;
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
                  if (env.failWrite) {
                    const err = new Error('IndexedDB write failure');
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
              getAll: (queryKey?: unknown) =>
                makeRequest((req) => {
                  if (env.failRead) {
                    const err = new Error('IndexedDB read failure');
                    (req as unknown as { error: Error }).error = err;
                    req.onerror?.(new Event('error'));
                    return;
                  }
                  const all = Array.from(store.rows.values()).map((r) => structuredClone(r));
                  const target =
                    queryKey &&
                    typeof queryKey === 'object' &&
                    'lower' in (queryKey as Record<string, unknown>)
                      ? (queryKey as { lower: unknown }).lower
                      : queryKey;
                  (req as unknown as { result: unknown }).result =
                    target === undefined ? all : all.filter((r) => r[store.keyPath] === target);
                  req.onsuccess?.(new Event('success'));
                }),
              index: (idxName: string) => {
                const idx = store.indexes.get(idxName);
                if (!idx) throw new Error(`Index "${idxName}" missing on "${name}"`);
                return {
                  getAll: (range?: unknown) =>
                    makeRequest((req) => {
                      if (env.failRead) {
                        const err = new Error('IndexedDB read failure');
                        (req as unknown as { error: Error }).error = err;
                        req.onerror?.(new Event('error'));
                        return;
                      }
                      const target =
                        range &&
                        typeof range === 'object' &&
                        'lower' in (range as Record<string, unknown>)
                          ? (range as { lower: unknown }).lower
                          : range;
                      const rows = Array.from(store.rows.values()).filter((r) =>
                        target === undefined
                          ? true
                          : keyEquals(getIndexKey(r, idx.keyPath), target)
                      );
                      (req as unknown as { result: unknown }).result = structuredClone(rows);
                      req.onsuccess?.(new Event('success'));
                    }),
                  get: (key: unknown) =>
                    makeRequest((req) => {
                      const target =
                        key &&
                        typeof key === 'object' &&
                        'lower' in (key as Record<string, unknown>)
                          ? (key as { lower: unknown }).lower
                          : key;
                      const found = Array.from(store.rows.values()).find((r) =>
                        keyEquals(getIndexKey(r, idx.keyPath), target)
                      );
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
          if (env.failWrite || env.failRead || tx.error) {
            if (!tx.error) {
              (tx as unknown as { error: Error | null }).error = new Error(
                'Simulated IDB transaction error'
              );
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
      open: (_name: string, requestedVersion?: number) => {
        const targetVer = requestedVersion ?? LOCAL_DB_VERSION;
        const openReq = {
          result: fakeDatabase,
          error: null,
          transaction: null as unknown as IDBTransaction,
          onupgradeneeded: null as ((ev: IDBVersionChangeEvent) => void) | null,
          onsuccess: null as ((ev: Event) => void) | null,
          onerror: null as ((ev: Event) => void) | null,
          onblocked: null as ((ev: Event) => void) | null,
        } as unknown as IDBOpenDBRequest;

        queueMicrotask(() => {
          const oldVersion = env.version;
          if (oldVersion < targetVer) {
            env.version = targetVer;
            env.ensureStore('practiceAttempts', 'attemptId', [
              ['by_uid', 'uid', false],
              ['by_createdAt', 'createdAt', false],
              ['by_syncStatus', 'syncStatus', false],
              ['by_uid_syncStatus', ['uid', 'syncStatus'], false],
              ['by_uid_level', ['uid', 'levelId'], false],
            ]);
            env.ensureStore('syncQueue', 'queueId', [
              ['by_uid', 'uid', false],
              ['by_createdAt', 'createdAt', false],
              ['by_recordId', 'recordId', false],
            ]);
            env.ensureStore('appMetadata', 'key');
            env.ensureStore('quizAttempts', 'id', [
              ['by_uid', 'uid', false],
              ['by_scopeKey', 'scopeKey', false],
              ['by_levelId', 'levelId', false],
              ['by_moduleIndex', 'moduleIndex', false],
              ['by_completedAt', 'completedAtIso', false],
              ['by_submissionId', 'submissionId', true],
            ]);
            env.ensureStore('moduleProgress', 'progressKey', [
              ['by_actorId', 'actorId', false],
              ['by_actor_level', ['actorId', 'levelId'], false],
            ]);
            env.ensureStore('learnerResume', 'resumeKey', [['by_actorId', 'actorId', false]]);

            (openReq as unknown as { transaction: unknown }).transaction = {
              objectStore: (storeName: string) => {
                const st = env.stores.get(storeName)!;
                return {
                  indexNames: { contains: (i: string) => st.indexes.has(i) },
                  createIndex: (
                    idxName: string,
                    keyPath: string | string[],
                    opts?: { unique?: boolean }
                  ) => {
                    st.indexes.set(idxName, { keyPath, unique: Boolean(opts?.unique) });
                  },
                };
              },
            };
            openReq.onupgradeneeded?.({
              oldVersion,
              newVersion: targetVer,
            } as IDBVersionChangeEvent);
          }
          openReq.onsuccess?.(new Event('success'));
        });

        return openReq;
      },
    } as unknown as IDBFactory;
  }
}

function setupDashboardHarness(options?: { isOnline?: boolean }) {
  const env = new InMemoryIndexedDbEnv();
  const db = new IndexedDbAdapter(env.createFactory());
  const quizAdapter = new IndexedDbQuizAttemptAdapter(db, 3);
  const repo = new LearningProgressRepository(db, quizAdapter);
  const syncMgr = new PracticeSyncManager({
    db,
    isOnline: () => options?.isOnline ?? true,
  });
  const coursePlayer = createCoursePlayerService(repo);
  const dashboardService = createDashboardProgressService(repo, syncMgr);
  return { env, db, quizAdapter, repo, syncMgr, coursePlayer, dashboardService };
}

async function completeAllStagesOfModule(params: {
  uid: string | null;
  levelId: LevelId;
  moduleIndex: number;
  harness: ReturnType<typeof setupDashboardHarness>;
}) {
  const { uid, levelId, moduleIndex, harness } = params;
  const level = COURSE_LEVELS.find((l) => l.id === levelId)!;
  const mod = level.modules[moduleIndex];
  const map = getCurriculumMapping().levels[levelId].modules[moduleIndex];
  const actorScope = uid ?? GUEST_ACTOR_ID;
  const nowIso = '2026-12-18T00:00:00.000Z';

  // 1. Learn
  for (const lessonId of map.lessonIds) {
    const out = await harness.coursePlayer.confirmLearnLesson({
      uid,
      levelId,
      moduleIndex,
      lessonId,
    });
    assert.equal(out.ok, true);
  }

  // 2. Watch (online)
  const watchOut = await harness.coursePlayer.confirmWatchStage({
    uid,
    level,
    moduleIndex,
    isOnline: true,
  });
  assert.equal(watchOut.ok, true);

  // 3. Practice activities + confirm
  for (const activityId of map.practiceActivityIds) {
    const attemptRecord = {
      attemptId: buildAttemptId(actorScope, activityId),
      uid: actorScope,
      levelId,
      activityId,
      activityType: 'scenario' as const,
      payload: {},
      resultSummary: null,
      submitted: true,
      completed: true,
      createdAt: nowIso,
      updatedAt: nowIso,
      syncStatus: uid ? ('pending' as const) : ('local_only' as const),
    };
    if (uid) {
      await harness.db.putAttempt(attemptRecord);
    } else {
      await harness.db.putGuestAttempt(attemptRecord);
    }
  }
  const pracOut = await harness.coursePlayer.confirmPracticeStage({
    uid,
    levelId,
    moduleIndex,
  });
  assert.equal(pracOut.ok, true);

  // 4. Test (pass + confirm; only for modules with dedicated questions — currently all 17 have questions or if pending, confirm wouldn't apply)
  const questions = PROTOTYPE_QUIZ_QUESTIONS[levelId].filter((q) => q.moduleIndex === moduleIndex);
  assert.ok(questions.length > 0, `Expected dedicated questions for ${levelId} m${moduleIndex}`);
  const correctAnswers = Object.fromEntries(questions.map((q) => [q.id, q.correctOptionIndex]));
  const scoring = scoreQuizAttempt(questions, correctAnswers);
  const quizRec = await harness.quizAdapter.recordAttempt({
    submissionId: `sub-${actorScope}-${levelId}-m${moduleIndex}`,
    uid: uid ?? undefined,
    levelId,
    moduleIndex,
    quizTitle: mod.title,
    scoring,
    selectedAnswers: correctAnswers,
    syncPreviewState: 'local_indexeddb',
  });
  assert.equal(quizRec.ok, true);
  if (quizRec.ok) {
    await harness.quizAdapter.markCompletionConfirmed(
      uid ?? undefined,
      levelId,
      moduleIndex,
      quizRec.record.id,
      false
    );
  }

  // 5. Apply
  const applyOut = await harness.coursePlayer.saveApplyStage({
    uid,
    levelId,
    moduleIndex,
    summary: 'मैले यस मोड्युलमा सिकेका AI अभ्यासहरू वास्तविक कक्षा र काममा लागू गरी जाँच गरेँ।',
    checklistDone: true,
    capstoneReviewConfirmed: map.isCapstoneModule,
    submit: true,
  });
  assert.equal(applyOut.ok, true);
}

// Test 1: Curriculum denominators & zero progress
test('Test 1 & 2: Curriculum denominators (20/25/30/75) and zero progress dashboard metrics', async () => {
  const harness = setupDashboardHarness();
  const snap = await harness.dashboardService.loadDashboardSnapshot({ uid: 'uid-zero-01' });

  assert.equal(snap.platformSummary.totalModules, 15);
  assert.equal(snap.platformSummary.totalStages, 75);
  assert.equal(snap.platformSummary.levels.basic.totalModules, 4);
  assert.equal(snap.platformSummary.levels.basic.totalStages, 20);
  assert.equal(snap.platformSummary.levels.intermediate.totalModules, 5);
  assert.equal(snap.platformSummary.levels.intermediate.totalStages, 25);
  assert.equal(snap.platformSummary.levels.advanced.totalModules, 6);
  assert.equal(snap.platformSummary.levels.advanced.totalStages, 30);

  assert.equal(snap.metrics.completedModulesCount, 0);
  assert.equal(snap.metrics.completedStagesCount, 0);
  assert.equal(snap.metrics.overallProgressPercent, 0);
  assert.equal(snap.metrics.hasAnyProgress, false);
  assert.equal(snap.platformSummary.levels.basic.levelStatus, 'not_started');
});

// Test 3: Partial module progress calculates accurately
test('Test 3: Partial module progress calculates exact module, level, and platform percentages', async () => {
  const harness = setupDashboardHarness();
  const uid = 'uid-partial-01';
  const basicLevel = COURSE_LEVELS.find((l) => l.id === 'basic')!;

  await harness.coursePlayer.confirmLearnLesson({
    uid,
    levelId: 'basic',
    moduleIndex: 0,
    lessonId: 'basic-m0-l0',
  });
  let snap = await harness.dashboardService.loadDashboardSnapshot({ uid });
  assert.equal(snap.platformSummary.levels.basic.modules[0].completedStagesCount, 1);
  assert.equal(snap.platformSummary.levels.basic.modules[0].progressPercent, 20);
  assert.equal(snap.platformSummary.levels.basic.modules[0].status, 'in_progress');
  assert.equal(snap.platformSummary.levels.basic.completedStagesCount, 1);
  assert.equal(snap.platformSummary.levels.basic.progressPercent, 5); // 1/20 = 5%
  assert.equal(snap.metrics.completedStagesCount, 1);
  assert.equal(snap.metrics.overallProgressPercent, 1); // Math.round(1/85*100) = 1%

  await harness.coursePlayer.confirmWatchStage({
    uid,
    level: basicLevel,
    moduleIndex: 0,
    isOnline: true,
  });
  snap = await harness.dashboardService.loadDashboardSnapshot({ uid });
  assert.equal(snap.platformSummary.levels.basic.modules[0].completedStagesCount, 2);
  assert.equal(snap.platformSummary.levels.basic.modules[0].progressPercent, 40);
  assert.equal(snap.platformSummary.levels.basic.progressPercent, 10); // 2/20 = 10%
  assert.equal(snap.metrics.completedModulesCount, 0);
});

// Test 4: Full module completion (5/5 = 100%)
test('Test 4: Full module completion marks module completed (5/5, 100%) and updates level total', async () => {
  const harness = setupDashboardHarness();
  const uid = 'uid-fullmod-01';
  await completeAllStagesOfModule({ uid, levelId: 'basic', moduleIndex: 0, harness });

  const snap = await harness.dashboardService.loadDashboardSnapshot({ uid });
  const mod0 = snap.platformSummary.levels.basic.modules[0];
  assert.equal(mod0.completedStagesCount, 5);
  assert.equal(mod0.progressPercent, 100);
  assert.equal(mod0.status, 'completed');

  assert.equal(snap.platformSummary.levels.basic.completedModulesCount, 1);
  assert.equal(snap.platformSummary.levels.basic.completedStagesCount, 5);
  assert.equal(snap.platformSummary.levels.basic.progressPercent, 25); // 5/20 = 25%
  assert.equal(snap.platformSummary.levels.basic.levelStatus, 'in_progress');
  assert.equal(snap.metrics.completedModulesCount, 1);
  assert.equal(snap.metrics.completedStagesCount, 5);
  assert.equal(snap.metrics.overallProgressPercent, 7); // Math.round(5/75*100) = 7%
});

// Test 5: Failed quiz or unconfirmed passed quiz does NOT mark Test or Module completed
test('Test 5: Failed quiz and unconfirmed passed quiz do NOT complete Test stage or Module', async () => {
  const harness = setupDashboardHarness();
  const uid = 'uid-quiz-guard';
  const questions = PROTOTYPE_QUIZ_QUESTIONS.basic.filter((q) => q.moduleIndex === 0);

  // Attempt 1: fail (0% score)
  const wrongAnswers = Object.fromEntries(
    questions.map((q) => [q.id, (q.correctOptionIndex + 1) % q.options.length])
  );
  const failedScoring = scoreQuizAttempt(questions, wrongAnswers);
  assert.equal(failedScoring.passed, false);
  await harness.quizAdapter.recordAttempt({
    submissionId: 'sub-fail-1',
    uid,
    levelId: 'basic',
    moduleIndex: 0,
    quizTitle: 'Basic M01',
    scoring: failedScoring,
    selectedAnswers: wrongAnswers,
    syncPreviewState: 'local_indexeddb',
  });

  let snap = await harness.dashboardService.loadDashboardSnapshot({ uid });
  assert.equal(snap.platformSummary.levels.basic.modules[0].stages.test.status, 'in_progress');
  assert.equal(snap.metrics.completedStagesCount, 0);

  // Attempt 2: pass (100%) but NOT confirmed
  const correctAnswers = Object.fromEntries(questions.map((q) => [q.id, q.correctOptionIndex]));
  const passedScoring = scoreQuizAttempt(questions, correctAnswers);
  assert.equal(passedScoring.passed, true);
  await harness.quizAdapter.recordAttempt({
    submissionId: 'sub-pass-unconfirmed',
    uid,
    levelId: 'basic',
    moduleIndex: 0,
    quizTitle: 'Basic M01',
    scoring: passedScoring,
    selectedAnswers: correctAnswers,
    syncPreviewState: 'local_indexeddb',
  });

  snap = await harness.dashboardService.loadDashboardSnapshot({ uid });
  assert.equal(snap.platformSummary.levels.basic.modules[0].stages.test.status, 'in_progress');
  assert.equal(
    snap.platformSummary.levels.basic.modules[0].testSubProgress.hasPassedAndConfirmed,
    false
  );
  assert.equal(snap.metrics.completedStagesCount, 0);
});

// Test 6: Draft or invalid Apply does NOT mark Apply or Module completed
test('Test 6: Draft, short (<25 chars), or unchecked Apply stays in_progress and does not count', async () => {
  const harness = setupDashboardHarness();
  const uid = 'uid-apply-draft';

  await harness.coursePlayer.saveApplyStage({
    uid,
    levelId: 'basic',
    moduleIndex: 0,
    summary: 'यो छोटो मस्यौदा मात्र हो', // < 25 non-whitespace chars
    checklistDone: false,
    submit: false,
  });

  const snap = await harness.dashboardService.loadDashboardSnapshot({ uid });
  const mod0 = snap.platformSummary.levels.basic.modules[0];
  assert.equal(mod0.stages.apply.status, 'in_progress');
  assert.equal(mod0.completedStagesCount, 0);
  assert.equal(mod0.status, 'in_progress');
  assert.equal(snap.metrics.completedModulesCount, 0);
});

// Test 7: Level completion requires ALL modules completed
test('Test 7: Basic level completes only when all 4 modules (20/20 stages) are completed', async () => {
  const harness = setupDashboardHarness();
  const uid = 'uid-level-complete';

  for (let m = 0; m < 3; m++) {
    await completeAllStagesOfModule({ uid, levelId: 'basic', moduleIndex: m, harness });
  }

  let snap = await harness.dashboardService.loadDashboardSnapshot({ uid });
  assert.equal(snap.platformSummary.levels.basic.completedModulesCount, 3);
  assert.equal(snap.platformSummary.levels.basic.completedStagesCount, 15);
  assert.equal(snap.platformSummary.levels.basic.progressPercent, 75);
  assert.equal(snap.platformSummary.levels.basic.levelStatus, 'in_progress');
  assert.equal(snap.metrics.completedLevelsCount, 0);

  await completeAllStagesOfModule({ uid, levelId: 'basic', moduleIndex: 3, harness });
  snap = await harness.dashboardService.loadDashboardSnapshot({ uid });
  assert.equal(snap.platformSummary.levels.basic.completedModulesCount, 4);
  assert.equal(snap.platformSummary.levels.basic.completedStagesCount, 20);
  assert.equal(snap.platformSummary.levels.basic.progressPercent, 100);
  assert.equal(snap.platformSummary.levels.basic.levelStatus, 'completed');
  assert.equal(snap.metrics.completedLevelsCount, 1);
  assert.equal(snap.metrics.overallProgressPercent, 27); // 20/75 = 26.67 -> 27%
});

// Test 8 & 9: Legacy completedSteps excluded from progress % & Dashboard removes toggleMethodStep
test('Test 8 & 9: Legacy Firestore completedSteps do NOT inflate progress % and toggleMethodStep is removed from Dashboard', async () => {
  const harness = setupDashboardHarness();
  const uid = 'uid-legacy-only';

  const enrollments: Partial<Record<LevelId, LevelEnrollment>> = {
    basic: {
      userId: uid,
      levelId: 'basic',
      status: 'completed',
      completedSteps: ['learn', 'watch', 'practice', 'test', 'apply'],
      savedNotes: 'Legacy note',
    },
  };

  const snap = await harness.dashboardService.loadDashboardSnapshot({ uid, enrollments });
  assert.equal(snap.platformSummary.levels.basic.completedModulesCount, 0);
  assert.equal(snap.platformSummary.levels.basic.completedStagesCount, 0);
  assert.equal(snap.platformSummary.levels.basic.progressPercent, 0);
  assert.equal(snap.platformSummary.levels.basic.levelStatus, 'enrolled');
  assert.equal(snap.platformSummary.levels.basic.legacyEnrollment.present, true);
  assert.deepEqual(snap.platformSummary.levels.basic.legacyEnrollment.legacyCompletedSteps, [
    'learn',
    'watch',
    'practice',
    'test',
    'apply',
  ]);
  assert.equal(snap.metrics.completedStagesCount, 0);
  assert.equal(snap.metrics.overallProgressPercent, 0);

  const dashboardSource = fs.readFileSync(
    path.join(ROOT_DIR, 'src/components/LearnerDashboard.tsx'),
    'utf8'
  );
  assert.equal(dashboardSource.includes('toggleMethodStep'), false);
  assert.equal(CLOUD_PRACTICE_SYNC_ENABLED, false);
});

// Test 10 & 11: Continue Learning restores exact lesson & stage (Global, Level, Module)
test('Test 10 & 11: Continue Learning restores exact saved lesson and stage cleanly', async () => {
  const harness = setupDashboardHarness();
  const uid = 'uid-resume-exact';

  await harness.coursePlayer.saveResume({
    uid,
    levelId: 'advanced',
    moduleIndex: 2,
    lessonId: 'advanced-m2-l3',
    stageId: 'apply',
  });

  const snap = await harness.dashboardService.loadDashboardSnapshot({ uid });
  assert.equal(snap.continueTarget.kind, 'resume');
  assert.equal(snap.continueTarget.levelId, 'advanced');
  assert.equal(snap.continueTarget.moduleIndex, 2);
  assert.equal(snap.continueTarget.lessonId, 'advanced-m2-l3');
  assert.equal(snap.continueTarget.stageId, 'apply');
  assert.equal(snap.continueTarget.isFallback, false);
  assert.equal(snap.continueTarget.hasIgnoredInvalidResume, false);

  // Verify CoursePlayer location resolver honors explicit initialStageId alongside initialLessonId
  const advLessons = [
    { id: 'advanced-m2-l0', moduleIndex: 2, globalIndex: 10 },
    { id: 'advanced-m2-l3', moduleIndex: 2, globalIndex: 13 },
  ];
  const resolved = resolveInitialCourseLocation({
    initialLessonId: snap.continueTarget.lessonId,
    initialStageId: snap.continueTarget.stageId,
    savedResume: null,
    lessons: advLessons,
  });
  assert.equal(resolved.lessonIndex, 13);
  assert.equal(resolved.moduleIndex, 2);
  assert.equal(resolved.stageId, 'apply');
  assert.equal(resolved.resumedFromSaved, true);

  // Verify Level & Module resume helpers
  const levelTarget = resolveLevelContinueTarget({
    levelSummary: snap.platformSummary.levels.advanced,
    levelResume: snap.levelResumes.advanced,
  });
  assert.equal(levelTarget.kind, 'resume');
  assert.equal(levelTarget.lessonId, 'advanced-m2-l3');
  assert.equal(levelTarget.stageId, 'apply');

  const modTarget = resolveModuleResumeTarget({
    levelId: 'advanced',
    moduleIndex: 2,
    moduleSummary: snap.platformSummary.levels.advanced.modules[2],
    levelResume: snap.levelResumes.advanced,
  });
  assert.equal(modTarget.resumedFromSaved, true);
  assert.equal(modTarget.lessonId, 'advanced-m2-l3');
  assert.equal(modTarget.stageId, 'apply');
});

// Test 12: Invalid or corrupted resume targets safely ignored
test('Test 12: Invalid or corrupted resume records are safely ignored and fall back to valid destination', async () => {
  const harness = setupDashboardHarness();
  const uid = 'uid-invalid-resume';
  const actorId = `uid:${uid}`;

  // Inject malformed global resume (invalid moduleIndex & lessonId)
  await harness.db.putLearnerResume({
    resumeKey: buildGlobalResumeKey(actorId),
    actorId,
    actorType: 'authenticated',
    uid,
    levelId: 'basic',
    lastModuleIndex: 99,
    lastLessonId: 'non-existent-lesson',
    lastStageId: 'practice',
    updatedAt: '2026-12-18T00:00:00.000Z',
  });

  // Also test validateResumeDestination directly against unknown stage & level
  assert.equal(
    validateResumeDestination({
      resumeKey: buildLevelResumeKey(actorId, 'basic'),
      actorId,
      actorType: 'authenticated',
      uid,
      levelId: 'unknown' as LevelId,
      lastModuleIndex: 0,
      lastLessonId: 'basic-m0-l0',
      lastStageId: 'learn',
      updatedAt: '2026-12-18T00:00:00.000Z',
    }),
    null
  );

  // Confirm Load recovers gracefully without crashing
  const snap = await harness.dashboardService.loadDashboardSnapshot({ uid });
  assert.equal(snap.globalResume, null);
  assert.equal(snap.continueTarget.kind, 'start_or_next');
  assert.equal(snap.continueTarget.levelId, 'basic');
  assert.equal(snap.continueTarget.moduleIndex, 0);
  assert.equal(snap.continueTarget.lessonId, 'basic-m0-l0');
  assert.equal(snap.continueTarget.stageId, 'learn');

  // Test resolveContinueLearningTarget explicitly when passed an unvalidated object
  const fallbackTarget = resolveContinueLearningTarget({
    platformSummary: snap.platformSummary,
    globalResume: {
      resumeKey: buildGlobalResumeKey(actorId),
      actorId,
      actorType: 'authenticated',
      uid,
      levelId: 'basic',
      lastModuleIndex: 42,
      lastLessonId: 'bad-id',
      lastStageId: 'test',
      updatedAt: '2026-12-18T00:00:00.000Z',
    },
  });
  assert.equal(fallbackTarget.hasIgnoredInvalidResume, true);
  assert.equal(fallbackTarget.isFallback, true);
  assert.equal(fallbackTarget.levelId, 'basic');
  assert.equal(fallbackTarget.lessonId, 'basic-m0-l0');
  assert.equal(fallbackTarget.stageId, 'learn');
});

// Test 13: No resume fallback points to first incomplete module & stage
test('Test 13: Missing resume directs learner to first incomplete module and stage', async () => {
  const harness = setupDashboardHarness();
  const uid = 'uid-no-resume';

  // Complete Basic Module 0 completely, and Learn+Watch of Basic Module 1 (without saving resume)
  await completeAllStagesOfModule({ uid, levelId: 'basic', moduleIndex: 0, harness });
  await harness.coursePlayer.confirmLearnLesson({
    uid,
    levelId: 'basic',
    moduleIndex: 1,
    lessonId: 'basic-m1-l0',
  });

  const snap = await harness.dashboardService.loadDashboardSnapshot({ uid });
  assert.equal(snap.globalResume, null);
  assert.equal(snap.continueTarget.kind, 'start_or_next');
  assert.equal(snap.continueTarget.isFallback, true);
  assert.equal(snap.continueTarget.levelId, 'basic');
  assert.equal(snap.continueTarget.moduleIndex, 1);
  assert.equal(snap.continueTarget.lessonId, 'basic-m1-l0');
  assert.equal(snap.continueTarget.stageId, 'watch'); // Learn done, Watch next incomplete!
});

// Test 14: All 15 modules (75/75 stages) completed state + real quiz-coverage boundary
test('Test 14: Completing all 15 modules reaches real 75/75 stages (100%) and returns all_completed', async () => {
  const harness = setupDashboardHarness();
  const uid = 'uid-all-75';

  for (const lvl of COURSE_LEVELS) {
    const lvlMap = getCurriculumMapping().levels[lvl.id];
    for (let m = 0; m < lvl.modules.length; m++) {
      const modMap = lvlMap.modules[m];
      assert.equal(
        modMap.hasDedicatedQuizQuestions,
        true,
        `${lvl.id} module ${m} should have dedicated quiz questions`
      );
      await completeAllStagesOfModule({ uid, levelId: lvl.id, moduleIndex: m, harness });
    }
  }

  const realSnap = await harness.dashboardService.loadDashboardSnapshot({ uid });
  assert.equal(realSnap.metrics.completedModulesCount, 15);
  assert.equal(realSnap.metrics.completedStagesCount, 75);
  assert.equal(realSnap.metrics.overallProgressPercent, 100);
  assert.equal(realSnap.metrics.isAllCompleted, true);
  assert.equal(realSnap.continueTarget.kind, 'all_completed');
  assert.equal(realSnap.platformSummary.completedLevelsCount, 3);
});

// Test 15: Guest and Signed-In progress isolation (and UID A vs UID B)
test('Test 15: Guest (__guest__) and Signed-In (uid:<uid>) progress stay completely isolated', async () => {
  const harness = setupDashboardHarness();

  // Guest completes Basic Module 0 + saves resume at Basic M1 Watch
  await completeAllStagesOfModule({ uid: null, levelId: 'basic', moduleIndex: 0, harness });
  await harness.coursePlayer.saveResume({
    uid: null,
    levelId: 'basic',
    moduleIndex: 1,
    lessonId: 'basic-m1-l0',
    stageId: 'watch',
  });

  // User A has only Learn done in Intermediate Module 0
  const uidA = 'uid-learner-alpha';
  await harness.coursePlayer.confirmLearnLesson({
    uid: uidA,
    levelId: 'intermediate',
    moduleIndex: 0,
    lessonId: 'intermediate-m0-l0',
  });

  // User B has 0 progress
  const uidB = 'uid-learner-beta';

  const guestSnap = await harness.dashboardService.loadDashboardSnapshot({ uid: null });
  const snapA = await harness.dashboardService.loadDashboardSnapshot({ uid: uidA });
  const snapB = await harness.dashboardService.loadDashboardSnapshot({ uid: uidB });

  assert.equal(guestSnap.actorScope.actorType, 'guest');
  assert.equal(guestSnap.actorScope.actorId, GUEST_ACTOR_ID);
  assert.equal(guestSnap.metrics.completedModulesCount, 1);
  assert.equal(guestSnap.metrics.completedStagesCount, 5);
  assert.equal(guestSnap.continueTarget.kind, 'resume');
  assert.equal(guestSnap.continueTarget.moduleIndex, 1);

  assert.equal(snapA.actorScope.actorType, 'authenticated');
  assert.equal(snapA.metrics.completedModulesCount, 0);
  assert.equal(snapA.metrics.completedStagesCount, 1);
  assert.equal(snapA.platformSummary.levels.basic.completedStagesCount, 0); // NO guest leakage!
  assert.equal(snapA.platformSummary.levels.intermediate.completedStagesCount, 1);

  assert.equal(snapB.metrics.completedModulesCount, 0);
  assert.equal(snapB.metrics.completedStagesCount, 0);
});

// Test 16: IndexedDB failure & corrupted record handling
test('Test 16: IndexedDB read failures reject explicitly instead of faking 0%, and corrupted rows are skipped safely', async () => {
  const harness = setupDashboardHarness();
  const uid = 'uid-error-test';
  const actorId = `uid:${uid}`;

  // Corrupt a row directly inside moduleProgress
  const modKey = buildModuleProgressKey(actorId, 'basic', 0);
  await harness.db.putModuleProgress({
    progressKey: modKey,
    actorId: 'uid:wrong-user-leak',
    actorType: 'authenticated',
    uid: 'wrong-user-leak',
    levelId: 'basic',
    moduleIndex: 0,
    moduleId: 'm0',
    curriculumVersion: '2026.1',
    learnLessonIds: ['basic-m0-l0'],
    learnConfirmed: true,
    watchConfirmed: true,
    practiceConfirmed: true,
    testConfirmed: true,
    applyConfirmed: true,
    applySummary: 'forged',
    applyChecklistDone: true,
    capstoneReviewConfirmed: false,
    createdAt: '2026-12-18T00:00:00.000Z',
    updatedAt: '2026-12-18T00:00:00.000Z',
    syncStatus: 'local_only',
  });

  // Note: mismatched actorId in a row fetched by wrong-user won't match index unless same actorId
  // Inject a truly corrupted same-actorId record (e.g. forged version/moduleIndex mismatch)
  await harness.db.putModuleProgress({
    progressKey: buildModuleProgressKey(actorId, 'basic', 1),
    actorId,
    actorType: 'authenticated',
    uid,
    levelId: 'basic',
    moduleIndex: 99, // invalid moduleIndex!
    moduleId: 'm99',
    curriculumVersion: '2026.1',
    learnLessonIds: ['basic-m1-l0'],
    learnConfirmed: true,
    watchConfirmed: true,
    practiceConfirmed: false,
    testConfirmed: false,
    applyConfirmed: false,
    applySummary: '',
    applyChecklistDone: false,
    capstoneReviewConfirmed: false,
    createdAt: '2026-12-18T00:00:00.000Z',
    updatedAt: '2026-12-18T00:00:00.000Z',
    syncStatus: 'local_only',
  });

  const snapWithCorrupted = await harness.dashboardService.loadDashboardSnapshot({ uid });
  assert.ok(snapWithCorrupted.corruptedCount >= 1);
  assert.equal(snapWithCorrupted.metrics.completedStagesCount, 0);

  // Now simulate IndexedDB read failure
  harness.env.failRead = true;
  await assert.rejects(() => harness.dashboardService.loadDashboardSnapshot({ uid }));
});

// Test 17: Offline & Pending Sync accuracy
test('Test 17: Offline status and pending sync metrics accurately reflect queue state without faking Cloud Sync', async () => {
  const harness = setupDashboardHarness({ isOnline: false });
  const uid = 'uid-offline-sync';

  // Enqueue a real practice attempt while offline
  const attemptId = buildAttemptId(uid, 'basic-m0-l0');
  await harness.db.putAttempt({
    attemptId,
    uid,
    levelId: 'basic',
    activityId: 'basic-m0-l0',
    activityType: 'scenario',
    payload: {},
    resultSummary: null,
    submitted: true,
    completed: true,
    createdAt: '2026-12-18T00:00:00.000Z',
    updatedAt: '2026-12-18T00:00:00.000Z',
    syncStatus: 'pending',
  });
  await harness.syncMgr.enqueuePracticeAttempt(uid, attemptId);

  const authSnap = await harness.dashboardService.loadDashboardSnapshot({ uid });
  assert.equal(authSnap.syncSnapshot.isOnline, false);
  assert.equal(authSnap.syncSnapshot.state, 'offline');
  assert.equal(authSnap.syncSnapshot.cloudSyncEnabled, false);
  assert.equal(authSnap.metrics.cloudSyncEnabled, false);
  assert.equal(authSnap.metrics.hasPendingSync, true);
  assert.equal(authSnap.metrics.pendingSyncCount, 1);

  // Guest offline has 0 pending cloud sync count
  const guestSnap = await harness.dashboardService.loadDashboardSnapshot({ uid: null });
  assert.equal(guestSnap.metrics.hasPendingSync, false);
  assert.equal(guestSnap.metrics.pendingSyncCount, 0);

  // computeDashboardMetrics direct verification for zero-queue signed-in learner
  const zeroQueueMetrics = computeDashboardMetrics(
    authSnap.platformSummary,
    authSnap.actorScope,
    {
      state: 'idle',
      isOnline: true,
      cloudSyncEnabled: false,
      pendingCount: 0,
      errorCount: 0,
      lastSuccessfulSyncAt: null,
      lastError: null,
    }
  );
  assert.equal(zeroQueueMetrics.hasPendingSync, false);
  assert.equal(zeroQueueMetrics.pendingSyncCount, 0);
  assert.equal(zeroQueueMetrics.cloudSyncEnabled, false);
});

// Test 18: Phase 02 Step 04 Dashboard privacy, notes feedback, inquiry scoping, and preservation invariants
test('Test 18: LearnerDashboard preserves UID privacy, notes saved feedback, inquiry error/owner scoping, and Firestore/sync boundaries', () => {
  const dashboardSource = fs.readFileSync(
    path.join(ROOT_DIR, 'src/components/LearnerDashboard.tsx'),
    'utf8'
  );
  const authSource = fs.readFileSync(
    path.join(ROOT_DIR, 'src/contexts/AuthContext.tsx'),
    'utf8'
  );

  // 1. Raw UID and internal __guest__ token must NOT be exposed in Dashboard UI
  assert.equal(dashboardSource.includes('UID: {profile?.uid'), false);
  assert.equal(dashboardSource.includes('(__guest__)'), false);

  // 2. Study notes saved confirmation must NOT be cleared by savedNotesForSelectedLevel effect
  assert.match(
    dashboardSource,
    /useEffect\(\(\)\s*=>\s*\{\s*setDraftNotes\(savedNotesForSelectedLevel\);\s*\},\s*\[notesLevel,\s*savedNotesForSelectedLevel\]\);/
  );
  assert.match(
    dashboardSource,
    /useEffect\(\(\)\s*=>\s*\{\s*setNotesSavedMsg\(null\);\s*setNotesErrorMsg\(null\);\s*\},\s*\[notesLevel\]\);/
  );

  // 3. Profile/Notes guard against saving when profile failed to load, and Inquiries differentiates profileError
  assert.equal(dashboardSource.includes('disabled={!profile || notesSaving || !hasUnsavedNoteChanges}'), true);
  assert.equal(dashboardSource.includes('disabled={prefSaving || !profile}'), true);
  assert.equal(dashboardSource.includes('inquiries.length === 0 && profileError'), true);

  // 4. AuthContext preserves owner-filtered Firestore queries and 500-char savedNotes limit
  assert.equal(authSource.includes("where('userId', '==', uid)"), true);
  assert.equal(authSource.includes('BLUEPRINT_LIMITS.SAVED_NOTES_MAX'), true);
  assert.equal(dashboardSource.includes('maxLength={BLUEPRINT_LIMITS.SAVED_NOTES_MAX}'), true);
  assert.equal(dashboardSource.includes('withoutParens'), true);
});

