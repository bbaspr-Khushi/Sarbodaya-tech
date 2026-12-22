import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { COURSE_LEVELS, CourseLevel } from '../src/data/platformContent';
import { PROTOTYPE_QUIZ_QUESTIONS } from '../src/data/quizPrototypeData';
import {
  buildAttemptId,
  GUEST_ACTOR_ID,
  IndexedDbAdapter,
  LOCAL_DB_VERSION,
} from '../src/lib/localDb';
import { IndexedDbQuizAttemptAdapter } from '../src/lib/quiz/quizAttemptAdapter';
import { scoreQuizAttempt } from '../src/lib/quiz/quizEngine';
import { LearningProgressRepository } from '../src/lib/progress/progressRepository';
import {
  buildCourseHash,
  buildQuizHash,
  createCoursePlayerService,
  getModuleApplyPrompt,
  getModuleWatchAvailability,
  getStageActionMessage,
  resolveInitialCourseLocation,
  resolveQuizReturnTarget,
  validateApplyFormInput,
} from '../src/lib/progress/coursePlayerController';
import { calculateLevelProgress, calculateStageStatus } from '../src/lib/progress/progressEngine';
import { getCurriculumModuleMap } from '../src/lib/progress/curriculumMap';
import { CLOUD_PRACTICE_SYNC_ENABLED } from '../src/lib/syncManager';
import { CLOUD_PROGRESS_SYNC_ENABLED } from '../src/lib/progress/progressSyncManager';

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
                  const all = Array.from(store.rows.values()).map((r) =>
                    structuredClone(r)
                  );
                  const target =
                    queryKey && typeof queryKey === 'object' && 'lower' in (queryKey as Record<string, unknown>)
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
                        range && typeof range === 'object' && 'lower' in (range as Record<string, unknown>)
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
                        key && typeof key === 'object' && 'lower' in (key as Record<string, unknown>)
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
            env.ensureStore('learnerResume', 'resumeKey', [
              ['by_actorId', 'actorId', false],
            ]);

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
                    st.indexes.set(idxName, {
                      keyPath,
                      unique: Boolean(opts?.unique),
                    });
                  },
                };
              },
            };
            openReq.onupgradeneeded?.({
              target: openReq,
              oldVersion,
              newVersion: targetVer,
            } as unknown as IDBVersionChangeEvent);
          }
          openReq.onsuccess?.(new Event('success'));
        });
        return openReq;
      },
    } as unknown as IDBFactory;
  }
}

function createHarness() {
  const env = new InMemoryIndexedDbEnv();
  const factory = env.createFactory();
  const db = new IndexedDbAdapter(factory);
  const quizAdapter = new IndexedDbQuizAttemptAdapter(db, 3);
  const repo = new LearningProgressRepository(db, quizAdapter);
  const service = createCoursePlayerService(repo);
  return { env, db, quizAdapter, repo, service };
}

function buildLessonsList(level: CourseLevel) {
  const items: Array<{ id: string; moduleIndex: number; globalIndex: number }> = [];
  level.modules.forEach((mod, moduleIndex) => {
    const topics = mod.topics && mod.topics.length > 0 ? mod.topics : [mod.title];
    topics.forEach((_, lessonIdx) => {
      items.push({
        id: `${level.id}-m${moduleIndex}-l${lessonIdx}`,
        moduleIndex,
        globalIndex: items.length,
      });
    });
  });
  return items;
}

test('Step 08-03 Scenario 1: Learn completion requires explicit confirmation and all lessons (1/1 vs 5/5)', async () => {
  const { service, repo } = createHarness();
  const uid = 'uid_step0803_learn';

  // Basic Module 0 has 1 lesson: not_started before confirmation
  let mod0 = await repo.loadModuleProgress(uid, 'basic', 0);
  assert.equal(mod0.summary.stages.learn.status, 'not_started');

  const okBasic = await service.confirmLearnLesson({
    uid,
    levelId: 'basic',
    moduleIndex: 0,
    lessonId: 'basic-m0-l0',
  });
  assert.equal(okBasic.ok, true);
  if (okBasic.ok) {
    assert.equal(okBasic.summary.stages.learn.status, 'completed');
    assert.equal(okBasic.summary.learnSubProgress.confirmedLessons, 1);
    assert.equal(okBasic.summary.learnSubProgress.totalLessons, 1);
  }

  // Advanced Module 0 has 5 lessons: 1..4 confirmed => in_progress, 5/5 => completed
  for (let i = 0; i < 4; i++) {
    const step = await service.confirmLearnLesson({
      uid,
      levelId: 'advanced',
      moduleIndex: 0,
      lessonId: `advanced-m0-l${i}`,
    });
    assert.equal(step.ok, true);
    if (step.ok) {
      assert.equal(step.summary.stages.learn.status, 'in_progress');
      assert.equal(step.summary.learnSubProgress.confirmedLessons, i + 1);
      assert.equal(step.summary.learnSubProgress.totalLessons, 5);
    }
  }

  const fifth = await service.confirmLearnLesson({
    uid,
    levelId: 'advanced',
    moduleIndex: 0,
    lessonId: 'advanced-m0-l4',
  });
  assert.equal(fifth.ok, true);
  if (fifth.ok) {
    assert.equal(fifth.summary.stages.learn.status, 'completed');
    assert.equal(fifth.summary.learnSubProgress.confirmedLessons, 5);
  }
});

