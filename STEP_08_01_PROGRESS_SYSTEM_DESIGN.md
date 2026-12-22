# AI SIKAU — STEP 08-01
## Learning Progress & Completion: Existing System Analysis and Design

**Project:** Sarbodaya Tech – Ai Sikau (`AI सिकौँ, बुझौँ र प्रयोग गरौँ`)  
**Phase:** Step 08-01 — Analysis & Architecture Design Only (No Code Changes)  
**Primary Language:** Nepali (with clear English technical identifiers where appropriate)

---

> **Strict Scope Notice:** This document is a pure analysis and system design deliverable based on direct inspection of the existing Ai Sikau codebase. **No source code, Firebase Authentication configuration, Firestore security rules, Firestore collections, Cloud Sync flags, or IndexedDB schemas/versions were modified.** Anything marked **Proposed** requires explicit project owner review and approval before implementation begins.

---

## 1. Existing System Findings (Observed in Code)

Direct inspection of `src/` and root configuration files establishes the exact current behavior of every subsystem:

### 1.1 Curriculum Structure (`src/data/platformContent.ts`)
- **Three Levels (`COURSE_LEVELS`)**:
  - `basic` (`तह ०१`): **4 modules**, no `topics` array (`CoursePlayer` builds 1 lesson per module = **4 lessons**).
  - `intermediate` (`तह ०२`): **5 modules**, no `topics` array (**5 lessons**).
  - `advanced` (`तह ०३` — Teachers & Educators only): **8 modules**, each with **5 `topics`** (**40 lessons**), plus `capstone` (*AI Teaching Assistant for Teachers*, 5 deliverables + mandatory human-review note).
- **Media & Resource Coverage**: Currently, **0 of 17 modules** define `videoUrl` or external `resources`. `CoursePlayer` displays an honest fallback message (*"यस पाठको भिडियो सामग्री हाल उपलब्ध छैन"*) and gates remote video/PDF links when offline.
- **Learning Method (`LEARNING_METHOD_STEPS`)**: 5 fixed stages across the platform: `learn` (`०१`), `watch` (`०२`), `practice` (`०३`), `test` (`०४`), `apply` (`०५`).

### 1.2 Firebase Auth & Cloud Firestore (`src/contexts/AuthContext.tsx`, `src/lib/firebase.ts`, `firestore.rules`, `firebase-blueprint.json`)
- **Auth**: Google Sign-In (`signInWithPopup`) requiring `user.emailVerified === true`.
- **Firestore Client**: `getFirestore(app, firebaseConfig.firestoreDatabaseId)` in `src/lib/firebase.ts` does **not** enable Firestore SDK local offline persistence; writes fail when offline.
- **Current Firestore Collections (3 total)**:
  1. `/users/{userId}` (`LearnerProfile`: `uid`, `displayName`, `photoURL?`, `learnerGroup`, `activeLevel`, `createdAt`, `updatedAt`).
  2. `/users/{userId}/enrollments/{levelId}` (`LevelEnrollment`: `userId`, `levelId`, `status` in `'enrolled' | 'in_progress' | 'completed'`, `completedSteps: MethodStepId[]` max 5, `savedNotes?: string` max 500 chars, `createdAt`, `updatedAt`).
  3. `/contactInquiries/{inquiryId}` (append-only inquiries).
- **Critical Finding — Level-Only Progress Granularity**:
  - Firestore tracks `completedSteps` **only once per level** (e.g., 5 strings for all of `advanced`, which actually has 8 modules / 40 lessons), **not per module or per lesson**.
  - `firestore.rules` strictly enforces `hasOnly(...)` on every document. Adding any new field or subcollection will be rejected with `PERMISSION_DENIED` until rules and `firebase-blueprint.json` are updated and deployed.
  - Once `enrollment.status === 'completed'`, `firestore.rules` (lines 154–157) permanently locks `completedSteps` and `status`, allowing only `savedNotes` and `updatedAt` updates.
  - **Existing Minor Mismatch Observed**: In `AuthContext.tsx` (lines 454–462), if a user calls `toggleMethodStep` before creating an enrollment doc, it writes `status: 'enrolled'` with `completedSteps: [stepId]` (length 1) rather than `'in_progress'`. Meanwhile `firestore.rules` line 140 requires `incoming().status == 'enrolled'` on `create`.

### 1.3 Learner Dashboard, Level Modal & Course Player (`LearnerDashboard.tsx`, `LevelModal.tsx`, `CoursePlayer.tsx`)
- **Dashboard (`#dashboard`)**:
  - Computes KPIs strictly from `enrollments`: `enrolledLevelsCount / 3`, `completedLevelsCount`, `totalCompletedSteps / 15`, `overallProgressPercent = Math.round((totalCompletedSteps / 15) * 100)`.
  - In the "My Learning" tab, clicking any of the 5 stage cards (`Learn`..`Apply`) calls `toggleMethodStep(levelId, stepId)` directly—meaning **any stage (including `Test` and `Apply`) can currently be marked complete or unchecked with a single click without completing a lesson, activity, or quiz**.
  - `LevelModal` exposes the same direct 5-stage toggle buttons.
