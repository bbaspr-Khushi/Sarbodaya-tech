# STEP 08-05A — Read-Only Technical Inspection Report

**Platform:** Sarbodaya Tech – Ai Sikau (`AI सिकौँ, बुझौँ र प्रयोग गरौँ`)  
**Scope:** Strictly Read-Only Architectural, Schema, Security Rules, and Cloud Sync Compatibility Audit  
**Flag State Verified:** `CLOUD_PRACTICE_SYNC_ENABLED = false` (`src/lib/syncManager.ts:16`)  
**Inspection Constraints Honored:** Zero edits to application source code, tests, configuration, `firebase-blueprint.json`, `firestore.rules`, or `firestore.rules.backup`; zero Firestore writes, deployments, or sync executions performed.

---

## 1. Executive Summary

This audit inspected the actual Ai Sikau codebase to evaluate readiness and compatibility for **Step 08-05 Progress Cloud Sync** under the owner-approved scope (**Progress only** — `moduleProgress` and `learnerResume`; excluding `quizAttempts`, `practiceAttempts`, and personal `savedNotes`; preserving strict `__guest__` isolation; and keeping `firestore.rules` unmodified until separate owner approval).

### Key Conclusions

1. **Client-Side Only Architecture (No Backend Server):** Despite `express` (`4.21.2`) and `@google/genai` in `package.json:11-21` and a `/api/` denylist in `vite.config.ts:49`, there is **no `server.ts`, `server.js`, or `/api/*` backend route** in the repository. All Firebase Auth, Firestore reads/writes, and IndexedDB operations execute directly inside the browser SPA.
2. **Local-First IndexedDB v3 Is Cleanly Isolated by Actor:** `aisikau_offline_db` (`LOCAL_DB_VERSION = 3`) stores `practiceAttempts`, `syncQueue`, `appMetadata`, `quizAttempts`, `moduleProgress`, and `learnerResume` (`src/lib/localDb.ts:198-256`). Authenticated (`uid:<firebaseUid>`) and guest (`__guest__`) records are strictly partitioned in both keys and parsers (`src/lib/progress/progressEngine.ts:737-852`).
3. **Three Critical Compatibility Blockers Discovered Before Step 08-05 Implementation:**
   - **Blocker 1 — Firestore Document ID Collision (`/users/{uid}/moduleProgress/{moduleId}`):** In `src/lib/progress/curriculumMap.ts:104` and `src/lib/progress/progressEngine.ts:163`, `moduleId` is scoped per level as `'m0'..'m7'`. Levels `basic`, `intermediate`, and `advanced` all reuse `m0`–`m3`. Writing directly to `/users/{uid}/moduleProgress/m0` would overwrite modules across levels.
   - **Blocker 2 — Cross-Device Stage Evaluation Dependency Gap:** In `src/lib/progress/progressRepository.ts:137-212, 258-281` and `src/lib/progress/progressEngine.ts:347-423`, `calculateStageStatus` determines `practice: 'completed'` from local `practiceAttempts` + `practiceConfirmed`, and `test: 'completed'` **exclusively** from local `quizAttempts` (`quizSummary.hasPassedAndConfirmed`), leaving `PersistedModuleProgressRecord.testConfirmed` unused (`false` in `buildDefaultRecord` at `progressRepository.ts:233`). Because `quizAttempts` and `practiceAttempts` are excluded from Cloud Sync scope, syncing raw `moduleProgress` records as currently shaped will leave `practice` and `test` stages appearing `not_started` on a second device.
   - **Blocker 3 — Security Rules & Resume Cardinality Mismatch:** Neither `firestore.rules` nor staged `proposed/firestore.rules` contains rules for `/users/{uid}/moduleProgress/*` or `/users/{uid}/learnerResume/*`; both paths currently fail with `PERMISSION_DENIED` under the root catch-all (`firestore.rules:174-176`). Additionally, local `learnerResume` maintains 4 records per actor (`__global`, `__basic`, `__intermediate`, `__advanced`), whereas the proposed cloud target is a single document (`/users/{uid}/learnerResume/current`).
4. **Local Client Regressions/Edge Cases Requiring Attention:** `saveApplyProgress` (`src/lib/progress/progressRepository.ts:627`) can downgrade an already-completed `applyConfirmed` flag back to `false` if a draft edit fails validation; `LevelModal.tsx:83`, `QuizPrototypeWorkspace.tsx:415`, and `usePracticeSession.ts:179` still invoke legacy `AuthContext.toggleMethodStep` against `/users/{uid}/enrollments/{levelId}`.

---

## 2. Actual Architecture Discovered