test('Step 08-03 Scenario 2: Watch completion checks media availability, never auto-completes, and blocks remote video offline', async () => {
  const { service } = createHarness();
  const basicLevel = COURSE_LEVELS.find((l) => l.id === 'basic')!;

  // Current modules have no videoUrl => honest offline workshop demo observation mode
  const noMediaOnline = getModuleWatchAvailability(basicLevel.modules[0], true);
  const noMediaOffline = getModuleWatchAvailability(basicLevel.modules[0], false);
  assert.equal(noMediaOnline.mode, 'offline_workshop_demo');
  assert.equal(noMediaOffline.watchOfflineVideoBlocked, false);

  const watchOfflineDemoOutcome = await service.confirmWatchStage({
    uid: 'uid_watch_1',
    level: basicLevel,
    moduleIndex: 0,
    isOnline: false,
  });
  assert.equal(watchOfflineDemoOutcome.ok, true);
  if (watchOfflineDemoOutcome.ok) {
    assert.equal(watchOfflineDemoOutcome.summary.stages.watch.status, 'completed');
  }

  // Simulated module with remote https videoUrl: blocked offline, permitted online via explicit confirm
  const levelWithVideo: CourseLevel = {
    ...basicLevel,
    modules: basicLevel.modules.map((m, idx) =>
      idx === 1 ? { ...m, videoUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' } : m
    ),
  };

  const blockedOfflineAvail = getModuleWatchAvailability(levelWithVideo.modules[1], false);
  assert.equal(blockedOfflineAvail.watchOfflineVideoBlocked, true);
  assert.equal(blockedOfflineAvail.mode, 'media_offline_blocked');

  const blockedAttempt = await service.confirmWatchStage({
    uid: 'uid_watch_1',
    level: levelWithVideo,
    moduleIndex: 1,
    isOnline: false,
  });
  assert.equal(blockedAttempt.ok, false);
  if (!blockedAttempt.ok) {
    assert.equal(blockedAttempt.reason, 'offline_video_unavailable');
  }

  const onlineAttempt = await service.confirmWatchStage({
    uid: 'uid_watch_1',
    level: levelWithVideo,
    moduleIndex: 1,
    isOnline: true,
  });
  assert.equal(onlineAttempt.ok, true);
});

test('Step 08-03 Scenario 3: Practice requires ALL mapped activities (1/5 cannot complete Advanced module, 5/5 required)', async () => {
  const { db, service } = createHarness();
  const uid = 'uid_practice_adv';
  const nowIso = '2026-12-18T01:00:00.000Z';

  // Complete only 1 of 5 activities in Advanced Module 0
  await db.putAttempt({
    attemptId: buildAttemptId(uid, 'advanced-m0-l0'),
    uid,
    levelId: 'advanced',
    activityId: 'advanced-m0-l0',
    activityType: 'scenario',
    payload: { selectedOptionIds: ['opt-1'] },
    resultSummary: null,
    submitted: true,
    completed: true,
    createdAt: nowIso,
    updatedAt: nowIso,
    syncStatus: 'pending',
  });

  const premature = await service.confirmPracticeStage({
    uid,
    levelId: 'advanced',
    moduleIndex: 0,
  });
  assert.equal(premature.ok, false);
  if (!premature.ok) {
    assert.equal(premature.reason, 'incomplete_practice_activities');
    assert.equal(premature.completedCount, 1);
    assert.equal(premature.totalCount, 5);
  }

  // Complete remaining 4 activities in Advanced Module 0
  for (let i = 1; i < 5; i++) {
    await db.putAttempt({
      attemptId: buildAttemptId(uid, `advanced-m0-l${i}`),
      uid,
      levelId: 'advanced',
      activityId: `advanced-m0-l${i}`,
      activityType: 'prompt',
      payload: { selectedOptionIds: ['c1'] },
      resultSummary: null,
      submitted: true,
      completed: true,
      createdAt: nowIso,
      updatedAt: nowIso,
      syncStatus: 'pending',
    });
  }

  const completed = await service.confirmPracticeStage({
    uid,
    levelId: 'advanced',
    moduleIndex: 0,
  });
  assert.equal(completed.ok, true);
  if (completed.ok) {
    assert.equal(completed.summary.stages.practice.status, 'completed');
    assert.equal(completed.summary.practiceSubProgress.completedActivities, 5);
    assert.equal(completed.summary.practiceSubProgress.totalActivities, 5);
  }
});

test('Step 08-03 Scenario 4 & 5: Failed Quiz keeps Test in_progress; >=70% requires explicit completionConfirmed', async () => {
  const { quizAdapter, repo } = createHarness();
  const uid = 'uid_quiz_rules';
  const mod0Questions = PROTOTYPE_QUIZ_QUESTIONS.basic.filter((q) => q.moduleIndex === 0);
  assert.equal(mod0Questions.length, 15);

  // Attempt 1: Wrong answer (0% < 70%)
  const wrongIdx = mod0Questions[0].correctOptionIndex === 0 ? 1 : 0;
  const failAnswers = { [mod0Questions[0].id]: wrongIdx };
  const failScore = scoreQuizAttempt(mod0Questions, failAnswers);
  const failRes = await quizAdapter.recordAttempt({
    submissionId: 'sub-fail-1',
    uid,
    levelId: 'basic',
    moduleIndex: 0,
    quizTitle: 'Basic Module 1',
    scoring: failScore,
    selectedAnswers: failAnswers,
    syncPreviewState: 'local_indexeddb',
  });
  assert.equal(failRes.ok, true);

  let modProgress = await repo.loadModuleProgress(uid, 'basic', 0);
  assert.equal(modProgress.summary.stages.test.status, 'in_progress');
  assert.equal(modProgress.summary.testSubProgress.hasPassedAttempt, false);

  // Attempt 2: Correct answers (100% >= 70%), BEFORE explicit completion confirmation
  const passAnswers = Object.fromEntries(mod0Questions.map((item) => [item.id, item.correctOptionIndex]));
  const passScore = scoreQuizAttempt(mod0Questions, passAnswers);
  const passRes = await quizAdapter.recordAttempt({
    submissionId: 'sub-pass-2',
    uid,
    levelId: 'basic',
    moduleIndex: 0,
    quizTitle: 'Basic Module 1',
    scoring: passScore,
    selectedAnswers: passAnswers,
    syncPreviewState: 'local_indexeddb',
  });
  assert.equal(passRes.ok, true);

  modProgress = await repo.loadModuleProgress(uid, 'basic', 0);
  assert.equal(modProgress.summary.testSubProgress.hasPassedAttempt, true);
  assert.equal(modProgress.summary.testSubProgress.hasPassedAndConfirmed, false);
  assert.equal(modProgress.summary.stages.test.status, 'in_progress');

  // Explicit learner confirmation marks Test completed
  if (passRes.ok) {
    await quizAdapter.markCompletionConfirmed(uid, 'basic', 0, passRes.record.id, false);
  }
  modProgress = await repo.loadModuleProgress(uid, 'basic', 0);
  assert.equal(modProgress.summary.testSubProgress.hasPassedAndConfirmed, true);
  assert.equal(modProgress.summary.stages.test.status, 'completed');
});

test('Step 08-03 Scenario 6: All 8 Advanced modules have 75 dedicated questions and missing-module UI/engine guard stays intact', async () => {
  const { quizAdapter, repo } = createHarness();
  const uid = 'uid_adv_coverage';

  for (let modIdx = 0; modIdx < 8; modIdx += 1) {
    const modQs = PROTOTYPE_QUIZ_QUESTIONS.advanced.filter((q) => q.moduleIndex === modIdx);
    assert.equal(modQs.length, 75, `Advanced module ${modIdx} should have 75 questions`);

    const modProg = await repo.loadModuleProgress(uid, 'advanced', modIdx);
    assert.equal(modProg.summary.testSubProgress.hasDedicatedQuizQuestions, true);
    assert.equal(modProg.summary.stages.test.blockedReason, undefined);
    assert.equal(modProg.summary.stages.test.status, 'not_started');
  }

  // Defensive engine guard still blocks any module without dedicated quiz questions
  const mod4Map = getCurriculumModuleMap('advanced', 4)!;
  const blockedStage = calculateStageStatus(
    'test',
    { ...mod4Map, hasDedicatedQuizQuestions: false, quizQuestionIds: [] },
    { levelId: 'advanced', moduleIndex: 4 }
  );
  assert.equal(blockedStage.status, 'not_started');
  assert.equal(blockedStage.blockedReason, 'missing_module_questions');

  // Verify QuizPrototypeWorkspace filters by validInitialModuleIndex and keeps missing-module blocking guard in source
  const quizWorkspaceSource = fs.readFileSync(
    path.join(ROOT_DIR, 'src/components/quiz/QuizPrototypeWorkspace.tsx'),
    'utf8'
  );
  assert.equal(
    quizWorkspaceSource.includes('validation.validQuestions.filter((q) => q.moduleIndex === validInitialModuleIndex)'),
    true
  );
  assert.equal(
    quizWorkspaceSource.includes('!selectedModuleHasDedicatedQuestions'),
    true
  );
  assert.equal(
    quizWorkspaceSource.includes('Module Quiz Blocked'),
    true
  );
  void quizAdapter;
});

test('Step 08-03 Scenario 7, 8 & 9: Apply validation rejects <25 chars and whitespace-only; valid submission saves & edits locally', async () => {
  const { service, repo } = createHarness();
  const uid = 'uid_apply_test';

  // Scenario 7: <25 chars rejected with clear Nepali validation message
  const shortValidation = validateApplyFormInput({
    summary: 'छोटो उत्तर मात्र',
    checklistDone: true,
    isCapstoneModule: false,
    capstoneReviewConfirmed: false,
  });
  assert.equal(shortValidation.valid, false);
  assert.equal(shortValidation.errorCode, 'too_short');
  assert.ok(shortValidation.errorMessage && shortValidation.errorMessage.includes('25'));

  // Scenario 8: whitespace-only rejected
  const wsValidation = validateApplyFormInput({
    summary: '                                        \n\t   ',
    checklistDone: true,
    isCapstoneModule: false,
    capstoneReviewConfirmed: false,
  });
  assert.equal(wsValidation.valid, false);
  assert.equal(wsValidation.errorCode, 'empty');

  const blockedSubmit = await service.saveApplyStage({
    uid,
    levelId: 'basic',
    moduleIndex: 0,
    summary: '     \n   ',
    checklistDone: true,
    submit: true,
  });
  assert.equal(blockedSubmit.ok, false);

  // Scenario 9: valid submission >= 25 non-whitespace chars + checklist saves and allows edit
  const validText1 = 'मैले दैनिक कार्यालयीय पत्र नेपालीमा मस्यौदा तयार पार्न स्पष्ट Prompt प्रयोग गरी तथ्य जाँच गरेँ।';
  const submitOk = await service.saveApplyStage({
    uid,
    levelId: 'basic',
    moduleIndex: 0,
    summary: validText1,
    checklistDone: true,
    submit: true,
  });
  assert.equal(submitOk.ok, true);
  if (submitOk.ok) {
    assert.equal(submitOk.summary.stages.apply.status, 'completed');
  }

  // Edit after save preserves completion & updates summary cleanly
  const validText2 =
    'मैले दैनिक कक्षा तयारी र नेपाली सारांश लेखनमा Prompt र तथ्य जाँच अभ्यास सफलतापूर्वक लागू गरेँ।';
  const editOk = await service.saveApplyStage({
    uid,
    levelId: 'basic',
    moduleIndex: 0,
    summary: validText2,
    checklistDone: true,
    submit: true,
  });
  assert.equal(editOk.ok, true);
  const loaded = await repo.loadModuleProgress(uid, 'basic', 0);
  assert.equal(loaded.record?.applySummary, validText2);
  assert.equal(loaded.summary.stages.apply.status, 'completed');
});

test('Step 08-03 Scenario 10: Advanced Module 08 Capstone requires explicit human-review confirmation and is never auto-checked', async () => {
  const { service } = createHarness();
  const uid = 'uid_capstone_adv8';
  const advLevel = COURSE_LEVELS.find((l) => l.id === 'advanced')!;
  const capstonePrompt = getModuleApplyPrompt(advLevel, 7, advLevel.modules[7]);
  assert.ok(capstonePrompt.capstoneReviewLabel);

  const validSummary =
    'मैले कक्षा ८ विज्ञानको AI Teaching Assistant पाठ योजना र मूल्याङ्कन मस्यौदा तयार गरी शिक्षक समीक्षा गरेँ।';

  // Validation rejects missing capstoneReviewConfirmed
  const withoutCapstoneCheck = validateApplyFormInput({
    summary: validSummary,
    checklistDone: true,
    isCapstoneModule: true,
    capstoneReviewConfirmed: false,
  });
  assert.equal(withoutCapstoneCheck.valid, false);
  assert.equal(withoutCapstoneCheck.errorCode, 'capstone_review_required');

  const blockedCapstone = await service.saveApplyStage({
    uid,
    levelId: 'advanced',
    moduleIndex: 7,
    summary: validSummary,
    checklistDone: true,
    capstoneReviewConfirmed: false,
    submit: true,
  });
  assert.equal(blockedCapstone.ok, false);
  if (!blockedCapstone.ok) {
    assert.equal(blockedCapstone.reason, 'capstone_review_required');
  }

  // With explicit human-review confirmation => completes Apply
  const allowedCapstone = await service.saveApplyStage({
    uid,
    levelId: 'advanced',
    moduleIndex: 7,
    summary: validSummary,
    checklistDone: true,
    capstoneReviewConfirmed: true,
    submit: true,
  });
  assert.equal(allowedCapstone.ok, true);
  if (allowedCapstone.ok) {
    assert.equal(allowedCapstone.summary.stages.apply.status, 'completed');
    assert.equal(allowedCapstone.summary.applySubProgress.capstoneReviewConfirmed, true);
  }
});

test('Step 08-03 Scenario 11: Repeated completion actions are strictly idempotent across stages', async () => {
  const { service, db, quizAdapter, repo } = createHarness();
  const uid = 'uid_idempotent';
  const basicLevel = COURSE_LEVELS.find((l) => l.id === 'basic')!;
  const nowIso = '2026-12-18T01:10:00.000Z';

  await service.confirmLearnLesson({
    uid,
    levelId: 'basic',
    moduleIndex: 0,
    lessonId: 'basic-m0-l0',
  });
  const secondLearn = await service.confirmLearnLesson({
    uid,
    levelId: 'basic',
    moduleIndex: 0,
    lessonId: 'basic-m0-l0',
  });
  assert.equal(secondLearn.ok, true);
  if (secondLearn.ok) {
    assert.deepEqual(secondLearn.record.learnLessonIds, ['basic-m0-l0']);
  }

  await service.confirmWatchStage({
    uid,
    level: basicLevel,
    moduleIndex: 0,
    isOnline: true,
  });
  const secondWatch = await service.confirmWatchStage({
    uid,
    level: basicLevel,
    moduleIndex: 0,
    isOnline: true,
  });
  assert.equal(secondWatch.ok, true);

  await db.putAttempt({
    attemptId: buildAttemptId(uid, 'basic-m0-l0'),
    uid,
    levelId: 'basic',
    activityId: 'basic-m0-l0',
    activityType: 'scenario',
    payload: {},
    resultSummary: null,
    submitted: true,
    completed: true,
    createdAt: nowIso,
    updatedAt: nowIso,
    syncStatus: 'pending',
  });
  await service.confirmPracticeStage({ uid, levelId: 'basic', moduleIndex: 0 });
  const secondPractice = await service.confirmPracticeStage({
    uid,
    levelId: 'basic',
    moduleIndex: 0,
  });
  assert.equal(secondPractice.ok, true);

  const q = PROTOTYPE_QUIZ_QUESTIONS.basic.filter((x) => x.moduleIndex === 0);
  const allCorrect = Object.fromEntries(q.map((item) => [item.id, item.correctOptionIndex]));
  const scoring = scoreQuizAttempt(q, allCorrect);
  const quizRec = await quizAdapter.recordAttempt({
    submissionId: 'sub-idem-1',
    uid,
    levelId: 'basic',
    moduleIndex: 0,
    quizTitle: 'Basic M1',
    scoring,
    selectedAnswers: allCorrect,
    syncPreviewState: 'local_indexeddb',
  });
  if (quizRec.ok) {
    await quizAdapter.markCompletionConfirmed(uid, 'basic', 0, quizRec.record.id, false);
    await quizAdapter.markCompletionConfirmed(uid, 'basic', 0, quizRec.record.id, false);
  }

  await service.saveApplyStage({
    uid,
    levelId: 'basic',
    moduleIndex: 0,
    summary: 'यो व्यावहारिक अभ्यास मैले कक्षा शिक्षण र दैनिक लेखनमा सफलतापूर्वक प्रयोग गरेँ।',
    checklistDone: true,
    submit: true,
  });
  await service.saveApplyStage({
    uid,
    levelId: 'basic',
    moduleIndex: 0,
    summary: 'यो व्यावहारिक अभ्यास मैले कक्षा शिक्षण र दैनिक लेखनमा सफलतापूर्वक प्रयोग गरेँ।',
    checklistDone: true,
    submit: true,
  });

  const finalMod = await repo.loadModuleProgress(uid, 'basic', 0);
  assert.equal(finalMod.summary.completedStagesCount, 5);
  assert.equal(finalMod.summary.progressPercent, 100);
});

test('Step 08-03 Scenario 12: Guest and signed-in UID progress and resume remain strictly isolated', async () => {
  const { service, repo } = createHarness();
  const signedInUid = 'uid_signed_in_user';

  // Guest confirms Learn & Apply and saves resume
  await service.confirmLearnLesson({
    uid: null,
    levelId: 'basic',
    moduleIndex: 0,
    lessonId: 'basic-m0-l0',
  });
  await service.saveApplyStage({
    uid: null,
    levelId: 'basic',
    moduleIndex: 0,
    summary: 'अतिथि प्रयोगकर्ताले स्थानीय ब्राउजरमा लेखेको व्यावहारिक प्रयोग प्रतिबिम्ब।',
    checklistDone: true,
    submit: true,
  });
  await service.saveResume({
    uid: null,
    levelId: 'basic',
    moduleIndex: 0,
    lessonId: 'basic-m0-l0',
    stageId: 'apply',
  });

  // Signed-in user sees 0 guest progress (no auto-transfer)
  const signedInMod = await repo.loadModuleProgress(signedInUid, 'basic', 0);
  assert.equal(signedInMod.summary.completedStagesCount, 0);
  assert.equal(signedInMod.record, null);
  const signedInResume = await repo.loadLearnerResume(signedInUid, 'basic');
  assert.equal(signedInResume, null);

  // Guest retains its own isolated records
  const guestMod = await repo.loadModuleProgress(null, 'basic', 0);
  assert.equal(guestMod.record?.actorId, GUEST_ACTOR_ID);
  assert.equal(guestMod.summary.completedStagesCount, 2);
});

test('Step 08-03 Scenario 13: Offline local save succeeds while IndexedDB write/read failures surface errors without faking success', async () => {
  const { env, service } = createHarness();
  const basicLevel = COURSE_LEVELS.find((l) => l.id === 'basic')!;

  // Offline Apply save works cleanly in IndexedDB
  const offlineApply = await service.saveApplyStage({
    uid: null,
    levelId: 'basic',
    moduleIndex: 1,
    summary: 'अफलाइन अवस्थामै मैले सिकेका AI सुरक्षा नियमहरू मेरो विद्यालय कार्यमा लागू गरेँ।',
    checklistDone: true,
    submit: true,
  });
  assert.equal(offlineApply.ok, true);

  // Simulated IndexedDB write failure throws/surfaces cleanly rather than faking completion
  env.failWrite = true;
  await assert.rejects(() =>
    service.confirmLearnLesson({
      uid: 'uid_err_test',
      levelId: 'basic',
      moduleIndex: 0,
      lessonId: 'basic-m0-l0',
    })
  );
  env.failWrite = false;

  // Verify no false completion was recorded
  const snap = await service.loadLevelSnapshot({
    uid: 'uid_err_test',
    level: basicLevel,
    isOnline: false,
  });
  assert.equal(snap.levelSummary.modules[0].stages.learn.status, 'not_started');
});

test('Step 08-03 Scenario 14: Resume saves and restores last visited lesson and stage cleanly', async () => {
  const { service, repo } = createHarness();
  const uid = 'uid_resume_nav';
  const advLevel = COURSE_LEVELS.find((l) => l.id === 'advanced')!;
  const advLessons = buildLessonsList(advLevel);

  await service.saveResume({
    uid,
    levelId: 'advanced',
    moduleIndex: 2,
    lessonId: 'advanced-m2-l3',
    stageId: 'practice',
  });

  const savedResume = await repo.loadLearnerResume(uid, 'advanced');
  assert.ok(savedResume);
  assert.equal(savedResume.lastModuleIndex, 2);
  assert.equal(savedResume.lastLessonId, 'advanced-m2-l3');
  assert.equal(savedResume.lastStageId, 'practice');

  // Auto-resume when initialLessonId is absent
  const autoLoc = resolveInitialCourseLocation({
    savedResume,
    lessons: advLessons,
  });
  assert.equal(autoLoc.resumedFromSaved, true);
  assert.equal(autoLoc.moduleIndex, 2);
  assert.equal(autoLoc.stageId, 'practice');
  assert.equal(advLessons[autoLoc.lessonIndex]?.id, 'advanced-m2-l3');

  // Explicit deep link initialLessonId takes precedence over saved resume
  const explicitLoc = resolveInitialCourseLocation({
    initialLessonId: 'advanced-m1-l1',
    savedResume,
    lessons: advLessons,
  });
  assert.equal(explicitLoc.resumedFromSaved, false);
  assert.equal(explicitLoc.moduleIndex, 1);
  assert.equal(explicitLoc.stageId, 'learn');
});

test('Step 08-03 Scenario 15: Module completes only after all 5 stages; legacy completedSteps never counted; CoursePlayer has no manual toggle bypass', async () => {
  const { service, db, quizAdapter, repo } = createHarness();
  const uid = 'uid_full_mod';
  const basicLevel = COURSE_LEVELS.find((l) => l.id === 'basic')!;
  const nowIso = '2026-12-18T01:20:00.000Z';

  // Legacy completedSteps alone yields 0% module completion
  const legacyOnly = calculateLevelProgress({
    levelId: 'basic',
    legacyEnrollment: {
      status: 'completed',
      completedSteps: ['learn', 'watch', 'practice', 'test', 'apply'],
    },
  });
  assert.equal(legacyOnly.completedModulesCount, 0);
  assert.equal(legacyOnly.progressPercent, 0);

  // Complete 4 stages of Basic Module 0 => 80%, status === 'in_progress' (NOT completed)
  await service.confirmLearnLesson({
    uid,
    levelId: 'basic',
    moduleIndex: 0,
    lessonId: 'basic-m0-l0',
  });
  await service.confirmWatchStage({
    uid,
    level: basicLevel,
    moduleIndex: 0,
    isOnline: true,
  });
  await db.putAttempt({
    attemptId: buildAttemptId(uid, 'basic-m0-l0'),
    uid,
    levelId: 'basic',
    activityId: 'basic-m0-l0',
    activityType: 'scenario',
    payload: {},
    resultSummary: null,
    submitted: true,
    completed: true,
    createdAt: nowIso,
    updatedAt: nowIso,
    syncStatus: 'pending',
  });
  await service.confirmPracticeStage({ uid, levelId: 'basic', moduleIndex: 0 });
  const q = PROTOTYPE_QUIZ_QUESTIONS.basic.filter((x) => x.moduleIndex === 0);
  const allCorrect = Object.fromEntries(q.map((item) => [item.id, item.correctOptionIndex]));
  const scoring = scoreQuizAttempt(q, allCorrect);
  const quizRec = await quizAdapter.recordAttempt({
    submissionId: 'sub-all5-1',
    uid,
    levelId: 'basic',
    moduleIndex: 0,
    quizTitle: 'Basic M1',
    scoring,
    selectedAnswers: allCorrect,
    syncPreviewState: 'local_indexeddb',
  });
  if (quizRec.ok) {
    await quizAdapter.markCompletionConfirmed(uid, 'basic', 0, quizRec.record.id, false);
  }

  let mod0 = await repo.loadModuleProgress(uid, 'basic', 0);
  assert.equal(mod0.summary.completedStagesCount, 4);
  assert.equal(mod0.summary.progressPercent, 80);
  assert.equal(mod0.summary.status, 'in_progress');

  // Complete 5th stage (Apply) => 5/5 = 100%, status === 'completed'
  await service.saveApplyStage({
    uid,
    levelId: 'basic',
    moduleIndex: 0,
    summary: 'मैले आधारभूत AI साक्षरता अभ्यास प्रयोग गरी दैनिक काममा सुरक्षित Prompt लेखेँ।',
    checklistDone: true,
    submit: true,
  });

  mod0 = await repo.loadModuleProgress(uid, 'basic', 0);
  assert.equal(mod0.summary.completedStagesCount, 5);
  assert.equal(mod0.summary.progressPercent, 100);
  assert.equal(mod0.summary.status, 'completed');

  // Verify CoursePlayer.tsx removed unvalidated toggleMethodStep bypass & CLOUD_PRACTICE_SYNC_ENABLED stays false
  const coursePlayerSource = fs.readFileSync(
    path.join(ROOT_DIR, 'src/components/CoursePlayer.tsx'),
    'utf8'
  );
  assert.equal(coursePlayerSource.includes('toggleMethodStep'), false);
  assert.equal(CLOUD_PRACTICE_SYNC_ENABLED, false);
  const msg = getStageActionMessage(
    { ok: false, reason: 'incomplete_practice_activities', completedCount: 1, totalCount: 5 },
    'practice'
  );
  assert.equal(msg.ok, false);
  assert.ok(msg.message.includes('1/5'));
});

test('Step 05A Tests 1-3: Browser hash builders, internal lesson/stage sync wiring, and Back/Forward loop guards work cleanly', () => {
  assert.equal(buildCourseHash('basic'), '#course/basic');
  assert.equal(buildCourseHash('basic', 'basic-m1-l0'), '#course/basic/basic-m1-l0');
  assert.equal(
    buildCourseHash('advanced', 'advanced-m2-l3', 'practice'),
    '#course/advanced/advanced-m2-l3/practice'
  );
  assert.equal(
    buildCourseHash('basic', 'basic-m0-l0', 'invalid_stage' as never),
    '#course/basic/basic-m0-l0'
  );
  assert.equal(buildQuizHash('basic'), '#quiz/basic');
  assert.equal(buildQuizHash('basic', 2), '#quiz/basic/2');
  assert.equal(buildQuizHash('basic', 2, 'basic-m2-l0'), '#quiz/basic/2/basic-m2-l0');

  const appSource = fs.readFileSync(path.join(ROOT_DIR, 'src/App.tsx'), 'utf8');
  const coursePlayerSource = fs.readFileSync(
    path.join(ROOT_DIR, 'src/components/CoursePlayer.tsx'),
    'utf8'
  );

  // CoursePlayer internal lesson/stage navigation triggers push-mode hash synchronization
  assert.ok(
    coursePlayerSource.includes(
      "onSyncCourseLocationRef.current?.(level.id, target.id, nextStage, 'push')"
    )
  );
  assert.ok(
    coursePlayerSource.includes(
      "onSyncCourseLocationRef.current?.(level.id, currentLesson.id, stageId, 'push')"
    )
  );
  // App guards hashchange/popstate with lastSyncedHashRef equality checks to prevent Back/Forward loops
  assert.ok(appSource.includes('lastSyncedHashRef'));
  assert.ok(appSource.includes('if (currentHash === lastSyncedHashRef.current)'));
  assert.ok(appSource.includes("window.addEventListener('popstate', syncFromBrowserLocation)"));
  assert.ok(appSource.includes('if (window.location.hash === nextHash)'));
});

test('Step 05A Tests 4-5: Missing stageId preserves saved resume stage while explicit valid stageId takes priority', async () => {
  const { service, repo } = createHarness();
  const uid = 'uid_resume_stage_preserve';
  const advLevel = COURSE_LEVELS.find((l) => l.id === 'advanced')!;
  const advLessons = buildLessonsList(advLevel);

  await service.saveResume({
    uid,
    levelId: 'advanced',
    moduleIndex: 2,
    lessonId: 'advanced-m2-l3',
    stageId: 'practice',
  });
  const savedResume = await repo.loadLearnerResume(uid, 'advanced');
  assert.ok(savedResume);

  // Missing stageId on same lesson preserves saved resume stage ('practice')
  const sameLessonWithoutStage = resolveInitialCourseLocation({
    initialLessonId: 'advanced-m2-l3',
    savedResume,
    lessons: advLessons,
  });
  assert.equal(sameLessonWithoutStage.moduleIndex, 2);
  assert.equal(sameLessonWithoutStage.stageId, 'practice');
  assert.equal(sameLessonWithoutStage.resumedFromSaved, true);

  // Invalid stageId also falls back cleanly to saved resume stage for that lesson
  const invalidStageFallback = resolveInitialCourseLocation({
    initialLessonId: 'advanced-m2-l3',
    initialStageId: 'nonexistent' as never,
    savedResume,
    lessons: advLessons,
  });
  assert.equal(invalidStageFallback.stageId, 'practice');
  assert.equal(invalidStageFallback.resumedFromSaved, true);

  // Explicit valid stageId overrides saved resume stage
  const explicitStageOverride = resolveInitialCourseLocation({
    initialLessonId: 'advanced-m2-l3',
    initialStageId: 'watch',
    savedResume,
    lessons: advLessons,
  });
  assert.equal(explicitStageOverride.moduleIndex, 2);
  assert.equal(explicitStageOverride.stageId, 'watch');
  assert.equal(explicitStageOverride.resumedFromSaved, true);
});

test('Step 05A Tests 6-9: Practice completion updates IndexedDB v3 cleanly, syncs with CoursePlayer, isolates guest/auth actors, and prevents duplicates', async () => {
  const { env, db, service, repo } = createHarness();
  const basicLevel = COURSE_LEVELS.find((l) => l.id === 'basic')!;
  const advLevel = COURSE_LEVELS.find((l) => l.id === 'advanced')!;
  const nowIso = '2026-12-20T04:00:00.000Z';

  // Confirm Practice hook and workspace switched off toggleMethodStep and unlocked IndexedDB v3 for guests & users
  const practiceHookSource = fs.readFileSync(
    path.join(ROOT_DIR, 'src/hooks/usePracticeSession.ts'),
    'utf8'
  );
  const practiceWorkspaceSource = fs.readFileSync(
    path.join(ROOT_DIR, 'src/components/PracticeWorkspace.tsx'),
    'utf8'
  );
  assert.equal(practiceHookSource.includes('toggleMethodStep'), false);
  assert.ok(practiceHookSource.includes('coursePlayerService.confirmPracticeStage'));
  assert.ok(practiceWorkspaceSource.includes('currentActivity?.moduleIndex ?? 0'));
  assert.equal(CLOUD_PRACTICE_SYNC_ENABLED, false);
  assert.equal(CLOUD_PROGRESS_SYNC_ENABLED, false);

  // Guest completes Basic M1 practice and confirms via canonical IndexedDB v3 path
  await db.putGuestAttempt({
    attemptId: buildAttemptId(GUEST_ACTOR_ID, 'basic-m1-l0'),
    uid: GUEST_ACTOR_ID,
    levelId: 'basic',
    activityId: 'basic-m1-l0',
    activityType: 'scenario',
    payload: {},
    resultSummary: null,
    submitted: true,
    completed: true,
    createdAt: nowIso,
    updatedAt: nowIso,
    syncStatus: 'local_only',
  });
  const guestConfirm1 = await service.confirmPracticeStage({
    uid: null,
    levelId: 'basic',
    moduleIndex: 1,
  });
  assert.equal(guestConfirm1.ok, true);

  // Repeated confirmation is idempotent and writes only 1 moduleProgress record
  const guestConfirm2 = await service.confirmPracticeStage({
    uid: null,
    levelId: 'basic',
    moduleIndex: 1,
  });
  assert.equal(guestConfirm2.ok, true);
  const rows = Array.from(env.stores.get('moduleProgress')?.rows.values() ?? []);
  const guestM1Rows = rows.filter(
    (row) => row.actorId === GUEST_ACTOR_ID && row.levelId === 'basic' && row.moduleIndex === 1
  );
  assert.equal(guestM1Rows.length, 1);

  // CoursePlayer reads the updated Practice completion state written via PracticeWorkspace's service
  const guestSnapshot = await service.loadLevelSnapshot({
    uid: null,
    level: basicLevel,
    isOnline: true,
  });
  assert.equal(guestSnapshot.levelSummary.modules[1].stages.practice.status, 'completed');
  assert.equal(guestSnapshot.recordsByModule[1]?.practiceConfirmed, true);

  // Authenticated user remains strictly isolated from guest's confirmed Practice stage
  const authSnapshot = await service.loadLevelSnapshot({
    uid: 'uid_separate_learner',
    level: basicLevel,
    isOnline: true,
  });
  assert.equal(authSnapshot.levelSummary.modules[1].stages.practice.status, 'not_started');
  assert.equal(authSnapshot.recordsByModule[1], undefined);

  // Advanced module with 5 lessons requires all 5/5 activities before confirming
  const advMod0Map = getCurriculumModuleMap('advanced', 0)!;
  assert.equal(advMod0Map.practiceActivityIds.length, 5);
  await db.putAttempt({
    attemptId: buildAttemptId('uid_separate_learner', advMod0Map.practiceActivityIds[0]),
    uid: 'uid_separate_learner',
    levelId: 'advanced',
    activityId: advMod0Map.practiceActivityIds[0],
    activityType: 'scenario',
    payload: {},
    resultSummary: null,
    submitted: true,
    completed: true,
    createdAt: nowIso,
    updatedAt: nowIso,
    syncStatus: 'pending',
  });
  const partialConfirm = await service.confirmPracticeStage({
    uid: 'uid_separate_learner',
    levelId: 'advanced',
    moduleIndex: 0,
  });
  assert.equal(partialConfirm.ok, false);
  if (!partialConfirm.ok) {
    assert.equal(partialConfirm.reason, 'incomplete_practice_activities');
    assert.equal(partialConfirm.completedCount, 1);
    assert.equal(partialConfirm.totalCount, 5);
  }
  const advSnap = await repo.loadModuleProgress('uid_separate_learner', 'advanced', 0);
  assert.equal(advSnap.summary.stages.practice.status, 'in_progress');
  assert.equal(advLevel.id, 'advanced');
});

test('Step 05A Tests 10-11: Quiz Back to Lesson preserves originating lessonId and returns directly to test stage', async () => {
  const { service, repo } = createHarness();
  const uid = 'uid_quiz_return';

  await service.saveResume({
    uid,
    levelId: 'advanced',
    moduleIndex: 2,
    lessonId: 'advanced-m2-l4',
    stageId: 'test',
  });
  const savedResume = await repo.loadLearnerResume(uid, 'advanced');

  // Explicit lessonId preserved alongside 'test' stage
  const explicitTarget = resolveQuizReturnTarget({
    levelId: 'advanced',
    moduleIndex: 2,
    lessonId: 'advanced-m2-l3',
    savedResume,
  });
  assert.deepEqual(explicitTarget, {
    levelId: 'advanced',
    lessonId: 'advanced-m2-l3',
    stageId: 'test',
  });

  // Missing lessonId uses savedResume lesson within the same module
  const resumeTarget = resolveQuizReturnTarget({
    levelId: 'advanced',
    moduleIndex: 2,
    savedResume,
  });
  assert.deepEqual(resumeTarget, {
    levelId: 'advanced',
    lessonId: 'advanced-m2-l4',
    stageId: 'test',
  });

  // Mismatched or invalid lessonId falls back cleanly to a valid module lesson and 'test' stage
  const fallbackTarget = resolveQuizReturnTarget({
    levelId: 'basic',
    moduleIndex: 3,
    lessonId: 'invalid-lesson-id',
    savedResume: null,
  });
  assert.deepEqual(fallbackTarget, {
    levelId: 'basic',
    lessonId: 'basic-m3-l0',
    stageId: 'test',
  });

  // Verify CoursePlayer, App, and QuizPrototypeWorkspace wire lessonId + 'test' stage end-to-end
  const appSource = fs.readFileSync(path.join(ROOT_DIR, 'src/App.tsx'), 'utf8');
  const coursePlayerSource = fs.readFileSync(
    path.join(ROOT_DIR, 'src/components/CoursePlayer.tsx'),
    'utf8'
  );
  const quizWorkspaceSource = fs.readFileSync(
    path.join(ROOT_DIR, 'src/components/quiz/QuizPrototypeWorkspace.tsx'),
    'utf8'
  );
  assert.ok(
    coursePlayerSource.includes(
      'onOpenQuiz(level.id, currentLesson.moduleIndex, currentLesson.id)'
    )
  );
  assert.ok(appSource.includes('initialLessonId={quizLessonId}'));
  assert.ok(appSource.includes("navigateToCoursePlayer(lvl, lId, stg ?? 'test')"));
  assert.ok(
    quizWorkspaceSource.includes(
      'onBackToLesson(\n                  returnTarget.levelId,\n                  returnTarget.lessonId,\n                  returnTarget.stageId\n                )'
    )
  );
});