- **Course Player (`#course/<levelId>` & `#course/<levelId>/<lessonId>`)**:
  - Displays a sidebar of modules and lessons, a 5-stage stepper, and 5 content sections: `Learn` (objectives/examples), `Watch` (video/image/resources), `Practice` (embedded `ActivityRunner`), `Test` (summary + launch button to `#quiz/<levelId>/<moduleIndex>`), and `Apply` (level-wide `savedNotes` textarea, max 500 chars).
  - **Critical Finding — No "Continue Learning" Resume Pointer**: Although `LearnerDashboard` displays a button labeled *"Continue Learning · जारी राख्नुहोस्"*, `App.tsx` (line 408) calls `navigateToCoursePlayer(lvl)` with `lessonId = undefined`. `CoursePlayer` therefore **always opens Lesson 0 (`selectedLessonIndex = 0`)**; no `lastVisitedLessonId` or `lastVisitedModuleIndex` is stored in Firestore, `localStorage`, or IndexedDB.
  - **Sidebar Status**: In `CoursePlayer` (line 562), individual lesson checkmarks only light up green when the entire **level** has `status === 'completed'`.

### 1.4 Practice Lab & Hybrid Storage (`practiceActivities.ts`, `usePracticeSession.ts`, `localDb.ts`, `syncManager.ts`)
- **Coverage**: **49 activities** mapped 1-to-1 with every lesson (`basic`: 4, `intermediate`: 5, `advanced`: 40 across 6 types: `prompt`, `scenario`, `short_answer`, `document_task`, `workflow`, `reflection`).
- **Evaluation**: `ActivityRunner.handleSubmit()` runs deterministic evaluation (`evaluatePracticeActivity`) and marks `submitted: true, completed: true`.
- **Storage & Sync (Step 07A)**:
  - **Signed-in verified users**: Saved in IndexedDB (`aisikau_offline_db`, version `2`, store `practiceAttempts` keyed by `${uid}__${activityId}`) and queued in `syncQueue`. However, `CLOUD_PRACTICE_SYNC_ENABLED = false` in `src/lib/syncManager.ts`, so items remain `'pending'` locally and **never sync to Firestore**.
  - **Guest users**: `usePracticeSession.ts` (line 149: `if (!uid || !localDb.isSupported()) return;`) **does not persist guest practice submissions** in IndexedDB or `localStorage`; guest practice progress is lost on refresh.
  - **Stage Confirmation**: `confirmPracticeStage()` enables *"Practice चरण पूरा चिन्ह लगाउनुहोस्"* when `completedActivitiesCount >= 1` for the entire level, then calls `toggleMethodStep(levelId, 'practice')` (marking `practice` done for the whole level, even if 39/40 activities in `advanced` are untouched).

### 1.5 Quiz Engine & IndexedDB v2 (`quizEngine.ts`, `quizAttemptAdapter.ts`, `QuizPrototypeWorkspace.tsx`)
- **Question Pool (`src/data/quizPrototypeData.ts`)**: `basic` = 5 questions (modules 0–3), `intermediate` = 5 questions (modules 0–4), `advanced` = 5 questions (covering modules 0, 1, 2, 3, 6; **modules 4, 5, and 7 have 0 dedicated questions**, reported transparently by `auditLevelFixtureCoverage`).
- **Module vs Level Quiz Behavior**: Even when navigated via `#quiz/<levelId>/<moduleIndex>`, `QuizPrototypeWorkspace` currently runs the **entire level's 5-question pool**, while scoping the IndexedDB `scopeKey` (`uid:<uid>__<levelId>__m<moduleIndex>` or `guest__<levelId>__m<moduleIndex>`) per module when `moduleIndex` is present, or level-wide (`__level`) when omitted.
- **Rules & Persistence**:
  - `PASSING_THRESHOLD_PERCENT = 70`, `MAX_QUIZ_ATTEMPTS = 3`.
  - Stored in IndexedDB `aisikau_offline_db` v2 (`quizAttempts` store) with strict isolation between `uid:<uid>` and `guest` (`__guest__`) and **no auto-transfer** on sign-in.
  - **Confirmation**: Passing (`>= 70%`) does **not** auto-complete `test`. Learner clicks *"Confirm Test Completion"*, which marks `completionConfirmed: true` in IndexedDB and (if signed in, online, and not simulating offline) calls `toggleMethodStep(level.id, 'test')`. Note that `QuizPrototypeWorkspace` guards against un-toggling `'test'` if already done, whereas `CoursePlayer`/`Dashboard`/`LevelModal` still allow toggling `'test'` off manually.

### 1.6 Offline PWA (`pwaPolicy.ts`, `vite.config.ts`, `useOnlineStatus.ts`)
- Essential Offline policy caches app shell & static assets only; **never caches** Firebase Auth, Firestore APIs, videos, or PDFs.
- Offline navigation fallback serves `/offline.html` or cached SPA shell for hash routes (`#course/*`, `#practice/*`, `#quiz/*`).

---

## 2. Current Architecture and Data Flow