| Layer | Actual Implementation Verified | Source Citations |
| :--- | :--- | :--- |
| **Frontend Runtime** | React 19 + TypeScript + Vite 6 SPA (`"dev": "vite --port=3000 --host=0.0.0.0"`) | `package.json:6-27`, `vite.config.ts:1-152` |
| **Backend / API Server** | **None.** No `server.ts`, `server.js`, or `/api/*` endpoints exist in workspace; `express` & `@google/genai` are unused dependencies in `package.json`. | `package.json:11-16`, `vite.config.ts:49` |
| **Authentication** | Firebase Auth with Google Sign-In (`signInWithPopup`) + strict `emailVerified` and `VALID_ID_PATTERN` enforcement | `src/lib/firebase.ts:1-26`, `src/contexts/AuthContext.tsx:161-177, 322-360` |
| **Cloud Persistence** | Cloud Firestore (`modern-pier-rc43l`, database ID `ai-studio-29bddaaa-0092-4f29-913d-7b401b2e6b49`). SDK calls exist **only** in `src/lib/firebase.ts` and `src/contexts/AuthContext.tsx`. | `firebase-applet-config.json:1-12`, `src/lib/firebase.ts:7-24`, `src/contexts/AuthContext.tsx:246-616` |
| **Offline PWA Strategy** | Workbox via `vite-plugin-pwa`; Google Auth, Firestore, and `/api/` are explicitly forced to `NetworkOnly` (`networkFirst`/offline caching disabled for Firebase traffic). Firestore offline `persistentLocalCache` is not used. | `vite.config.ts:36-74` |
| **Local Persistence** | Native browser IndexedDB (`aisikau_offline_db`, version `3`, 6 object stores) via `IndexedDbAdapter` | `src/lib/localDb.ts:9-10, 198-656` |
| **Progress & Resume Domain** | Pure evaluator (`progressEngine.ts`) + canonical curriculum map (`curriculumMap.ts`) + IDB repository (`progressRepository.ts`) + UI controllers (`coursePlayerController.ts`, `dashboardProgressController.ts`) | `src/lib/progress/*`, `src/hooks/useCoursePlayerProgress.ts` |
| **Sync Infrastructure** | Local queue (`syncQueue` store) + `PracticeSyncManager` currently disabled (`CLOUD_PRACTICE_SYNC_ENABLED = false`) and restricted to `practice_attempt` upserts only | `src/lib/syncManager.ts:1-266` |

---

## 3. IndexedDB Schema (Part A)

**Database:** `LOCAL_DB_NAME = 'aisikau_offline_db'`, `LOCAL_DB_VERSION = 3` (`src/lib/localDb.ts:9-10`)  
**Guest Actor Constant:** `GUEST_ACTOR_ID = GUEST_QUIZ_ACTOR_ID = '__guest__'` (`src/lib/localDb.ts:11-12`)  
**Migration Function:** `applyLocalDbMigrations(db: IDBDatabase)` (`src/lib/localDb.ts:198-256`) uses additive `if (!db.objectStoreNames.contains(...))` guards across v1 -> v2 -> v3 without deleting or mutating existing stores/records.

### 3.1 All 6 Object Stores

| Store Name | Introduced | Primary Key (`keyPath`) | Key Format / Pattern | Secondary Indexes |
| :--- | :--- | :--- | :--- | :--- |
| `practiceAttempts` | v1 | `attemptId` | `${uid}__${activityId}` (`__guest__` for guests) | `by_uid` (`uid`), `by_createdAt` (`createdAt`), `by_syncStatus` (`syncStatus`), `by_uid_syncStatus` (`['uid','syncStatus']`), `by_uid_level` (`['uid','levelId']`) |
| `syncQueue` | v1 | `queueId` | `${uid}__${recordType}__${recordId}` | `by_uid` (`uid`), `by_createdAt` (`createdAt`), `by_recordId` (`recordId`) |
| `appMetadata` | v1 | `key` | e.g., `migration_<uid>`, `sync_meta_<uid>` | *(None)* |
| `quizAttempts` | v2 | `id` | `quiz__${scopeKey}__a${attemptNumber}__${submissionId}` | `by_uid` (`uid`), `by_scopeKey` (`scopeKey`), `by_levelId` (`levelId`), `by_moduleIndex` (`moduleIndex`), `by_completedAt` (`completedAtIso`), `by_submissionId` (`submissionId`, `unique: true`) |
| `moduleProgress` | v3 | `progressKey` | `${actorId}__${levelId}__m${moduleIndex}` | `by_actorId` (`actorId`), `by_uid` (`uid`), `by_actor_level` (`['actorId','levelId']`), `by_syncStatus` (`syncStatus`), `by_updatedAt` (`updatedAt`) |
| `learnerResume` | v3 | `resumeKey` | `${actorId}__${levelId}` or `${actorId}__global` | `by_actorId` (`actorId`), `by_uid` (`uid`), `by_updatedAt` (`updatedAt`) |

Source: `src/lib/localDb.ts:198-256`.

### 3.2 Exact Persisted Record Schemas (`moduleProgress` & `learnerResume`)

`PersistedModuleProgressRecord` (`src/lib/progress/progressEngine.ts:156-177`):
- `progressKey: string` — `${actorId}__${levelId}__m${moduleIndex}` (where `actorId` is `uid:${firebaseUid}` or `'__guest__'`)
- `actorId: string`
- `actorType: 'authenticated' | 'guest'`
- `uid: string` — Firebase UID or `'__guest__'`
- `levelId: 'basic' | 'intermediate' | 'advanced'`
- `moduleIndex: number` (`0..3`, `0..4`, or `0..7`)
- `moduleId: string` — `'m0'..'m7'`
- `curriculumVersion: string` — `'2026.1'` (`src/lib/progress/curriculumMap.ts:11`)
- `learnLessonIds: string[]`
- `learnConfirmed: boolean`
- `watchConfirmed: boolean`
- `practiceConfirmed: boolean`
- `testConfirmed: boolean` *(currently always written as `false` in `buildDefaultRecord`; never updated on quiz confirmation)*
- `applyConfirmed: boolean`
- `applySummary: string` (max `500` chars)
- `applyChecklistDone: boolean`
- `capstoneReviewConfirmed: boolean`
- `createdAt: string` (ISO-8601)
- `updatedAt: string` (ISO-8601)
- `syncStatus: 'local_only' | 'pending' | 'synced' | 'error'` *(hardcoded `'local_only'` in all repository writes)*

