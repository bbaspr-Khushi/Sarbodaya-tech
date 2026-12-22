# Step 07C-04: IndexedDB Quiz Attempt Persistence — Implementation Report

**Project:** Sarbodaya Tech – Ai Sikau (`AI सिकौँ, बुझौँ र प्रयोग गरौँ`)  
**Stage:** Step 07C-04 — Persistent Local Quiz Attempt Storage (`aisikau_offline_db` v2)  
**Status:** Implemented and verified locally with Cloud Sync disabled and Firestore/Auth untouched.

---

## 1. Files Inspected

Before modifying or adding code, the following existing project files were inspected:
- `/src/lib/quiz/quizEngine.ts`
- `/src/lib/quiz/quizAttemptAdapter.ts`
- `/src/lib/localDb.ts`
- `/src/lib/syncManager.ts`
- `/src/lib/practiceMigration.ts`
- `/src/lib/practiceStorage.ts`
- `/src/components/quiz/QuizPrototypeWorkspace.tsx`
- `/src/contexts/AuthContext.tsx`
- `/tests/hybridStorage.test.ts`
- `/tests/pwa.test.ts`
- `/tests/quizEngine.test.ts`
- `/package.json`
- `/firestore.rules` and `/firestore.rules.backup`

---

## 2. Files Created

1. **`/tests/quizPersistence.test.ts`** — Automated persistence, migration, actor isolation, transaction safety, corrupted-record recovery, and boundary verification suite (using `FakeIndexedDbEnvironment` to exercise `onupgradeneeded`, object store preservation, indexes, transactions, and failure injection).
2. **`/STEP_07C_04_IMPLEMENTATION_REPORT.md`** — This implementation report.

---

## 3. Files Modified

1. **`/src/lib/localDb.ts`**
   - Safely bumped `LOCAL_DB_VERSION` from `1` to `2` while keeping `LOCAL_DB_NAME = 'aisikau_offline_db'`.
   - Extracted `applyLocalDbMigrations(db)` to perform additive, non-destructive schema upgrades (`if (!db.objectStoreNames.contains(...))`).
   - Added `GUEST_QUIZ_ACTOR_ID = '__guest__'`, `QuizAttemptActorScope`, `PersistedQuizQuestionReview`, `PersistedQuizAttemptRecord`, `SaveQuizAttemptTxResult`, and `QuizAttemptDatabaseAdapter`.
   - Preserved `LocalDatabaseAdapter` unchanged for Practice Lab and `tests/hybridStorage.test.ts`.
   - Implemented `QuizAttemptDatabaseAdapter` on `IndexedDbAdapter` with `getQuizAttemptsByScopeRaw`, atomic `saveQuizAttemptTransaction`, and `updateQuizAttemptCompletionTransaction`.

2. **`/src/lib/quiz/quizAttemptAdapter.ts`**
   - Replaced session-only `InMemoryQuizAttemptAdapter` usage with `IndexedDbQuizAttemptAdapter` and exported singleton `persistentQuizAttemptAdapter`.
   - Implemented strict UID/guest scope helpers (`resolveQuizActorScope`, `buildQuizScopeKey`, `buildQuizAttemptId`).
   - Added `parsePersistedQuizAttemptRecord` to validate hydrated IndexedDB rows, enforce actor/scope invariants, and count/skip corrupted records safely without crashing valid attempts.
   - Serialized concurrent writes per `scopeKey` using async `writeLocks` paired with IndexedDB `readwrite` transactions.

3. **`/src/components/quiz/QuizPrototypeWorkspace.tsx`**
   - Switched from `sessionQuizAttemptAdapter` to `persistentQuizAttemptAdapter`.
   - Waits for `authReady` from `useAuth()` before hydrating IndexedDB so refreshing an authenticated learner never flashes or hydrates the guest scope.
   - Added `dbLoading` skeleton state, `dbError` error recovery card (with Retry button), and `corruptedCount` warning notice.
   - Hydrates `attempts`, `retryStatus`, and `selectedAttemptId` directly from IndexedDB on load, level/module change, and sign-in state change, and commits submissions and `completionConfirmed` updates atomically to IndexedDB.
   - Preserved existing `toggleMethodStep(level.id, 'test')` behavior without modifying Firestore rules or collections, and labeled all Quiz attempts honestly as local IndexedDB (`IndexedDB Local (Not Firestore Saved)` / `Not Cloud Synced`).

