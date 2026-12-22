# Ai Sikau — Step 08-02 Implementation Report
## Local Progress Engine & IndexedDB v3 Migration

**Platform:** Sarbodaya Tech – Ai Sikau (`AI सिकौँ, बुझौँ र प्रयोग गरौँ`)  
**Phase:** Phase 02 — Learner Experience (Step 08-02)  
**Scope:** Offline-First Curriculum Mapping, Pure Progress Calculation Engine, IndexedDB v3 Migration, Local Progress/Resume Repository, and Isolated Guest Practice Persistence (No UI redesign, No Firestore schema/rules/Cloud Sync changes)

---

## 1. Summary of Changes

### A. Authoritative Curriculum Mapping (`src/lib/progress/curriculumMap.ts`)
- Reuses existing `COURSE_LEVELS` (`src/data/platformContent.ts`), `PRACTICE_ACTIVITIES` (`src/data/practiceActivities.ts`), and `PROTOTYPE_QUIZ_QUESTIONS` (`src/data/quizPrototypeData.ts`) as the single source of truth.
- Preserves exact existing IDs (`${levelId}-m${moduleIndex}-l${lessonIndex}` and `m${moduleIndex}`) and curriculum counts:
  - `basic`: 4 modules, 4 lessons, 4 practice activities, 20 module-stage units.
  - `intermediate`: 5 modules, 5 lessons, 5 practice activities, 25 module-stage units.
  - `advanced`: 8 modules, 40 lessons, 40 practice activities, 40 module-stage units (Module 08 marked `isCapstoneModule: true`).
  - **Total**: 17 modules, 49 lessons, 49 practice activities, 85 total module-stage units.
- Explicitly audits per-module quiz coverage (`getModuleQuizCoverage`): **Advanced Modules 05 (`index 4`), 06 (`index 5`), and 08 (`index 7`)** report `hasDedicatedQuizQuestions: false` (`availability: 'pending_approved_questions'`) with zero fabricated questions or undisclosed level-wide fallbacks.

### B. Pure Progress Calculation Engine (`src/lib/progress/progressEngine.ts`)
- Zero React, Firebase, DOM, or IndexedDB imports; strictly deterministic & immutable.
- Implements three-tier hierarchy (`Stage -> Module -> Level -> Platform`):
  - **No auto-completion on page visit**: default stage status is `'not_started'`.
  - **Learn**: requires all mapped module lessons confirmed (`1/1` Basic/Intermediate, `5/5` Advanced; `1..4/5` = `'in_progress'`).
  - **Watch**: requires explicit confirmation and refuses completion if `watchOfflineVideoBlocked === true`.
  - **Practice**: requires all mapped module activities completed (`1/1` or `5/5`) plus explicit confirmation; `1..4/5` stays `'in_progress'` even if confirmation flag is passed.
  - **Test (Read-Only Quiz Integration)**: reads summarized `quizAttempts` (`>= 70%` pass, max `3` attempts, `completionConfirmed === true`), never double-counts retries, and blocks Test completion for modules without dedicated approved questions (`Advanced Modules 05, 06, 08` return `blockedReason: 'missing_module_questions'`).
  - **Apply Gate**: enforces `>= 25` non-whitespace summary characters (max `500`), self-check confirmation (`applyChecklistDone`), explicit submission (`applyConfirmed`), and Capstone review confirmation (`capstoneReviewConfirmed`) on Advanced Module 08. Incomplete Apply caps module at `80%` (`in_progress`) and excludes it from `completedModulesCount`.
- **Formulas**:
  - Module % = `Math.round((completedStagesCount / 5) * 100)` (`0, 20, 40, 60, 80, 100`).
  - Level % = `Math.round((completedStages / (totalModules * 5)) * 100)` (Basic `/20`, Intermediate `/25`, Advanced `/40`); `levelStatus === 'completed'` only when every module is `'completed'`.
  - Platform % = `Math.round((totalCompletedStages / 85) * 100)`.
  - Preserves legacy Firestore `enrollment.completedSteps` in a separate `legacyEnrollment` metadata object without converting legacy toggles into module completions.
- Provides strict record sanitization/validation (`parsePersistedModuleProgressRecord`, `parsePersistedLearnerResumeRecord`) with zero logging of reflection/note text.

### C. Additive IndexedDB v2 -> v3 Migration & Hardening (`src/lib/localDb.ts`, `src/lib/syncManager.ts`)
- Upgraded `LOCAL_DB_VERSION` from `2` to `3` (`LOCAL_DB_NAME = 'aisikau_offline_db'`).
- Preserves all v1/v2 stores and data (`practiceAttempts`, `syncQueue`, `appMetadata`, `quizAttempts`).
- Adds two v3 object stores in `applyLocalDbMigrations(db)`:
  - **`moduleProgress`** (`keyPath: 'progressKey'` = `${actorId}__${levelId}__m${moduleIndex}`), indexed by `by_actorId`, `by_uid`, `by_actor_level` (`['actorId', 'levelId']`), `by_syncStatus`, and `by_updatedAt`.
  - **`learnerResume`** (`keyPath: 'resumeKey'` = `${actorId}__${levelId}` and `${actorId}__global`), indexed by `by_actorId`, `by_uid`, and `by_updatedAt`.