`PersistedLearnerResumeRecord` (`src/lib/progress/progressEngine.ts:179-189`):
- `resumeKey: string` — `${actorId}__${levelId}` or `${actorId}__global`
- `actorId: string`
- `actorType: 'authenticated' | 'guest'`
- `uid: string`
- `levelId: LevelId`
- `lastModuleIndex: number`
- `lastLessonId: string`
- `lastStageId: MethodStepId` (`'learn' | 'watch' | 'practice' | 'test' | 'apply'`)
- `updatedAt: string` (ISO-8601)
- *(Note: `PersistedLearnerResumeRecord` has NO `syncStatus` field and NO `createdAt` field.)*

### 3.3 Actor Separation, Repository Methods, and Legacy Migration

- **Scope Resolution:** `resolveProgressActorScope(uid)` (`src/lib/progress/progressRepository.ts:41-54`) uses `isValidLearnerUid(uid)` (`src/lib/localDb.ts:158-166`). Verified Firebase UIDs map to `actorType: 'authenticated'`, `actorId: 'uid:' + uid`, `uid`. Null, empty, malformed, or `'__guest__'` values map strictly to `actorType: 'guest'`, `actorId: '__guest__'`, `uid: '__guest__'`.
- **Write & Read Enforcement:**
  - `IndexedDbAdapter.putModuleProgress` (`src/lib/localDb.ts:606-620`) and `putLearnerResume` (`638-652`) enforce `syncStatus = 'local_only'` for guest records and reject non-matching actor keys.
  - `parsePersistedModuleProgressRecord` (`src/lib/progress/progressEngine.ts:737-809`) and `parsePersistedLearnerResumeRecord` (`815-852`) verify `actorId`, `actorType`, `uid`, deterministic `progressKey`/`resumeKey`, and canonical curriculum bounds (`getCurriculumModuleMap`). Corrupted or cross-actor rows return `null` and increment `corruptedCount`.
- **Database Interface (`LearningProgressDatabaseAdapter`, `src/lib/localDb.ts:149-156`):** Exposes `getAttemptsByUser`, `getGuestAttempt`, `getGuestAttempts`, `putGuestAttempt`, `getModuleProgressRaw`, `getModuleProgressByActorLevelRaw`, `putModuleProgress`, `getLearnerResumeRaw`, `putLearnerResume`. Note that there is **no** index query method yet on `moduleProgress` by `syncStatus` or `actorId` across all levels (e.g., `by_syncStatus` / `by_actorId` indexes exist in IDB v3 at `localDb.ts:241-244`, but no `IndexedDbAdapter` methods expose them yet).
- **Legacy Migration (`src/lib/practiceMigration.ts:45-212`):** `migrateLegacyPracticeStorage(uid)` migrates legacy `localStorage` practice keys (`aisikau_practice_submissions_v1`) once per authenticated UID using `appMetadata` sentinel `migration_<uid>`. Guest records in `__guest__` are **never** auto-migrated to signed-in UIDs in either `practiceMigration.ts`, `quizAttemptAdapter.ts`, or `progressRepository.ts`.

---

## 4. Progress Engine Findings (Part B)

### 4.1 Canonical Curriculum Mapping (`src/lib/progress/curriculumMap.ts`)

`CURRICULUM_PLATFORM_MAP` (`line 183`) deterministically validates at startup (`buildCurriculumMapping`, `122-181`):
- **Basic:** 4 modules (`m0`–`m3`), 4 lessons, 4 practice activities, 20 module-stage units.
- **Intermediate:** 5 modules (`m0`–`m4`), 5 lessons, 5 practice activities, 25 module-stage units.
- **Advanced:** 8 modules (`m0`–`m7`), 40 lessons, 40 practice activities, 40 module-stage units (Module 08 / `m7` flagged `isCapstoneModule: true`).
- **Platform Totals:** 3 levels, **17 modules**, **49 lessons/practice activities**, **85 module-stage units**.
- **Modules Without Dedicated Quiz Questions (`curriculumMap.ts:148-150`, `curriculumMap.ts:98-99`):** Advanced modules `m4` (Module 05), `m5` (Module 06), and `m7` (Module 08) have `hasDedicatedQuizQuestions = false` (`quizAvailability: 'pending_approved_questions'`). In `calculateStageStatus('test', ...)` (`progressEngine.ts:388-396`), these return `status: 'not_started'`, `blockedReason: 'missing_module_questions'`, blocking 100% completion of Advanced until approved questions exist or product rule changes.

### 4.2 Stage Calculation & Validation Rules (`src/lib/progress/progressEngine.ts:312-466`)