```text
+-----------------------------------------------------------------------------------+
|                               REACT UI LAYER                                      |
|  LearnerDashboard   CoursePlayer   PracticeWorkspace   QuizPrototypeWorkspace     |
+--------+-----------------+----------------+--------------------+------------------+
         |                 |                |                    |
         | (enroll, notes, | (embedded      | (activities,       | (quiz attempts,
         |  5-step toggle) |  practice)     |  stage confirm)    |  test confirm)
         v                 v                v                    v
+--------------------------+   +-------------------------+  +-----------------------+
| AuthContext (Firestore)  |   | usePracticeSession      |  | IndexedDbQuizAttempt  |
| - /users/{uid}           |   | - React state (guests)  |  | Adapter               |
| - /users/{uid}/          |   | - localDb (signed-in)   |  | - Signed-in & Guest   |
|   enrollments/{levelId}  |   | - syncManager (queued,  |  |   isolated scopes     |
| - Online-only writes     |   |   cloud disabled=false) |  | - Max 3 attempts      |
+------------+-------------+   +------------+------------+  +-----------+-----------+
             |                              |                           |
             v                              v                           v
+--------------------------+   +----------------------------------------------------+
| Cloud Firestore (Online) |   | IndexedDB: aisikau_offline_db (v2, Browser-Local)  |
| - Profile & Level        |   | - practiceAttempts (UID-scoped only)               |
|   completedSteps[0..5]   |   | - syncQueue (CLOUD_PRACTICE_SYNC_ENABLED = false)  |
| - savedNotes (<=500 ch)  |   | - quizAttempts (UID & __guest__ isolated)          |
+--------------------------+   | - appMetadata (migration & sync meta)              |
                               +----------------------------------------------------+
```

### Summary of Architectural Gaps for Step 08
1. **Granularity Mismatch**: Curriculum, Practice Lab, and Quiz navigation are **module/lesson-based**, while Firestore progress is **level-based** (`5` checkboxes total).
2. **Unverified Stage Toggles**: Any signed-in user can check/uncheck `learn`, `watch`, `practice`, `test`, and `apply` in `LearnerDashboard`, `LevelModal`, and `CoursePlayer` without meeting stage criteria.
3. **Missing Continue Learning State**: No `lastVisitedLessonId` or `lastVisitedModuleIndex` exists anywhere.
4. **No Dedicated Apply Mechanism**: `Apply` currently shares the level-wide `savedNotes` box (500-char limit) with no explicit structured completion check per module.
5. **Guest Practice Gap**: Guest learners keep `quizAttempts` in IndexedDB across refreshes, but lose `practiceAttempts` on refresh.

---

## 3. Proposed Progress State Model

To keep progress accurate, fair, and easy to understand in Nepali and English, Step 08 introduces a three-tier hierarchy: **Stage → Module → Course/Level**.

### A. Stage Progress (`StageStatus`)
Each of the 5 stages (`learn`, `watch`, `practice`, `test`, `apply`) inside a **module** has one of three states:
- **`not_started`** (*सुरु नभएको*): No verified engagement or submission recorded for this stage in this module.
- **`in_progress`** (*अध्ययनरत / प्रक्रियामा*): Partial requirement met (e.g., 2 of 5 topic lessons read in `Learn`, 3 of 5 module activities done in `Practice`, quiz attempted `< 70%` or passed locally pending confirmation in `Test`, or Apply draft saved without submission).
- **`completed`** (*सम्पन्न*): All stage completion criteria for that module are explicitly satisfied (and confirmed where required).

### B. Module Progress (`ModuleStatus`)
Each module `m` (`0 .. totalModules - 1`) within a level derives its status strictly from its 5 stages:
- **`not_started`** (*सुरु नभएको*): All 5 stages are `not_started`.
- **`in_progress`** (*अध्ययनरत*): At least 1 stage is `in_progress` or `completed`, AND fewer than 5 stages are `completed`.
- **`completed`** (*सम्पन्न*): **All 5 stages** (`learn`, `watch`, `practice`, `test`, `apply`) are `completed`.

### C. Course / Level Progress (`LevelProgressSummary`)
Derived for each level (`basic`, `intermediate`, `advanced`):
- `totalModules`: `4` (Basic), `5` (Intermediate), `8` (Advanced).
- `completedModules`: Count of modules with `status === 'completed'`.
- `inProgressModules`: Count of modules with `status === 'in_progress'`.
- `notStartedModules`: Count of modules with `status === 'not_started'`.
- `overallCompletionPercent`: `0..100` integer (see Section 5 formulas).
- `levelStatus`:
  - `not_started`: Not enrolled (or no module activity yet).
  - `enrolled`: Enrolled in Firestore, `completedModules === 0` and `inProgressModules === 0`.
  - `in_progress`: At least 1 module is `in_progress` or `completed`, and `completedModules < totalModules`.
  - `completed`: `completedModules === totalModules` (all modules across all 5 stages completed; for Advanced, includes Capstone Apply review checklist).

---

## 4. Proposed Learning Stage Completion Criteria

> **Core Principle:** No stage is ever marked `completed` merely because a learner opens a route, loads a component, or clicks an unvalidated toggle.