- Hardened `isValidLearnerUid(uid)` to explicitly reject `GUEST_ACTOR_ID` (`'__guest__'`), preventing guest records from entering authenticated UID paths or `syncQueue`.
- Added guarded `getGuestAttempt`, `getGuestAttempts`, `putGuestAttempt` methods enforcing `syncStatus: 'local_only'`.
- Added defense-in-depth `recordType === 'practice_attempt'` check in `PracticeSyncManager.executeSyncRun` while keeping `CLOUD_PRACTICE_SYNC_ENABLED = false`.

### D. Local Progress & Resume Repository (`src/lib/progress/progressRepository.ts`)
- Implements `LearningProgressRepository` with per-key async serialization locks and strict actor isolation (`uid:<firebaseUid>` vs `__guest__`, zero auto-transfer).
- Reads `quizAttempts` via `IndexedDbQuizAttemptAdapter` (read-only) and `practiceAttempts` per actor to compute accurate module, level, and platform summaries.
- Stores `moduleProgress` records with `syncStatus: 'local_only'` until Step 08-05 approves Firestore schema/rules and Cloud Sync.

### E. Guest Practice Persistence (`src/lib/practiceSessionPersistence.ts`, `src/hooks/usePracticeSession.ts`)
- Extracted `loadPracticeSubmissionsForActor` and `persistPracticeSubmissionForActor` supporting both authenticated learners and guest learners.
- Guest Practice attempts now persist locally in IndexedDB `practiceAttempts` under `'__guest__'` with `syncStatus: 'local_only'`, survive browser refreshes, and **never** enter `syncQueue` or auto-transfer upon Google Sign-In.
- Signed-in verified Practice attempts continue using UID-scoped IndexedDB + `syncQueue` unchanged.

---

## 2. Preserved Boundaries & Prohibitions Confirmed
- `firestore.rules` and `firestore.rules.backup` remain byte-for-byte identical.
- `firebase-blueprint.json`, `src/lib/firebase.ts`, and `src/contexts/AuthContext.tsx` Firestore writes remain untouched.
- `CLOUD_PRACTICE_SYNC_ENABLED` remains `false`.
- `PASSING_THRESHOLD_PERCENT` (`70`) and `MAX_QUIZ_ATTEMPTS` (`3`) remain untouched.
- Existing UI routes and screens (`LearnerDashboard`, `CoursePlayer`, `PracticeWorkspace`, `QuizPrototypeWorkspace`) were not redesigned or broken.

---

## 3. Verification Results
- `npx tsc --noEmit`: Passed (0 errors).
- `npm run build`: Passed (Vite + Workbox PWA build succeeded cleanly).
- Automated unit & simulated IndexedDB test suites (`npx tsx --test` across all 8 test files):
  - `tests/progressEngine.test.ts` — **Passed**
  - `tests/progressStorage.test.ts` — **Passed**
  - `tests/quizPersistence.test.ts` (updated for `LOCAL_DB_VERSION === 3` + v1->v3 migration check) — **Passed**
  - `tests/hybridStorage.test.ts`, `tests/practice.system.test.ts`, `tests/pwa.test.ts`, `tests/quizEngine.test.ts`, `tests/quizPrototype.test.ts` — **Passed**
  - **Total: 39/39 tests passing, 0 failed.**
- `diff -s firestore.rules firestore.rules.backup`: Identical.

### Honest Test Scope Note
IndexedDB v1/v2->v3 migration, persistence across restarts, quota/transaction/version error handling, concurrency serialization, and actor isolation were verified using deterministic in-memory `FakeIndexedDbEnvironment` simulations under Node `tsx --test`. Live browser rendering, real browser IndexedDB devtools inspection, and Firebase Emulator runs were not executed in this step (UI wiring is scheduled for Step 08-03 and Step 08-04).

---

## 4. Readiness for Next Steps
- **Step 08-03 (Course Player Stage UX & Apply Panel)**: Can directly consume `localProgressRepository` (`confirmLearnLesson`, `confirmWatchStage`, `confirmPracticeStage`, `saveApplyProgress`, `saveLearnerResume`, `loadModuleProgress`) and `CURRICULUM_PLATFORM_MAP`.
- **Step 08-04 (Learner Dashboard Progress & Continue Learning)**: Can consume `loadPlatformProgress`, `loadLevelProgress`, and `loadLearnerResume` (`__global` and per-level).
- **Step 08-05 (Firestore Rules & Cloud Sync)**: Will approve and deploy the Firestore `moduleProgress` subcollection schema and sync transport separately.