1. **`learn`:** Completed when `dedupeKnownIds(learnConfirmedLessonIds, moduleMap.lessonIds).length >= moduleMap.lessonIds.length` (`1/1` for Basic/Intermediate, `5/5` for Advanced). Partial confirmation yields `in_progress`.
2. **`watch`:** Completed when `watchConfirmed === true && !watchOfflineVideoBlocked`. Offline external video blocks completion (`blockedReason: 'offline_video_unavailable'`).
3. **`practice`:** Completed when `completedPracticeActivityIds` (derived live from `practiceAttempts` store in `progressRepository.ts:146-165`) covers **100%** of `moduleMap.practiceActivityIds` **AND** `practiceConfirmed === true`.
4. **`test`:** Completed when `moduleMap.hasDedicatedQuizQuestions` AND `quizSummary.hasPassedAndConfirmed === true` (`summarizeModuleQuizAttempts` at `progressEngine.ts:220-279`: `passed === true && percentage >= 70 && completionConfirmed === true`, capped at `MAX_QUIZ_ATTEMPTS = 3`). Notice: `calculateStageStatus('test', ...)` **completely ignores** `PersistedModuleProgressRecord.testConfirmed`.
5. **`apply`:** Completed when `getNonWhitespaceLength(applySummary) >= 25` (max `500` chars) AND `applyChecklistDone === true` AND (`isCapstoneModule ? capstoneReviewConfirmed === true : true`) AND `applyConfirmed === true`.
6. **Module & Level Rollups (`progressEngine.ts:472-720`):** A module is `completed` only when `completedStagesCount === 5` (`100%`). A level is `completed` only when `completedModulesCount === totalModules`. Legacy Firestore enrollment status (`legacyEnrollment.status` / `completedSteps`) is kept strictly advisory (`legacyLevelStatus`) and never inflates module/stage counts (`progressEngine.ts:624-662`).

### 4.3 Edge Cases, Downgrade Risks, and Legacy Overlap

- **Apply Completion Downgrade Bug (`src/lib/progress/progressRepository.ts:627`):**
  In `saveApplyProgress`:
  ```ts
  applyConfirmed: Boolean(input.submit && meetsAllRequirements) || (base.applyConfirmed && meetsAllRequirements)
  ```
  If a learner already completed the Apply stage (`base.applyConfirmed === true`) and later saves a shorter draft or temporarily unchecks `checklistDone`, `meetsAllRequirements` becomes `false` and **silently flips `applyConfirmed` back to `false`**, downgrading module completion! Furthermore, `applySummary`, `applyChecklistDone`, and `capstoneReviewConfirmed` overwrite `base.*` directly on any save (`lines 622-626`).
- **Single-Tab Lock Only (`progressRepository.ts:127-135`):** `this.withLock(progressKey, ...)` serializes writes inside one JS runtime only. Two open browser tabs or two devices have no optimistic concurrency token, version vector, or atomic read-modify-write guard across tabs.
- **No `syncQueue` Enqueue in `LearningProgressRepository`:** Every mutation (`confirmLearnLesson:458`, `confirmWatchStage:503`, `confirmPracticeStage:565`, `saveApplyProgress:629`) hardcodes `syncStatus: 'local_only'` and does not interact with `syncManager`.
- **Legacy Firestore `toggleMethodStep` Still Active in 3 Callers:** `CoursePlayer.tsx` and `LearnerDashboard.tsx` no longer call `toggleMethodStep`, **but** `LevelModal.tsx:83`, `QuizPrototypeWorkspace.tsx:415`, and `usePracticeSession.ts:179` still invoke `AuthContext.toggleMethodStep`, writing directly to `/users/{uid}/enrollments/{levelId}.completedSteps`.

---

## 5. Learner Resume Findings (Part C)

- **Storage Structure (`src/lib/progress/progressRepository.ts:64-70, 653-712`):** Each actor maintains up to 4 records in `learnerResume`: one per level (`${actorId}__basic`, `${actorId}__intermediate`, `${actorId}__advanced`) and one global pointer (`${actorId}__global`). Each write uses `this.withLock(globalKey, ...)` and executes two sequential `IndexedDB` transactions (`putLearnerResume(levelRecord)` then `putLearnerResume(globalRecord)`).
- **Write Triggers in UI (`src/components/CoursePlayer.tsx`):**
  1. Initial mount when explicit `initialLessonId` is provided (`lines 331-335`, inside `appliedResumeKeyRef` guarded effect).
  2. Lesson selection via `selectLesson` (`lines 431-435`).
  3. Stage tab selection via `handleStageClick` (`lines 446-450`).
  *(Opening Practice Lab or Quiz Prototype via external hash routes or closing the browser does NOT write `learnerResume` unless preceded by a stage/lesson click.)*
- **Read / Resolution Triggers:**
  - `CoursePlayer.tsx:310-371` + `coursePlayerController.ts:231-276` (`resolveInitialCourseLocation`): Restores saved `(lastModuleIndex, lastLessonId, lastStageId)` when opening a level without an explicit `initialLessonId`; preserves explicit `initialStageId` when navigated from Dashboard (verified Step 08-04 fix).
  - `dashboardProgressController.ts:325-595`: Resolves `globalResume` -> per-level resume sorted by `updatedAt.localeCompare` -> deterministic first incomplete module/stage fallback.
- **Identified Concurrency & Reliability Risks:**
  1. **Fire-and-Forget Writes (`CoursePlayer.tsx:331, 431, 446`):** All calls are `void persistResume(...)`. Rapid clicks or immediate navigation/tab switch to `#quiz/...` or `#practice/...` can race with React state or drop writes on sudden tab close.
  2. **Non-Atomic Dual Write (`progressRepository.ts:691-692`):** `levelRecord` and `globalRecord` are written in two separate IDB transactions; crash between lines 691 and 692 can leave global and level resume out of sync.
  3. **Wall-Clock LWW Without Skew Protection:** `nowIso = new Date().toISOString()` (`line 672`) relies purely on client device clock; multi-device clock skew can make an older session appear newer than a recent session.

---

## 6. Sync Queue Findings (Part D)