| Stage | Existing Behavior | Proposed Step 08 Completion Rule | Offline Behavior |
| :--- | :--- | :--- | :--- |
| **1. Learn** (`सिक्नुहोस्`) | Manual toggle on level (`toggleMethodStep`). | **Module-scoped lesson verification:** Learner must open each lesson/topic in the module and click an explicit **"मैले यो पाठ बुझेँ (Confirm Lesson Understood)"** action inside the lesson view (unlocked after rendering/reading the lesson content, not on initial page mount). For single-lesson modules (Basic/Intermediate), 1/1 lesson confirmed = `completed`. For 5-lesson modules (Advanced), `1..4` = `in_progress`; `5/5` = `completed`. | Saved immediately in IndexedDB; queued for cloud sync when signed in. |
| **2. Watch** (`हेर्नुहोस्`) | Manual toggle on level (`toggleMethodStep`). | **Dual honest mode (since `videoUrl` is optional in `platformContent.ts`):**<br>1. *If `videoUrl` or `resources` exist:* Track video playback (`>= 80%` watched or ended) or external guide opened + explicit **"हेरेर बुझेँ (Confirm Watch)"** click.<br>2. *If no `videoUrl` exists (current 17/17 modules):* Display existing workshop/demo notice + explicit **"प्रत्यक्ष/प्रयोगशाला प्रदर्शन बुझेँ (Confirm Demo Observation)"** button inside the Watch card (distinct from page visit). | If `videoUrl` exists and offline: stage blocked with *"Offline content unavailable"* notice. If no video (demo guide mode): explicit offline confirmation allowed in IndexedDB. |
| **3. Practice** (`अभ्यास`) | Level-wide confirm after `>= 1` activity (`usePracticeSession.ts`), or blind dashboard toggle. | **Module-scoped activity completion:** All Practice Lab activities belonging to that module must have `completed === true` in `practiceAttempts` (Basic/Intermediate: `1/1` per module; Advanced: `5/5` per module — `1..4/5` keeps stage `in_progress`) **plus** explicit stage confirmation (auto-prompted upon submitting the final activity of the module, or clickable once `N/N` are completed). | Fully functional offline via `ActivityRunner` + IndexedDB; `Practice` completion stored locally and queued for sync. |
| **4. Test** (`परीक्षण`) | 70% pass, max 3 attempts, explicit **"Confirm Test Completion"** updates level `test` step; blind toggle still exists elsewhere. | **Preserve existing Quiz Engine & IndexedDB v2 rules untouched:**<br>- Passing threshold remains **`>= 70%`**.<br>- Max **`3` attempts** per `(actor, levelId, moduleScope)` remains enforced.<br>- **Explicit learner confirmation** (*"Confirm Test Completion"*) remains required after passing.<br>- **Module alignment (Proposed for Step 08):** Filter/assign approved questions per module where available; for Advanced Modules 05, 06, 08 (currently missing fixtures in `quizPrototypeData.ts`), transparently block or use approved fallback **only if explicitly labeled and approved by owner** (see Section 12).<br>- Remove direct unvalidated toggle of `test` from Dashboard/LevelModal. | Works 100% offline using IndexedDB v2 `quizAttempts`; marks Test `completed` locally (`completionConfirmed: true`, `completionPersistedToFirestore: false`) and queues enrollment/progress sync when online. |
| **5. Apply** (`प्रयोग`) | Manual toggle; shared level-wide `savedNotes` (500 chars). | **Explicit Module Application & Reflection Submission (cannot complete by opening section):**<br>1. Learner completes a structured **Apply Task** inside the module's Apply panel: *"तपाईँले यो सीप वास्तविक जीवन/कक्षा/काममा कहाँ र कसरी लागू गर्नुभयो/गर्नुहुन्छ?"* (minimum **25 non-whitespace characters**) + self-check confirmation (`"मैले व्यवहारमा प्रयोग गरी जाँच गरेँ"`).<br>2. Optional one-click append to `savedNotes` (reusing `ReflectionActivity` pattern).<br>3. **Advanced Module 08 Capstone Gate:** Requires checking the mandatory Human Review / Responsible AI checklist (`level.capstone.reviewNote`) before `Apply` completes.<br>4. Submitting sets Apply = `completed` (saving timestamp & summary locally/in cloud; edits keep status `completed` or allow updating notes). | Saved in IndexedDB offline; queued for sync when signed in and online. |

> **Dashboard / LevelModal Toggle Removal:** To honor *"Do not automatically mark a stage complete merely because a learner opens a page or clicks a button"*, the direct `toggleMethodStep` buttons on `LearnerDashboard`, `LevelModal`, and `CoursePlayer`'s top stepper should become **read-only status indicators / deep-links** that jump the learner to the corresponding stage inside `CoursePlayer`, `PracticeWorkspace`, or `QuizPrototypeWorkspace`.

---

## 5. Module and Course Progress Calculation Formulas

### 5.1 Module Completion Percentage
Let `completedStageCount(m)` be the number of stages in module `m` whose status is `'completed'` (range `0..5`):

$$\text{ModuleProgress\%}(m) = \text{Math.round}\left(\frac{\text{completedStageCount}(m)}{5} \times 100\right)$$

- Produces clean, predictable steps: `0%`, `20%`, `40%`, `60%`, `80%`, `100%`.
- **Why strict completed-only %?** An `'in_progress'` stage (e.g., 2/5 lessons read or a failed quiz attempt) updates the stage badge to **`अध्ययनरत (In Progress)`** and displays granular sub-counts (e.g., `२/५ पाठ`, `३/५ अभ्यास`), without prematurely inflating completion percentage before the stage criteria are actually met.

### 5.2 Course / Level Completion Percentage
Two complementary metrics are shown so learners see both granular progress and whole-module mastery:

1. **Level Completion Percentage (Stage-Aggregated across all modules in the level)**:
   $$\text{LevelProgress\%}(L) = \text{Math.round}\left(\frac{\sum_{m=0}^{M_L - 1} \text{completedStageCount}(m)}{M_L \times 5} \times 100\right)$$
   - `basic` (`M = 4`): denominator = `20` stages (`5%` per completed stage).
   - `intermediate` (`M = 5`): denominator = `25` stages (`4%` per completed stage).
   - `advanced` (`M = 8`): denominator = `40` stages (`2.5%` per completed stage).
2. **Module Mastery Count**:
   $$\text{CompletedModules}(L) = \left|\{ m \in L \mid \text{completedStageCount}(m) = 5 \}\right|$$
   Displayed alongside `LevelProgress%` as **`{completedModules}/{totalModules} मोड्युल सम्पन्न`**.
