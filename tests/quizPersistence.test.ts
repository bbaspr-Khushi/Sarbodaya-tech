import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildAttemptId,
  buildQueueId,
  GUEST_QUIZ_ACTOR_ID,
  IndexedDbAdapter,
  LOCAL_DB_NAME,
  LOCAL_DB_VERSION,
} from '../src/lib/localDb';
import { PROTOTYPE_QUIZ_QUESTIONS } from '../src/data/quizPrototypeData';
import { scoreQuizAttempt } from '../src/lib/quiz/quizEngine';
import { IndexedDbQuizAttemptAdapter } from '../src/lib/quiz/quizAttemptAdapter';
import { CLOUD_PRACTICE_SYNC_ENABLED } from '../src/lib/syncManager';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

interface StoredObjectStore {
  name: string;
  keyPath: string;
  indexes: Map<string, { keyPath: string | string[]; unique: boolean }>;
  rows: Map<string, Record<string, unknown>>;
}

/**
 * Deterministic in-memory IndexedDB simulator supporting versioning (`onupgradeneeded`),
 * object store preservation across v1 -> v2 upgrades, secondary indexes, transactions,
 * and simulated failure injection.
 */
class FakeIndexedDbEnvironment {
  version = 0;
  readonly stores = new Map<string, StoredObjectStore>();
  failOpen = false;
  failTransaction = false;

  seedV1Database(): void {
    this.version = 1;
    const practiceStore: StoredObjectStore = {
      name: 'practiceAttempts',
      keyPath: 'attemptId',
      indexes: new Map([
        ['by_uid', { keyPath: 'uid', unique: false }],
        ['by_createdAt', { keyPath: 'createdAt', unique: false }],
        ['by_syncStatus', { keyPath: 'syncStatus', unique: false }],
        ['by_uid_syncStatus', { keyPath: ['uid', 'syncStatus'], unique: false }],
        ['by_uid_level', { keyPath: ['uid', 'levelId'], unique: false }],
      ]),
      rows: new Map(),
    };
    const queueStore: StoredObjectStore = {
      name: 'syncQueue',
      keyPath: 'queueId',
      indexes: new Map([
        ['by_uid', { keyPath: 'uid', unique: false }],
        ['by_createdAt', { keyPath: 'createdAt', unique: false }],
        ['by_recordId', { keyPath: 'recordId', unique: false }],
      ]),
      rows: new Map(),
    };
    const metaStore: StoredObjectStore = {
      name: 'appMetadata',
      keyPath: 'key',
      indexes: new Map(),
      rows: new Map(),
    };

    this.stores.set('practiceAttempts', practiceStore);
    this.stores.set('syncQueue', queueStore);
    this.stores.set('appMetadata', metaStore);

    const samplePracticeId = buildAttemptId('uid_existing_v1', 'basic-m0-l0');
    practiceStore.rows.set(samplePracticeId, {
      attemptId: samplePracticeId,
      uid: 'uid_existing_v1',
      levelId: 'basic',
      activityId: 'basic-m0-l0',
      activityType: 'scenario',
      payload: { selectedOptionIds: ['voice_typing'] },
      resultSummary: null,
      submitted: true,
      completed: true,
      createdAt: '2026-12-15T10:00:00.000Z',
      updatedAt: '2026-12-15T10:00:00.000Z',
      syncStatus: 'pending',
    });

    const sampleQueueId = buildQueueId('uid_existing_v1', 'practice_attempt', samplePracticeId);
    queueStore.rows.set(sampleQueueId, {
      queueId: sampleQueueId,
      uid: 'uid_existing_v1',
      recordType: 'practice_attempt',
      recordId: samplePracticeId,
      operation: 'upsert',
      createdAt: '2026-12-15T10:00:00.000Z',
      retryCount: 0,
      lastError: null,
    });
  }