Inspection of `src/lib/syncManager.ts` (`lines 1-266`) and `src/hooks/usePracticeSession.ts` (`lines 97-105`):

- **Feature Flag:** `export const CLOUD_PRACTICE_SYNC_ENABLED = false` (`src/lib/syncManager.ts:16`).
- **Queue Store (`syncQueue`, `src/lib/localDb.ts:31-43`):**
  - `SyncRecordType = 'practice_attempt'` (strict union of 1 value).
  - `queueId = ${uid}__${recordType}__${recordId}` (deterministic deduplication).
  - Fields: `queueId`, `uid`, `recordType`, `recordId`, `operation: 'upsert'`, `createdAt`, `retryCount`, `lastError`.
- **Reusable Infrastructure in `PracticeSyncManager` (`src/lib/syncManager.ts:44-263`):**
  - Per-UID in-flight single-flight guard (`inFlightByUid`, `lines 47, 152-167`).
  - Strict `isValidLearnerUid` check blocking guest (`__guest__`) enqueue/sync (`lines 66, 97, 148`).
  - Offline (`!this.isOnline()`) and feature-flag (`!this.cloudSyncEnabled`) short-circuits returning clean `SyncStatusSnapshot` (`lines 171-189`).
  - `appMetadata` sync timestamp tracking (`sync_meta_<uid>`, `lines 112-125`).
- **Missing / Incompatible Capabilities for Progress Cloud Sync:**
  1. **Single Record Type:** `executeSyncRun` (`line 198`) skips anything where `item.recordType !== 'practice_attempt'`, and `SyncTransport` (`lines 25-27`) only defines `syncPracticeAttempt`.
  2. **Push-Only Model (No Pull / Merge):** `PracticeSyncManager` has no Firestore read/pull step, no bootstrap download on sign-in on a new device, and no conflict resolver.
  3. **No Backoff or Retry Cap:** `retryCount` is incremented on error (`lines 234-243`), but items are retried immediately on every trigger without exponential backoff, max-retry cap, or distinction between transient network errors vs permanent `PERMISSION_DENIED`/validation errors.
  4. **Premature Auto-Online Listener:** `usePracticeSession.ts:97-105` registers a `window.addEventListener('online', ...)` calling `syncManager.synchronizePending(uid)` for practice sessions (harmless now only because `CLOUD_PRACTICE_SYNC_ENABLED === false`). Adding Progress sync must NOT trigger unapproved `practice_attempt` sync unless gated by separate flags.

---

## 7. Firebase and Firestore Findings (Part E)

- **Configuration (`firebase-applet-config.json:1-12` & `src/lib/firebase.ts:1-26`):**
  - Project ID: `modern-pier-rc43l`
  - Named Firestore Database ID: `ai-studio-29bddaaa-0092-4f29-913d-7b401b2e6b49`
  - `db = getFirestore(app, firebaseConfig.firestoreDatabaseId)` (`src/lib/firebase.ts:8`).
  - `testFirestoreConnection()` (`lines 10-25`) performs one `getDocFromServer(doc(db, 'test', 'connection'))` at startup solely to detect client offline state.
- **All Production Firestore Reads/Writes (`src/contexts/AuthContext.tsx` ONLY):**

| Firestore Collection / Document | Operations Used | Call Sites | Stored Fields & Limits |
| :--- | :--- | :--- | :--- |
| `/users/{uid}` | `getDoc`, `setDoc`, `updateDoc` | `AuthContext.tsx:246-267, 376-402` | `uid`, `displayName`, `email`, `photoURL`, `learnerGroup`, `activeLevel`, `createdAt`, `updatedAt` |
| `/users/{uid}/enrollments/{levelId}` | `getDocs` (`where('userId','==',uid), limit(10)`), `setDoc`, `updateDoc` | `AuthContext.tsx:271-291, 412-574` | `userId`, `levelId`, `status`, `completedSteps`, `savedNotes` (max `5000`), `enrolledAt`, `updatedAt` |
| `/contactInquiries/{inquiryId}` | `getDocs` (`where('userId','==',uid), limit(15)`), `addDoc` | `AuthContext.tsx:293-315, 576-625` | `userId`, `senderName`, `senderEmail`, `audienceRole`, `interestedLevel`, `trainingMode`, `message`, `createdAt` (`CtaAndContactSection.tsx:61` calls `submitInquiry`) |

- **Schema Blueprint (`firebase-blueprint.json:1-156`):** Documents `UserProfile`, `LevelEnrollment`, and `ContactInquiry` only. Does not include `moduleProgress` or `learnerResume`.
- **Error Handling (`src/lib/firestoreError.ts:1-54`):** Formats contextual JSON error payloads (`AuthContext` authInfo + path + operation) for debugging without leaking raw stack traces to Nepali UI alerts.
- **Missing Cleanup on Sign-Out (`AuthContext.tsx:364-374`):** `signOutUser` signs out of Firebase Auth and clears React state (`profile`, `enrollments`, `inquiries`) but does **not** clear local IndexedDB stores (by design for offline continuity per UID, since records are UID-scoped).

---

## 8. Security Rules Comparison (Part F)

Verification performed via `diff -u firestore.rules firestore.rules.backup` (exit code `0`: **byte-for-byte identical**, `177` lines) and `diff -u firestore.rules proposed/firestore.rules` (`211` lines).