3. **Overall Platform Progress (Learner Dashboard KPI)**:
   $$\text{OverallProgress\%} = \text{Math.round}\left(\frac{\sum_{L \in \text{levels}} \sum_{m=0}^{M_L-1} \text{completedStageCount}(L,m)}{(4 + 5 + 8) \times 5} \times 100\right)$$
   Denominator = `85` total module-stages across all 3 levels (instead of the current coarse `15` level-level checkboxes).

### 5.3 Impact of Incomplete Stages, Quiz Retries, Guest Mode, and Offline Mode
- **Incomplete Stages**: If `Learn`, `Watch`, `Practice`, `Test` are `completed` (`80%`) and `Apply` is `not_started` or `in_progress`, the module remains **`in_progress` at `80%`** and **is NOT counted in `completedModules`**. The level cannot reach `100%` or `completed` until `Apply` is completed.
- **Failed or Repeated Quiz Attempts (No Double Counting)**:
  - Each module has **one boolean Test outcome** derived from its `quizAttempts` scope: `hasPassedAndConfirmed = attempts.some(a => a.passed && a.completionConfirmed)`.
  - Failed attempts (`< 70%`) set the Test stage to `'in_progress'` (showing attempts used, e.g., `प्रयास १/३ · ६०%`) and contribute `0` to `completedStageCount(m)`.
  - Passing multiple times or retrying after passing **never counts as `> 1` completed Test stage or `> 1` completed module**.
- **Guest vs. Signed-In Learners**:
  - **Signed-in verified learner (`uid`)**: Progress is scoped to `uid` in IndexedDB (`aisikau_offline_db`), reads/merges with Firestore when online (once Step 08 Cloud Sync is explicitly approved & enabled), and shows cross-session sync state.
  - **Guest learner (`__guest__`)**: Progress is scoped strictly to `'__guest__'` in local IndexedDB (fixing the current gap where guest practice attempts are memory-only), displays an honest **"अतिथि मोड (यस उपकरणमा मात्र सुरक्षित)"** notice, and **never syncs to Firestore or auto-transfers on sign-in**.
- **Offline Progress Before Sync**:
  - Progress earned offline writes immediately to IndexedDB and updates the UI percentage/status immediately, accompanied by a clear non-deceptive badge: **`अफलाइनमा सुरक्षित · क्लाउड सिङ्क प्रतीक्षारत (Pending Sync)`** (never claiming `"Cloud Synced"` until Firestore confirms the write).

---

## 6. Firestore and IndexedDB Impact Analysis

### 6.1 Can the Existing Schema Support Step 08?
- **No — not without extensions.**
  - **Firestore**: `users/{uid}/enrollments/{levelId}` only allows `['userId', 'levelId', 'status', 'completedSteps', 'savedNotes', 'createdAt', 'updatedAt']` (`firestore.rules` line 71) with `completedSteps.size() <= 5`. It cannot hold per-module status for 4/5/8 modules, lesson read IDs, Apply responses, or `lastVisited` pointers.
  - **IndexedDB (`aisikau_offline_db` v2)**: Currently has `practiceAttempts`, `syncQueue` (`recordType: 'practice_attempt'` only), `appMetadata`, and `quizAttempts`. It has no store for module/lesson stage completions (`learn`, `watch`, `apply`), `lastVisited` pointers, or guest practice persistence.

### 6.2 Proposed IndexedDB Additions (Deferred to Step 08-02 — Do Not Change v2 Now)
When Step 08-02 is implemented, perform an additive `v2 -> v3` migration preserving all existing stores and records:
1. **New Store: `moduleProgress`** (keyPath: `progressKey` = `${actorId}__${levelId}__m${moduleIndex}`):
   - Fields: `progressKey`, `actorType` (`'authenticated' | 'guest'`), `uid` (`uid | '__guest__'`), `levelId`, `moduleIndex`, `learnLessonIds: string[]`, `learnConfirmed: boolean`, `watchConfirmed: boolean`, `practiceConfirmed: boolean`, `testConfirmed: boolean`, `applyConfirmed: boolean`, `applySummary?: string` (max 500 chars), `applyChecklistDone?: boolean`, `curriculumVersion: string`, `updatedAt: string`, `syncStatus: 'local_only' | 'pending' | 'synced' | 'error'`.
   - Indexes: `by_uid`, `by_uid_level` (`['uid', 'levelId']`).
2. **New Store (or `appMetadata` key): `learnerResume`** (keyPath: `resumeKey` = `${actorId}__${levelId}` and `${actorId}__global`):
   - Fields: `uid`, `levelId`, `lastModuleIndex`, `lastLessonId`, `lastStageId`, `updatedAt`.
3. **Extend `practiceAttempts` & `syncQueue` behavior**:
   - Allow `actorId = '__guest__'` in `practiceAttempts` with `syncStatus: 'local_only'` (never queued for cloud sync).
   - Extend `SyncRecordType` to `'practice_attempt' | 'module_progress' | 'quiz_attempt_summary'`.