4. **`/tests/quizEngine.test.ts`**
   - Updated the adapter unit test from synchronous `InMemoryQuizAttemptAdapter` to async `IndexedDbQuizAttemptAdapter` backed by a `QuizAttemptDatabaseAdapter` test double (`TestQuizAttemptDb`), keeping full test coverage of the 3-attempt cap, duplicate submission prevention, completion confirmation, and Answer Review data.

---

## 4. IndexedDB Migration Details (`v1 -> v2`)

- **Database Name:** `aisikau_offline_db`
- **Version Upgrade:** `LOCAL_DB_VERSION` upgraded from `1` to `2`.
- **Non-Destructive Upgrade Strategy (`applyLocalDbMigrations`):**
  - Never deletes, clears, or recreates existing stores.
  - Preserves all v1 stores and records intact if already present:
    - `practiceAttempts` (`keyPath: 'attemptId'`, indexes: `by_uid`, `by_createdAt`, `by_syncStatus`, `by_uid_syncStatus`, `by_uid_level`)
    - `syncQueue` (`keyPath: 'queueId'`, indexes: `by_uid`, `by_createdAt`, `by_recordId`)
    - `appMetadata` (`keyPath: 'key'`)
  - Creates the **`quizAttempts`** object store only if `!db.objectStoreNames.contains('quizAttempts')`:
    - **Key path:** `'id'`
    - **Indexes:**
      - `by_uid` (`uid`, `{ unique: false }`)
      - `by_scopeKey` (`scopeKey`, `{ unique: false }`)
      - `by_levelId` (`levelId`, `{ unique: false }`)
      - `by_moduleIndex` (`moduleIndex`, `{ unique: false }`)
      - `by_completedAt` (`completedAtIso`, `{ unique: false }`)
      - `by_submissionId` (`submissionId`, `{ unique: true }`)
- **Transactional Safety:**
  - `saveQuizAttemptTransaction` executes inside a single `readwrite` transaction on `'quizAttempts'`, querying both `by_scopeKey` and `by_submissionId` before assigning `attemptNumber = validRecords.length + 1` and writing `store.put(record)`.
  - Duplicate `submissionId` tokens are rejected with `reason: 'duplicate_submission'`.
  - Reaching `maxAttempts` (`3`) rejects with `reason: 'max_attempts_reached'`, enforcing the 3-attempt limit across refreshes.
  - `updateQuizAttemptCompletionTransaction` atomically updates `completionConfirmed` and `completionPersistedToFirestore` only when `existing.scopeKey === scopeKey`.

---

## 5. New Data Structure (`PersistedQuizAttemptRecord`)

Stored in the `quizAttempts` IndexedDB object store (`/src/lib/localDb.ts`):

```ts
export interface PersistedQuizAttemptRecord {
  id: string; // `quiz__${scopeKey}__a${attemptNumber}__${submissionId}`
  submissionId: string; // Unique idempotency token
  scopeKey: string; // `uid:${uid}__${levelId}__${modulePart}` | `guest__${levelId}__${modulePart}`
  actorType: 'authenticated' | 'guest';
  uid: string; // Firebase UID or GUEST_QUIZ_ACTOR_ID ('__guest__')
  attemptNumber: number; // 1..3 per scope
  levelId: 'basic' | 'intermediate' | 'advanced';
  moduleIndex?: number;
  quizTitle: string;
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  percentage: number;
  passed: boolean;
  completedAtIso: string;
  completedAtLabel: string;
  selectedAnswers: Record<string, number>;
  questionResults: PersistedQuizQuestionReview[]; // Full Answer Review snapshot (options, selected/correct, status, Nepali & English explanations)
  completionConfirmed: boolean;
  completionPersistedToFirestore: boolean;
  persistenceMode: 'indexeddb_local';
  syncStatus: 'local_only';
  syncPreviewState: 'local_indexeddb' | 'simulated_offline' | 'simulated_pending_sync';
}
```