| Rule Aspect | `firestore.rules` & `firestore.rules.backup` | `proposed/firestore.rules` (Staged, Not Deployed) | Compatibility With Proposed Progress Sync |
| :--- | :--- | :--- | :--- |
| `/users/{userId}` | `get`, `create`, `update` for verified owner (`email_verified == true`), strict field whitelist (`hasOnly`), `delete: if false` (`lines 54-103`) | Adds `isNonBlankString` & `isValidHttpsUrl` on `photoURL` (`lines 54-109`) | Compatible parent doc. Note: `exists(/databases/$(database)/documents/users/$(uid))` can enforce user doc existence. |
| `/users/{userId}/enrollments/{levelId}` | `get`, `list`, `create`, `update`, `delete: if false`. Validates `levelId`, `completedSteps.size() <= 5`, `savedNotes.size() <= 5000` (`lines 105-146`) | Adds duplicate-step prevention (`toSet().size()`), monotonic status checks (`isValidStatusForSteps`), forbids empty `levelId` downgrade (`lines 111-168`) | Separate legacy collection; contains personal `savedNotes` (excluded from Progress Sync). |
| `/contactInquiries/{inquiryId}` | `get`, `list`, `create` for owner, `update`/`delete: if false` (`lines 148-172`) | Adds `/admins/{adminId}` (`allow read, write: if false`) + admin read access (`lines 170-206`) | Unrelated to progress sync. |
| `/users/{uid}/moduleProgress/{moduleId}` | **Absent** -> hits catch-all `/{document=**} { allow read, write: if false; }` (`lines 174-176`) | **Absent** -> hits catch-all (`lines 208-210`) | **INCOMPATIBLE / BLOCKED (`PERMISSION_DENIED`)** until rules are explicitly updated and deployed with owner approval. |
| `/users/{uid}/learnerResume/current` | **Absent** -> hits catch-all (`lines 174-176`) | **Absent** -> hits catch-all (`lines 208-210`) | **INCOMPATIBLE / BLOCKED (`PERMISSION_DENIED`)** until rules are explicitly updated and deployed with owner approval. |
| Runtime Rules Emulator Verification | **Not verified** | **Not verified** | **Reason:** Read-only constraint prohibits running tests/deployments; additionally, prior `SECURITY_AUDIT.md:107-111` recorded Java runtime unavailable locally for Firebase Emulator Suite (`java: not found`). |

---

## 9. Proposed Cloud Sync Compatibility Analysis (Part G)

### 9.1 Path 1: `/users/{uid}/moduleProgress/{moduleId}`

1. **CRITICAL — Document ID Collision Across Levels:**
   - Local schema (`progressEngine.ts:157, 163`) sets `moduleId = "m0".."m7"` while `progressKey = "${actorId}__${levelId}__m${moduleIndex}"`.
   - `basic` has `m0..m3`, `intermediate` has `m0..m4`, and `advanced` has `m0..m7`.
   - Using raw `moduleId` (`"m0"`) in `/users/{uid}/moduleProgress/{moduleId}` causes **3-way document collisions** (`basic/m0`, `intermediate/m0`, `advanced/m0` all map to `/moduleProgress/m0`).
   - **Required Fix Options:** Either use composite doc ID `{levelId}_{moduleId}` (e.g. `basic_m0`, `advanced_m7` — matching `^[a-zA-Z0-9_-]+$` and an explicit allowlist of the 17 module IDs), OR nest under `/users/{uid}/levels/{levelId}/moduleProgress/{moduleId}`.

2. **CRITICAL — Cross-Device `practice` and `test` Stage Calculation Gap:**
   - Owner-approved scope specifies **Progress only** and **excludes `quizAttempts` and `practiceAttempts`**.
   - However, `progressRepository.ts:184-212, 258-281` and `progressEngine.ts:347-423` compute:
     - `practice` stage status from `practiceAttempts` (`completedPracticeActivityIds`) + `practiceConfirmed`
     - `test` stage status **only** from `quizAttempts` (`quizSummary.hasPassedAndConfirmed`), **ignoring** `PersistedModuleProgressRecord.testConfirmed`.
   - **Impact:** On Device B (fresh sign-in, empty local `practiceAttempts`/`quizAttempts`), downloading `/users/{uid}/moduleProgress/*` as currently structured will display `practice: 'not_started'` and `test: 'not_started'` even when all 5 stages were completed on Device A!
   - **Required Design Decision:** Store compact stage-completion summary fields on `moduleProgress` (without raw quiz answers, question reviews, or practice prompts/payloads), e.g., `completedPracticeCount` / `completedPracticeIds`, `testConfirmed` / `testPassedConfirmed` / `bestScorePercent` (with read-only fallback when local attempts exist vs cloud attestation when local attempts are absent).

3. **Apply Summary Scope Ambiguity (`applySummary`):**
   - Owner decisions exclude **Personal Notes** (`savedNotes`), whereas `PersistedModuleProgressRecord` stores `applySummary` (25–500 chars of learner reflection text) as required evidence for `apply` stage completion (`progressEngine.ts:426-438`).
   - If `applySummary` is synced inside `moduleProgress`, Device B can preserve `apply` stage completion under existing `calculateStageStatus` rules; if excluded as personal text, `moduleProgress` needs an explicit server/cloud attestation flag (`applyCompleted` or `applySummary` synced conditionally).
   - **Quota/Validation Hazard:** Never sync `applySummary` drafts on keystrokes; sync only on explicit draft save (debounced) or explicit Apply submit.