  createFactory(): IDBFactory {
    // Provide IDBKeyRange polyfill for Node environment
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
          error: null as DOMException | null,
          oncomplete: null as ((ev: Event) => void) | null,
          onerror: null as ((ev: Event) => void) | null,
          onabort: null as ((ev: Event) => void) | null,
          objectStore: (name: string) => {
            const store = env.stores.get(name)!;
            return {
              get: (key: unknown) =>
                makeRequest((req) => {
                  if (env.failTransaction) {
                    (req as unknown as { error: Error }).error = new Error('Simulated IDB get error');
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
                  if (env.failTransaction) {
                    (req as unknown as { error: Error }).error = new Error('Simulated IDB put error');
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
                        (req as unknown as { error: Error }).error = new Error(
                          'Simulated IDB index error'
                        );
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
          if (env.failTransaction) {
            (tx as unknown as { error: Error }).error = new Error('Simulated IDB transaction error');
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
          const requestedVersion = targetVersion ?? 1;
          if (requestedVersion > env.version) {
            env.version = requestedVersion;
            openReq.onupgradeneeded?.(new Event('upgradeneeded') as IDBVersionChangeEvent);
          }
          openReq.onsuccess?.(new Event('success'));
        });

        return openReq;
      },
    } as unknown as IDBFactory;
  }
}

test('Safe v1 -> v3 migration creates quizAttempts, moduleProgress, and learnerResume while preserving existing Practice Lab stores and data', async () => {
  const env = new FakeIndexedDbEnvironment();
  env.seedV1Database();

  const dbAdapter = new IndexedDbAdapter(env.createFactory());
  assert.equal(LOCAL_DB_VERSION, 3);

  // Reading Practice data triggers v1 -> v3 upgrade cleanly
  const practiceRecords = await dbAdapter.getAttemptsByUser('uid_existing_v1');
  assert.equal(practiceRecords.length, 1);
  assert.equal(practiceRecords[0].activityId, 'basic-m0-l0');

  const queueItems = await dbAdapter.getQueueByUser('uid_existing_v1');
  assert.equal(queueItems.length, 1);

  // Verify quizAttempts store + indexes exist
  const quizStore = env.stores.get('quizAttempts');
  assert.ok(quizStore, 'quizAttempts object store must be created');
  assert.equal(quizStore.keyPath, 'id');
  for (const idxName of [
    'by_uid',
    'by_scopeKey',
    'by_levelId',
    'by_moduleIndex',
    'by_completedAt',
    'by_submissionId',
  ]) {
    assert.ok(quizStore.indexes.has(idxName), `Missing expected index ${idxName}`);
  }
  assert.equal(quizStore.indexes.get('by_submissionId')?.unique, true);

  // Verify v3 stores exist as well
  assert.ok(env.stores.get('moduleProgress'), 'moduleProgress store must be created');
  assert.ok(env.stores.get('learnerResume'), 'learnerResume store must be created');
});

test('Quiz attempts persist across simulated app restart, preserve Answer Review, enforce 3-attempt cap, and block 4th attempt', async () => {
  const env = new FakeIndexedDbEnvironment();
  const uid = 'uid_persisted_learner';
  assert.ok(PROTOTYPE_QUIZ_QUESTIONS.basic.length >= 5);
  const questions = PROTOTYPE_QUIZ_QUESTIONS.basic.slice(0, 5);

  // Session 1 before browser refresh
  const dbSession1 = new IndexedDbAdapter(env.createFactory());
  const adapterSession1 = new IndexedDbQuizAttemptAdapter(dbSession1, 3);

  const answersPass = Object.fromEntries(questions.map((q) => [q.id, q.correctOptionIndex]));
  const answersPartial: Record<string, number> = {
    [questions[0].id]: questions[0].correctOptionIndex,
    [questions[1].id]: (questions[1].correctOptionIndex + 1) % questions[1].options.length,
    // questions[2..4] left unanswered
  };

  // Attempt 1 (partial with unanswered + incorrect + correct)
  const att1 = await adapterSession1.recordAttempt({
    submissionId: 'sub-reload-1',
    uid,
    levelId: 'basic',
    moduleIndex: 1,
    quizTitle: 'Module 2 Quiz',
    scoring: scoreQuizAttempt(questions, answersPartial),
    selectedAnswers: answersPartial,
    syncPreviewState: 'local_indexeddb',
  });
  assert.equal(att1.ok, true);

  // Duplicate submission blocked even inside real transaction
  const dup = await adapterSession1.recordAttempt({
    submissionId: 'sub-reload-1',
    uid,
    levelId: 'basic',
    moduleIndex: 1,
    quizTitle: 'Module 2 Quiz',
    scoring: scoreQuizAttempt(questions, answersPartial),
    selectedAnswers: answersPartial,
    syncPreviewState: 'local_indexeddb',
  });
  assert.equal(dup.ok, false);
  if (!dup.ok) assert.equal(dup.reason, 'duplicate_submission');

  // Attempt 2 (passing) + explicit learner confirmation
  const att2 = await adapterSession1.recordAttempt({
    submissionId: 'sub-reload-2',
    uid,
    levelId: 'basic',
    moduleIndex: 1,
    quizTitle: 'Module 2 Quiz',
    scoring: scoreQuizAttempt(questions, answersPass),
    selectedAnswers: answersPass,
    syncPreviewState: 'local_indexeddb',
  });
  assert.equal(att2.ok, true);
  if (att2.ok) {
    await adapterSession1.markCompletionConfirmed(uid, 'basic', 1, att2.record.id, false);
  }

  // Attempt 3
  const att3 = await adapterSession1.recordAttempt({
    submissionId: 'sub-reload-3',
    uid,
    levelId: 'basic',
    moduleIndex: 1,
    quizTitle: 'Module 2 Quiz',
    scoring: scoreQuizAttempt(questions, answersPass),
    selectedAnswers: answersPass,
    syncPreviewState: 'simulated_offline',
  });
  assert.equal(att3.ok, true);

  // Simulated browser reload / fresh adapter instance pointing to same IndexedDB
  const dbSession2 = new IndexedDbAdapter(env.createFactory());
  const adapterSession2 = new IndexedDbQuizAttemptAdapter(dbSession2, 3);

  const reloaded = await adapterSession2.loadScopeState(uid, 'basic', 1);
  assert.equal(reloaded.attempts.length, 3);
  assert.equal(reloaded.retryStatus.attemptsUsed, 3);
  assert.equal(reloaded.retryStatus.remainingAttempts, 0);
  assert.equal(reloaded.retryStatus.isExhausted, true);

  // Check newest-first order + preserved counts + Answer Review data
  const latest = reloaded.attempts[0];
  assert.equal(latest.attemptNumber, 3);
  assert.equal(latest.persistenceMode, 'indexeddb_local');
  assert.equal(latest.syncStatus, 'local_only');

  const firstAttempt = reloaded.attempts.find((a) => a.attemptNumber === 1)!;
  assert.equal(firstAttempt.correctCount, 1);
  assert.equal(firstAttempt.incorrectCount, 1);
  assert.equal(firstAttempt.unansweredCount, 3);
  assert.equal(firstAttempt.passed, false);
  assert.equal(firstAttempt.questionResults.length, 5);
  assert.equal(firstAttempt.questionResults[0].status, 'correct');
  assert.equal(firstAttempt.questionResults[1].status, 'incorrect');
  assert.equal(firstAttempt.questionResults[2].status, 'unanswered');
  assert.ok(firstAttempt.questionResults[0].question.explanationEn);

  const secondAttempt = reloaded.attempts.find((a) => a.attemptNumber === 2)!;
  assert.equal(secondAttempt.completionConfirmed, true);
  assert.equal(secondAttempt.completionPersistedToFirestore, false);

  // 4th attempt MUST remain blocked after reload
  const att4 = await adapterSession2.recordAttempt({
    submissionId: 'sub-reload-4',
    uid,
    levelId: 'basic',
    moduleIndex: 1,
    quizTitle: 'Module 2 Quiz',
    scoring: scoreQuizAttempt(questions, answersPass),
    selectedAnswers: answersPass,
    syncPreviewState: 'local_indexeddb',
  });
  assert.equal(att4.ok, false);
  if (!att4.ok) {
    assert.equal(att4.reason, 'max_attempts_reached');
    assert.equal(att4.retryStatus.attemptsUsed, 3);
  }
});

test('Authenticated UIDs and guest learners remain strictly isolated with zero auto-transfer', async () => {
  const env = new FakeIndexedDbEnvironment();
  const db = new IndexedDbAdapter(env.createFactory());
  const adapter = new IndexedDbQuizAttemptAdapter(db, 3);
  const questions = PROTOTYPE_QUIZ_QUESTIONS.intermediate;
  const scoring = scoreQuizAttempt(questions, {});

  // Guest submits Attempt 1
  const guestSave = await adapter.recordAttempt({
    submissionId: 'sub-guest-1',
    uid: null,
    levelId: 'intermediate',
    moduleIndex: 0,
    quizTitle: 'Intermediate Quiz',
    scoring,
    selectedAnswers: {},
    syncPreviewState: 'local_indexeddb',
  });
  assert.equal(guestSave.ok, true);
  if (guestSave.ok) {
    assert.equal(guestSave.record.actorType, 'guest');
    assert.equal(guestSave.record.uid, GUEST_QUIZ_ACTOR_ID);
  }

  // Learner A signs in -> sees 0 attempts (guest attempt does NOT transfer!)
  const userAStateBefore = await adapter.loadScopeState('uid_user_A', 'intermediate', 0);
  assert.equal(userAStateBefore.attempts.length, 0);
  assert.equal(userAStateBefore.actor.actorType, 'authenticated');

  // Learner A submits Attempt 1
  const userASave = await adapter.recordAttempt({
    submissionId: 'sub-userA-1',
    uid: 'uid_user_A',
    levelId: 'intermediate',
    moduleIndex: 0,
    quizTitle: 'Intermediate Quiz',
    scoring,
    selectedAnswers: {},
    syncPreviewState: 'local_indexeddb',
  });
  assert.equal(userASave.ok, true);
  if (userASave.ok) {
    assert.equal(userASave.record.attemptNumber, 1);
    assert.equal(userASave.record.actorType, 'authenticated');
    assert.equal(userASave.record.uid, 'uid_user_A');
  }

  // Learner B sees 0 attempts (completely isolated from Learner A and Guest)
  const userBState = await adapter.loadScopeState('uid_user_B', 'intermediate', 0);
  assert.equal(userBState.attempts.length, 0);

  // Guest still has only their 1 attempt
  const guestStateAfter = await adapter.loadScopeState(null, 'intermediate', 0);
  assert.equal(guestStateAfter.attempts.length, 1);
  assert.equal(guestStateAfter.attempts[0].submissionId, 'sub-guest-1');
});

test('IndexedDB errors and corrupted records are handled safely without crashing valid data', async () => {
  const env = new FakeIndexedDbEnvironment();
  const db = new IndexedDbAdapter(env.createFactory());
  const adapter = new IndexedDbQuizAttemptAdapter(db, 3);
  const questions = PROTOTYPE_QUIZ_QUESTIONS.advanced;

  // Save 1 valid attempt
  const saveRes = await adapter.recordAttempt({
    submissionId: 'sub-valid-adv-1',
    uid: 'uid_teacher_1',
    levelId: 'advanced',
    moduleIndex: 1,
    quizTitle: 'NotebookLM Quiz',
    scoring: scoreQuizAttempt(questions, {}),
    selectedAnswers: {},
    syncPreviewState: 'local_indexeddb',
  });
  assert.equal(saveRes.ok, true);

  // Inject a corrupted record into the same scopeKey inside quizAttempts store
  const scopeKey = adapter.getScopeKey('uid_teacher_1', 'advanced', 1);
  env.stores.get('quizAttempts')!.rows.set('corrupted-row-1', {
    id: 'corrupted-row-1',
    submissionId: 'corrupt-sub',
    scopeKey,
    actorType: 'authenticated',
    uid: 'uid_teacher_1',
    levelId: 'advanced',
    attemptNumber: 'NaN-corrupt',
    questionResults: 'not-an-array',
  });

  const loaded = await adapter.loadScopeState('uid_teacher_1', 'advanced', 1);
  assert.equal(loaded.attempts.length, 1);
  assert.equal(loaded.corruptedCount, 1);
  assert.equal(loaded.retryStatus.attemptsUsed, 1);

  // Unsupported IndexedDB environment reports cleanly
  const unsupportedAdapter = new IndexedDbQuizAttemptAdapter(new IndexedDbAdapter(null), 3);
  assert.equal(unsupportedAdapter.isSupported(), false);
  await assert.rejects(
    () => unsupportedAdapter.loadScopeState('uid_teacher_1', 'advanced', 1),
    /unavailable/i
  );

  // Simulated IndexedDB open/transaction failure propagates cleanly for error UI handling
  env.failTransaction = true;
  await assert.rejects(() => adapter.loadScopeState('uid_teacher_1', 'advanced', 1));
  env.failTransaction = false;

  const failOpenEnv = new FakeIndexedDbEnvironment();
  failOpenEnv.failOpen = true;
  const failOpenAdapter = new IndexedDbQuizAttemptAdapter(
    new IndexedDbAdapter(failOpenEnv.createFactory()),
    3
  );
  await assert.rejects(() => failOpenAdapter.loadScopeState('uid_teacher_1', 'advanced', 1));
});

test('Cloud Sync stays disabled and existing Firestore rule boundaries remain intact', () => {
  assert.equal(CLOUD_PRACTICE_SYNC_ENABLED, false);
  const prodRules = fs.readFileSync(path.join(ROOT_DIR, 'firestore.rules'), 'utf8');
  assert.match(prodRules, /match \/users\/\{userId\}/);
  assert.match(prodRules, /match \/enrollments\/\{levelId\}/);
  assert.match(prodRules, /match \/contactInquiries\/\{inquiryId\}/);
});