---

## 6. UID and Guest Isolation Approach

- **Scope Resolution (`resolveQuizActorScope` / `buildQuizScopeKey`):**
  - **Authenticated verified learner (`user && user.emailVerified` with valid `uid`):**
    - `actorType: 'authenticated'`, `uid: user.uid`
    - `scopeKey: uid:<uid>__<levelId>__m<moduleIndex>` (or `uid:<uid>__<levelId>__level`)
  - **Guest / unverified learner:**
    - `actorType: 'guest'`, `uid: '__guest__'` (`GUEST_QUIZ_ACTOR_ID`)
    - `scopeKey: guest__<levelId>__m<moduleIndex>` (or `guest__<levelId>__level`)
- **Strict Isolation & Auth Hydration Guard:**
  - `QuizPrototypeWorkspace` waits for `authReady` from `AuthContext` before opening or querying `quizAttempts` so an authenticated browser refresh never reads the guest scope prematurely.
  - `parsePersistedQuizAttemptRecord` verifies both `raw.scopeKey === expectedScopeKey` and `raw.actorType === expectedActor.actorType && raw.uid === expectedActor.uid`, preventing any cross-user or guest-to-UID leakage.
  - **Zero Auto-Transfer:** Guest quiz attempts remain strictly inside `guest__*` and are never automatically migrated or merged into an authenticated learner's `uid:*` scope upon sign-in.
- **Cloud Sync Boundary:**
  - `CLOUD_PRACTICE_SYNC_ENABLED` remains `false`, `syncQueue` is untouched, all Quiz attempt records store `syncStatus: 'local_only'`, and `firestore.rules` remains unmodified.

---

## 7. Test Results

Executed full production build, all automated unit/persistence/integration tests, Firestore rules verification, and dev server check:

- **Production Build (`npm run build`):** Passed (`dist/manifest.webmanifest`, `dist/sw.js`, `dist/index.html`, and bundled assets generated cleanly in Vite 8.4.4 / PWA v2.0.0).
- **Automated Test Suite (`npx tsx --test tests/quizPersistence.test.ts tests/quizEngine.test.ts tests/quizPrototype.test.ts tests/pwa.test.ts tests/practice.system.test.ts tests/hybridStorage.test.ts`):**
  - **24 / 24 tests passed (0 failed)** across:
    - `tests/quizPersistence.test.ts` (5 tests): safe `v1 -> v2` migration preserving `practiceAttempts` & `syncQueue`, persistence across simulated browser restart (attempts, scores, counts, timestamps, Answer Review, 3-attempt lock blocking attempt #4), strict UID vs. guest isolation with zero auto-transfer, corrupted-record & IndexedDB failure handling, and disabled Cloud Sync / untouched `firestore.rules`.
    - `tests/quizEngine.test.ts` (5 tests): scoring, 70% threshold, async `IndexedDbQuizAttemptAdapter` 3-attempt cap & duplicate-submission prevention, fixture coverage audits, and route/sync boundary integrity.
    - `tests/quizPrototype.test.ts` (3 tests), `tests/pwa.test.ts` (4 tests), `tests/practice.system.test.ts` (4 tests), `tests/hybridStorage.test.ts` (3 tests).
- **Firestore Rules Integrity:**
  - `diff -s firestore.rules firestore.rules.backup` -> `Files firestore.rules and firestore.rules.backup are identical`
  - `npx eslint firestore.rules proposed/firestore.rules` -> Passed with 0 errors.
- **Dev Server Check:** `curl -s -o /dev/null -w "HTTP %{http_code}\n" http://127.0.0.1:3000` -> `HTTP 200`.
- **Environment Limitation Note:** No headless browser binary or Java runtime (Firebase Emulator) is available in this sandbox, so interactive browser DOM clicks and emulator-backed Firestore rule execution tests (`tests/firestore.security.test.ts`) could not run directly here; all IndexedDB schema upgrade, transaction, isolation, and UI persistence logic was verified via Node `tsx --test` against the `FakeIndexedDbEnvironment` simulator plus Vite/TypeScript verification.