4. **Fields to Strip / Transform Between IndexedDB and Firestore:**
   - **Strip from Firestore payload:** `progressKey`, `actorId`, `actorType`, `syncStatus` (local-only queue/actor metadata).
   - **Transform timestamps:** Local ISO strings (`createdAt`, `updatedAt`) vs Firestore `serverTimestamp()` (`updatedAt` / `createdAt`) + optional `clientUpdatedAt` ISO/Timestamp for conflict comparison.
   - **Security Rule Constraints Needed for `moduleProgress`:**
     - `isOwner(uid)` + `request.auth.token.email_verified == true` + `exists(/databases/$(database)/documents/users/$(uid))`
     - Strict `hasAll` / `hasOnly` key whitelist, `delete: if false`
     - `levelId in ['basic', 'intermediate', 'advanced']`, bounded `moduleIndex` (`0..3` for basic, `0..4` for intermediate, `0..7` for advanced), matching composite doc ID `{levelId}_m{moduleIndex}`
     - `learnLessonIds is list && learnLessonIds.size() <= 5`
     - `applySummary is string && applySummary.size() <= 500`
     - Monotonic / anti-downgrade rule on `update`: once `learnConfirmed`, `watchConfirmed`, `practiceConfirmed`, `testConfirmed`, or `applyConfirmed` is `true` in `resource.data`, disallow resetting to `false` (and preserve `createdAt == resource.data.createdAt`).

### 9.2 Path 2: `/users/{uid}/learnerResume/current`

1. **Cardinality Mismatch (1 Cloud Doc vs 4 Local Keys):**
   - Locally, `learnerResume` stores 1 `__global` key + 3 per-level keys (`__basic`, `__intermediate`, `__advanced`).
   - `/users/{uid}/learnerResume/current` maps cleanly **only** to `__global` (`dashboardProgressController.ts` "Continue Learning"). Per-level resume pointers (`basic`, `intermediate`, `advanced`) would either stay local-only or require separate doc IDs (e.g. `global`, `basic`, `intermediate`, `advanced`).
2. **Fields & Validation:**
   - Store: `uid`, `levelId`, `lastModuleIndex`, `lastLessonId`, `lastStageId`, `clientUpdatedAt` (or ISO string), `updatedAt` (`serverTimestamp()`). Strip `resumeKey`, `actorId`, `actorType`.
   - Validate in rules: `levelId in ['basic','intermediate','advanced']`, `lastModuleIndex is int` bounded per `levelId`, `lastLessonId is string && lastLessonId.size() >= 8 && lastLessonId.size() <= 32`, `lastStageId in ['learn','watch','practice','test','apply']`, `delete: if false`.
3. **Sync Frequency & Cost Control:**
   - `CoursePlayer.tsx:431, 446` calls `persistResume` on every lesson switch and every stage tab click. Pushing immediately to Firestore on every tab click can burn Firestore free-tier daily writes (`20,000` writes/day limit). Should coalesce/debounce cloud resume pushes (e.g., 5–15 seconds or on view exit) while keeping IndexedDB immediate.

---

## 10. Risk Register (Part H)

| Severity | Category | Risk Description & Code Evidence | Impact if Unaddressed |
| :--- | :--- | :--- | :--- |
| **Critical** | **Schema / Collision** | `/users/{uid}/moduleProgress/{moduleId}` collides because `moduleId` (`m0`–`m3`) repeats across `basic`, `intermediate`, and `advanced` (`curriculumMap.ts:104`, `progressEngine.ts:163`). | Data loss: completing Intermediate `m0` overwrites Basic `m0` in Firestore. |
| **Critical** | **Architecture / Scope Conflict** | `practice` and `test` stage statuses depend on local `practiceAttempts` and `quizAttempts` (`progressRepository.ts:137-212`, `progressEngine.ts:347-423`), both excluded from Cloud Sync. | Broken cross-device UX: synced user shows `test` and `practice` incomplete on second device. |
| **Critical** | **Security Rules** | `firestore.rules` & `proposed/firestore.rules` lack match blocks for `moduleProgress` and `learnerResume`; catch-all denies all access (`firestore.rules:174-176`). | All cloud sync reads/writes fail immediately with `PERMISSION_DENIED`. |
| **High** | **Data Integrity / Downgrade** | `saveApplyProgress` (`progressRepository.ts:627`) resets `applyConfirmed` to `false` if a subsequent draft edit fails validation; also no server/merge monotonic protection exists yet. | Learner loses completed Apply & 100% Module status locally or during cloud overwrite. |
| **High** | **Guest Isolation** | Future sign-in sync must never pull `__guest__` IDB rows or write them to `/users/{uid}/...` (`localDb.ts:158-166`, `progressRepository.ts:41-54`). | Cross-account data contamination violating owner decision #5. |
| **High** | **Sync Manager Limitations** | `PracticeSyncManager` (`syncManager.ts:198`) only supports `practice_attempt` push; lacks pull/merge, retry backoff, and `moduleProgress`/`learnerResume` support. Also `usePracticeSession.ts:97-105` auto-triggers `synchronizePending` on `online`. | Cannot sync progress bidirectionally; naive enablement of `syncManager` could trigger unintended practice sync or tight retry loops. |
| **Medium** | **Security Rules Hardening Drift** | `firestore.rules` is identical to `.backup` (`177` lines) and still lacks hardening from `proposed/firestore.rules` (duplicate `completedSteps`, status downgrade, URL checks). | Legacy `/users/{uid}/enrollments/{levelId}` remains vulnerable to step-duplication/downgrade manipulation (`LevelModal.tsx:83` still writes `toggleMethodStep`). |
| **Medium** | **Quota & Write Amplification** | `CoursePlayer.tsx:431, 446` triggers `persistResume` on every stage click; `ModuleApplyPanel` draft saves could fire frequent writes if synced eagerly. | Excessive Firestore write operations, battery/network drain on mobile in Nepal, and quota exhaustion. |
| **Medium** | **Clock Skew & Multi-Tab Races** | `withLock` (`progressRepository.ts:127-135`) is single-tab only; `learnerResume` writes 2 separate IDB transactions (`691-692`); timestamps use client `new Date().toISOString()` (`672`). `CoursePlayer` calls `void persistResume(...)` unawaited. | Concurrent tabs or clock-skewed devices can overwrite newer `learnerResume` state. |
| **Low** | **Unused Backend Packages** | `express` and `@google/genai` exist in `package.json:11-16` with no `server.ts`/API routes, creating possible confusion about whether server-side admin sync exists. | Misleading architectural assumptions during future planning. |