### 6.3 Proposed Firestore Extensions (Requires Separate Owner Approval + `firebase-blueprint.json` + `firestore.rules` Update)
Keeping documents compact and quota-efficient (avoiding unbounded arrays and staying well below Firestore's 1 MiB / 4 KiB write billing thresholds):
1. **New Subcollection: `/users/{userId}/enrollments/{levelId}/moduleProgress/{moduleId}`** (`moduleId` pattern: `^m([0-9]|1[0-9])$`, e.g., `m0`..`m7`):
   - Fields: `userId`, `levelId`, `moduleIndex` (int `0..19`), `learnLessonIds` (list, max 20 strings), `stages` (`{ learn: bool, watch: bool, practice: bool, test: bool, apply: bool }` or `completedStages: list` max 5), `applySummary` (string `<= 500` chars), `applyChecklistDone` (bool), `curriculumVersion` (string `<= 32`), `createdAt`, `updatedAt`.
2. **Extend Existing `/users/{userId}/enrollments/{levelId}`** (additive optional fields so existing docs remain valid without forced migration):
   - Add optional fields: `completedModulesCount` (int), `totalModulesCount` (int), `progressPercent` (int `0..100`), `lastLessonId` (string `<= 64`), `lastModuleIndex` (int `0..19`), `lastStageId` (enum).
   - **Backward Compatibility**: Continue deriving and maintaining `completedSteps` on the enrollment document (e.g., `'learn'` is in `completedSteps` when all modules in the level have completed `'learn'`) so existing homepage cards (`LearningLevelsSection`) continue working cleanly.
   - **Unlock Adjustment**: Relax the `status == 'completed'` rule slightly or track `curriculumVersion` so if new modules are added in future, the level transitions cleanly back to `'in_progress'` without breaking rules.

### 6.4 Migration, Security & Approval Gates
- **Migration**: Additive & lazy. Existing `enrollments/{levelId}` docs with legacy `completedSteps` continue to load; on first Step 08 write, module-level progress initializes cleanly without deleting legacy notes or quiz history.
- **Changes Requiring Separate Owner Approval**:
  1. Updating `firebase-blueprint.json` and `firestore.rules` + deploying via `DeployRules`.
  2. Upgrading IndexedDB `LOCAL_DB_VERSION` from `2` to `3`.
  3. Enabling Cloud Sync (`CLOUD_PRACTICE_SYNC_ENABLED` / progress sync transport) after security rules audit.
  4. Approving quiz question expansion for Advanced Modules 05, 06, 08 (`Module 05/06/08` currently have 0 questions).

---

## 7. UX Screen and Component Proposal

All proposed components preserve Step 07D typography (`Mukta` headings + `Noto Sans Devanagari` body), accessible light surfaces (`#F7F9FC`, `#FFFFFF`, `#142B4A`, `#0F766E`, `#F4A62A`), and mobile/tablet/desktop responsiveness.

### 7.1 Learner Dashboard (`#dashboard` → Overview & My Learning)
- **Top Continue Learning Hero Card (New)**:
  - Shows active level, last visited module & lesson title (e.g., *"तह ०३ · मोड्युल ०२: NotebookLM for Teachers · पाठ २"*), module progress bar, and primary `#F4A62A` CTA: **`अध्ययन जारी राख्नुहोस् (Continue Learning)`** → deep-links directly to `#course/<levelId>/<lastLessonId>`.
  - Fallback when never opened: **`सिकाइ सुरु गर्नुहोस् (Start Level)`** → lesson 0.
- **KPI Progress Summary (4-column desktop / 2-column tablet / 1-column mobile)**:
  1. **समग्र प्रगति (Overall Progress)**: `{overallProgressPercent}%` across all modules (`X/85` चरण).
  2. **सम्पन्न मोड्युल (Completed Modules)**: `{totalCompletedModules}/17` (`अध्ययनरत: Y`).
  3. **सम्पन्न तह (Completed Levels)**: `{completedLevelsCount}/3`.
  4. **सिङ्क र नेटवर्क स्थिति (Sync Status)**: Live online/offline + local pending queue count.
- **Level-Wise Progress Cards & Module Breakdown**:
  - Each level card (`Basic 4`, `Intermediate 5`, `Advanced 8`) shows:
    - Level status pill-free metadata line (`अध्ययनरत · २/४ मोड्युल सम्पन्न · ६५%`).
    - Expandable/collapsible **Module Progress List** showing every module's title, status (`सुरु नभएको / अध्ययनरत / सम्पन्न`), `X/5` completion bar, and 5 compact stage icons (`L · W · P · T · A`) that deep-link into the Course Player (no unvalidated check-toggles).

### 7.2 Course Player (`#course/<levelId>/<lessonId>`)
- **Left Sidebar Module & Lesson Indicators**:
  - Each module header shows `{completedStages}/5` and status icon (Empty circle = Not Started, Clock/Teal ring = In Progress, Green check = 5/5 Completed).
  - Each lesson row shows individual `Learn` lesson-understood checkmarks + linked Practice indicator.
- **Five-Stage Stepper (Current Module Context)**:
  - Clearly titled: **"मोड्युल ०X प्रगति (Learn → Watch → Practice → Test → Apply)"** so learners know progress tracks the *active module*, while level summary stays in the top header.
  - Each stage tile displays explicit status (`पूरा भयो`, `प्रक्रियामा`, `सुरु नभएको`) and scrolls to that section.
- **Stage Action Panels**:
  - **Learn**: Explicit **"मैले यो पाठ बुझेँ"** button per lesson.
  - **Watch**: Explicit video/guide/demo confirmation button inside the Watch card.
  - **Practice**: Embedded `ActivityRunner` showing module activity count (`उदाहरण: २/५ पूरा`) + module Practice confirmation.
  - **Test**: Quiz card showing module quiz status (`उत्तीर्ण ७०%+` / `बाँकी` / `प्रयास X/3`) + **"Test क्विज खोल्नुहोस्"**.
  - **Apply**: Dedicated **"व्यावहारिक प्रयोग र कार्ययोजना (Apply)"** panel with structured reflection textarea (`min 25 chars`), self-application checkbox, optional Capstone review checklist (Advanced Module 08), and **"Apply चरण पूरा बुझाउनुहोस्"** button.
- **Completed Module Summary Banner**:
  - When all 5 stages of a module reach `completed`, display a celebratory `#F0FDF4` summary card: *"बधाई छ! मोड्युल ०X सम्पन्न भयो (५/५ चरण · १००%)"* with a one-click **"अर्को मोड्युलमा जानुहोस् (Next Module)"** CTA.

### 7.3 Empty, Loading, Error & Offline States
- **Loading**: Skeleton KPI cards and module rows in `LearnerDashboard` / `CoursePlayer` while hydrating Firestore + IndexedDB.
- **Empty (New Learner)**: Welcoming card recommending a level based on `profile.learnerGroup` (`विद्यार्थी -> Basic`, `शिक्षक -> Advanced`) with clear CTA.
- **Offline / Pending Sync**: Non-intrusive status chip:
  - Offline: `"अफलाइन मोड — प्रगति यसै उपकरणको IndexedDB मा सुरक्षित छ"`
  - Online + Pending Sync (or Cloud Sync disabled): `"स्थानीय रूपमा सुरक्षित · सिङ्क प्रतीक्षारत (Pending Sync)"`
- **Error**: Recoverable Nepali alert banner with **"पुनः प्रयास गर्नुहोस् (Retry)"** preserving all unsaved local inputs.

---

## 8. Offline Behavior (Essential Offline Policy A)

1. **Zero Media Caching**: Course videos and external PDFs remain online-only per `pwaPolicy.ts`. `Watch` stage blocks remote video playback offline while allowing offline workshop/demo confirmation where no video exists.
2. **Offline-Capable Stages**:
   - `Learn` (lesson text & confirmation) → Works offline (IndexedDB).
   - `Practice` (`ActivityRunner` + deterministic evaluator) → Works offline (IndexedDB).
   - `Test` (MCQ & True/False `QuizPrototypeWorkspace`) → Works offline using bundled approved question sets & IndexedDB v2 `quizAttempts`.
   - `Apply` (structured application reflection & checklist) → Works offline (IndexedDB), queued for cloud sync.
3. **Sync Discipline**:
   - Local writes succeed immediately in IndexedDB (`syncStatus: 'pending'` for signed-in users, `'local_only'` for guests).
   - UI strictly separates **local completion** (`स्थानीय रूपमा पूरा`) from **cloud confirmation** (`Firestore मा सिङ्क भयो`) until `CLOUD_PRACTICE_SYNC_ENABLED` / Step 08 sync is approved and receives server acknowledgment.

---

## 9. Edge Cases & Error Handling

| Edge Case | Required System Handling |
| :--- | :--- |
| **1. Guest learner signs in later** | **Strict Isolation (No Auto-Transfer):** Guest records (`__guest__`) remain isolated in IndexedDB and are **never** silently merged into the signed-in Google account (`uid`). Signed-in view hydrates only `uid` records from Firestore + `uid`-scoped IndexedDB. (Any future manual "Import guest work" must be an explicit opt-in prompt, out of scope by default.) |
| **2. Learner changes devices** | Only cloud-synced data (`users/{uid}/enrollments/*` and proposed `moduleProgress/*`) appears on the new device. Unsynced offline local records on Device A show pending sync on Device A until connected and synced. UI informs learner cleanly if local IndexedDB on Device B has no device-local quiz attempts yet. |
| **3. Learner goes offline during a lesson** | `useOnlineStatus` updates immediately. `Learn`, `Practice`, `Quiz`, and `Apply` continue writing to IndexedDB without data loss. Firestore-only actions (`savedNotes` direct write until queued, or remote video) display clear Nepali offline guidance without crashing. |
| **4. Quiz attempt saved locally (offline or guest)** | `quizAttemptAdapter` persists attempt `1..3`, score, answer review, and `completionConfirmed: true, completionPersistedToFirestore: false` in IndexedDB v2. Once online and signed in, a "Sync Test Completion" or automatic queue flush updates Firestore without re-taking the quiz. |
| **5. Firestore update fails** | `AuthContext` / `SyncManager` catches errors, surfaces a clear Nepali retry prompt (`"पुनः प्रयास गर्नुहोस्"`), increments `retryCount` + `lastError` in `syncQueue` (when queued), and **never displays "Synced"** on failure. |
| **6. Learner repeats a completed lesson or module** | Re-opening or re-submitting a completed lesson/activity/quiz is **idempotent**: `completedModules` count never increments twice, and already-completed stages never regress to `in_progress` when reviewing earlier material. |
| **7. Course module updated after completion** | Tag stored records with `curriculumVersion` (e.g., `'2026.1'`) and `totalModules`. If new lessons/modules are added later, **existing completed module records are preserved**, while new modules appear as `not_started`, adjusting `overallCompletionPercent` transparently with a notice (*"नयाँ पाठ थपिएको छ"*). |
| **8. Learner reaches 100% Quiz/Practice but has incomplete Apply** | Module stays `in_progress` at **`80%`** (`4/5` stages); `completedModules` does not count it, and level status cannot become `'completed'` until the explicit `Apply` task/checklist is submitted. |

---

## 10. Security and Privacy Considerations

Grounded in `firebase-integration-rpc` security standards and existing `firestore.rules`:
1. **Strict Owner & Verification Gating**: Every Firestore read/write under `/users/{userId}/enrollments/{levelId}/moduleProgress/{moduleId}` must require `isValidId(userId) && isOwner(userId)` (`request.auth != null && request.auth.token.email_verified == true && request.auth.uid == userId`) plus `exists(/databases/$(database)/documents/users/$(userId))`.
2. **Strict Schema & Size Enforcement**: Rules must enforce `keys().hasOnly(...)`, exact type checks, `applySummary.size() <= 500`, `learnLessonIds.size() <= 20`, and `moduleId` regex validation—preventing oversized payloads or arbitrary field injection.
3. **Anti-Tampering / Monotonic Integrity**: Rules should validate `status` consistency against completed stage counts (e.g., `status == 'completed'` only when all 5 stages are true), and preserve `createdAt == existing().createdAt` and `updatedAt == request.time`.
4. **PII & Reflection Privacy**: `applySummary` and `savedNotes` are strictly private (`allow list: if false` on `/users`, owner-only `get/list` on subcollections). UI must remind learners not to enter sensitive student/personal IDs or passwords.
5. **Client-Side Auth Boundary**: Guest IndexedDB data (`__guest__`) is never trusted as authenticated identity and never auto-migrated across UIDs on shared/public computers.
6. **Firestore Quota Efficiency**: Load `enrollments` and `moduleProgress` via bounded one-time `getDocs` (e.g., `limit(25)`) on auth/level load rather than per-lesson `onSnapshot` listeners; debounce/submit writes explicitly rather than writing on keystrokes.

---

## 11. Proposed Implementation Phases for Step 08

- **Phase 08-02 — Local Progress Engine & IndexedDB v3 Migration**:
  - Implement pure progress calculation engine (`progressEngine.ts`) + unit tests covering stage/module/level formulas, retry idempotency, Apply gating, and guest isolation.
  - Add additive IndexedDB v3 stores (`moduleProgress`, `learnerResume`) preserving all v1/v2 data (`practiceAttempts`, `quizAttempts`, `syncQueue`).
  - Persist guest Practice attempts locally under `__guest__` (`syncStatus: 'local_only'`).
- **Phase 08-03 — Course Player Stage Rules & Explicit Apply UX**:
  - Upgrade `CoursePlayer` with per-lesson *"मैले यो पाठ बुझेँ"* (`Learn`), explicit `Watch` confirmation, module-scoped `Practice` confirmation, module `Apply` submission (+ Advanced Module 08 Capstone checklist), Completed Module summary card, and `lastVisited` resume tracking.
  - Remove unvalidated direct `toggleMethodStep` buttons from `Dashboard`, `LevelModal`, and `CoursePlayer` stepper.
- **Phase 08-04 — Learner Dashboard Progress & Continue Learning UX**:
  - Upgrade `LearnerDashboard` with real module-level progress cards, 5-stage indicators, `अध्ययन जारी राख्नुहोस्` deep-linking (`#course/<levelId>/<lastLessonId>`), and honest offline/pending-sync badges.
- **Phase 08-05 — Firestore Schema, Security Rules & Controlled Cloud Sync (Separate Owner Gate)**:
  - Update `firebase-blueprint.json` + `proposed/firestore.rules` → audit & deploy `firestore.rules` (`DeployRules`).
  - Enable controlled sync transport for signed-in verified users (`moduleProgress` + `practiceAttempts` + `quiz` test-completion flag) with `SyncManager` retry/error handling.

---

## 12. Risks, Assumptions & Unresolved Owner Decisions

### Key Risks & Assumptions
- **Advanced Quiz Coverage Gap**: Modules 05, 06, and 08 of `advanced` currently have **0 dedicated quiz questions** in `quizPrototypeData.ts`, and `QuizPrototypeWorkspace` currently executes all 5 level questions rather than module-filtered questions. Until per-module approved questions exist, module-level `Test` completion cannot rely solely on module-filtered questions without a fallback policy.
- **Shared/Public Devices**: Local guest IndexedDB data stays on the browser until cleared; strict UID separation protects signed-in accounts, while shared-device guidance should advise using private/incognito sessions or signing in.
- **Legacy `completedSteps` Transition**: Existing signed-in learners who previously clicked all 5 checkboxes on the Dashboard without finishing all modules will see their legacy level `status: 'completed'` preserved or reconciled depending on the owner's transition preference.

### Unresolved Owner Decisions Needed Before Phase 08-02
1. **Advanced Modules 05, 06, 08 Quiz Rule**: Should Step 08 (a) add human-reviewed questions for Modules 05, 06, and 08 first, or (b) allow the level-wide approved quiz set to satisfy `Test` for modules without dedicated module questions (transparently labeled)?
2. **Practice Requirement in Advanced Modules (5 Activities/Module)**: Should a module's `Practice` stage require **all 5/5** lesson activities in that module (recommended for strict mastery) or **>= 1/5**?
3. **Legacy Progress Reconciliation**: For existing signed-in users who already have `completedSteps` in Firestore from earlier manual clicks, should Step 08 preserve their existing `status: 'completed'` as legacy-grandfathered, or require module-level completion going forward?
4. **Cloud Sync Timing**: Should Phase 08-02 through 08-04 proceed offline-first with IndexedDB while Firestore rules/blueprint changes wait for Phase 08-05 owner review, or should the new Firestore schema (`moduleProgress` subcollection) be approved upfront?