---

## 11. Questions Requiring Project-Owner Decisions

Before drafting Step 08-05B (Firestore rules & schema proposal) or writing sync code in Step 08-05C, the project owner must confirm:

1. **Firestore Document ID Format for `moduleProgress`:** To prevent `m0..m3` collisions across levels, do you approve changing the proposed Firestore path document ID from `{moduleId}` (`m0`) to **`{levelId}_{moduleId}`** (e.g., `/users/{uid}/moduleProgress/basic_m0`, `/users/{uid}/moduleProgress/advanced_m7`) or nesting under `/users/{uid}/levels/{levelId}/moduleProgress/{moduleId}`?
2. **Syncing `practice` and `test` Completion Facts Across Devices:** Since raw `quizAttempts` and `practiceAttempts` are excluded from Cloud Sync, do you approve storing **minimal stage-level completion booleans/counts** inside each synced `moduleProgress` document (e.g., `practiceConfirmed`, `completedPracticeActivityIds` or `completedPracticeCount`, `testConfirmed` / `testPassedConfirmed` — without any quiz answers, question details, or practice text payloads) so Device B accurately shows completed `Practice` and `Test` stages?
3. **Scope of `applySummary` (Module Apply Reflection Text) Inside Progress Sync:** Because Personal Notes (`savedNotes`) are excluded from Cloud Sync, should `applySummary` (25–500 character module reflection text required by `calculateStageStatus('apply')`) **sync inside `moduleProgress`** as part of module completion evidence, OR should only boolean completion status (`applyConfirmed`, `applyChecklistDone`, `capstoneReviewConfirmed`) sync while keeping `applySummary` text local-only?
4. **Global vs Per-Level `learnerResume` Sync:** Do you want to sync **only** the single global resume document (`/users/{uid}/learnerResume/current`) for Dashboard "Continue Learning", keeping the 3 per-level resume pointers local in IndexedDB — or store up to 4 resume docs (`current`, `basic`, `intermediate`, `advanced`) under `/users/{uid}/learnerResume/{docId}`?
5. **Conflict Resolution Policy for Multi-Device `moduleProgress` & `learnerResume`:**
   - For `moduleProgress`: Do you approve **monotonic union merge** (a completed stage `true` or confirmed lesson ID from either local or cloud is preserved and never downgraded; newer `updatedAt` wins only for non-destructive Apply draft edits)?
   - For `learnerResume/current`: Do you approve **latest timestamp wins** (using client `updatedAt` bounded against invalid future dates, or server-received timestamp on last write)?
6. **Promoting `proposed/firestore.rules` & Retiring Legacy `toggleMethodStep`:** When updating `firestore.rules` in a future approved step, should we also fold in the staged security fixes from `proposed/firestore.rules`, and should legacy `toggleMethodStep` calls in `LevelModal.tsx:83`, `QuizPrototypeWorkspace.tsx:415`, and `usePracticeSession.ts:179` be retired or kept backward-compatible?

---

## 12. Recommended Next Steps (Gated on Owner Approval)

1. **Owner Decision Gate (Now):** Project owner reviews Section 11 and approves exact Firestore paths, document IDs, compact `practice`/`test` stage flags, `applySummary` treatment, and `learnerResume` cardinality.
2. **Step 08-05B — Rules, Blueprint & Merge Specification (Design + Explicit Approval):**
   - Draft the additive `firestore.rules` blocks (plus `proposed/firestore.rules` hardening alignment) and `firebase-blueprint.json` updates.
   - Fix the local `saveApplyProgress` completion-downgrade bug (`progressRepository.ts:627`) in the approved implementation plan so local state is strictly monotonic before cloud sync activates.
   - Specify how `PracticeSyncManager` / a dedicated `ProgressSyncManager` isolates progress sync from `CLOUD_PRACTICE_SYNC_ENABLED`, supports bootstrap pull + monotonic union merge + debounced push, and enforces explicit retry backoff.
3. **Step 08-05C — Controlled Implementation & Verification (After Explicit Rules Approval):**
   - Obtain separate explicit owner approval before modifying or deploying `firestore.rules`.
   - Implement bidirectional Progress Sync behind a separate feature flag (`CLOUD_PROGRESS_SYNC_ENABLED`), write automated unit/merge/actor-isolation tests, and verify Firestore rules in an environment with Java + Firebase Emulator available.
