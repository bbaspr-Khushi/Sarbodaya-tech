# Ai Sikau — Step 08-03 Implementation Report
## Course Player Stage Rules & Explicit Apply UX

**Platform:** Sarbodaya Tech – Ai Sikau (`AI सिकौँ, बुझौँ र प्रयोग गरौँ`)  
**Phase:** Phase 02 — Learner Experience (Step 08-03)  
**Scope:** Course Player Stage-Specific Rules (`Learn → Watch → Practice → Test → Apply`), Module-Specific Explicit Apply UX, Learner Resume Integration, and Strict Module Quiz Gating (No Dashboard/PracticeWorkspace redesigns, No Firestore schema/rules/Cloud Sync changes)

---

## 1. Inspection Findings & Discrepancies Addressed

Before implementing Step 08-03, existing Step 08-02 files, `src/components/CoursePlayer.tsx`, `src/components/quiz/QuizPrototypeWorkspace.tsx`, and `src/hooks/usePracticeSession.ts` were inspected:

1. **Unvalidated Manual Stage Bypass in `CoursePlayer.tsx`**:
   - Previously, `CoursePlayer` read level-wide Firestore `enrollment.completedSteps` and exposed a generic manual `"यो चरण पूरा चिन्ह लगाउनुहोस्"` button calling `toggleMethodStep(level.id, activeStageMeta.id)` for any stage without stage evidence, and used `isLevelCompleted` for sidebar lesson checkmarks.
   - **Resolved**: Replaced with `useCoursePlayerProgress` + `localProgressRepository`, enforcing per-module, stage-specific rules and removing `toggleMethodStep` from `CoursePlayer.tsx`.
2. **Level-Wide Quiz Fallback for Missing Module Questions in `QuizPrototypeWorkspace.tsx`**:
   - Previously, when opened for a module lacking dedicated approved questions (`Advanced Modules 05, 06, 08`), `QuizPrototypeWorkspace` displayed an informational banner but still allowed starting/submitting the level-wide question pool under the module scope key.
   - **Resolved**: Filtered module quiz sessions (`validInitialModuleIndex !== undefined`) strictly to module-specific questions (`q.moduleIndex === validInitialModuleIndex`) and explicitly blocked execution/completion when `selectedModuleHasDedicatedQuestions` is `false`.
3. **Practice Activity Completion Race (`usePracticeSession.ts`)**:
   - `updateSubmission` returned synchronously while writing IndexedDB asynchronously (`persistPracticeSubmissionForActor`).
   - **Resolved**: Exposed `persistRevision` from `usePracticeSession` (incremented after `persistPracticeSubmissionForActor` settles) so `CoursePlayer` refreshes `localProgressRepository` module practice counts cleanly after IndexedDB persistence finishes.
4. **Practice Gating in `CoursePlayer.tsx`**:
   - Previously gated Practice confirmation on `isVerifiedSignedIn && completedActivitiesCount >= 1` (level-wide) and wrote to Firestore.
   - **Resolved**: Now works for both authenticated (`uid:<uid>`) and guest (`__guest__`) actors via IndexedDB `localProgressRepository.confirmPracticeStage`, requiring **all** mapped activities in that module (`1/1` Basic/Intermediate, `5/5` Advanced).

---

## 2. Summary of Changes

### A. Controller & Service Layer (`src/lib/progress/coursePlayerController.ts`)
- Implemented pure helpers and `createCoursePlayerService(repository)`:
  - `getModuleWatchAvailability`: inspects `mod.videoUrl` and `mod.resources` (`https:` validation); identifies `offline_workshop_demo` vs `media_online` vs `media_offline_blocked` without inventing media URLs.
  - `validateApplyFormInput`: enforces `>= 25` non-whitespace characters, rejects empty and whitespace-only strings, enforces `<= 500` total characters, requires `checklistDone`, and requires explicit `capstoneReviewConfirmed` on Capstone modules (`Advanced Module 08`) with clear Nepali error messages.
  - `getModuleApplyPrompt`: generates module-specific Nepali Apply instructions and Capstone human-review copy.
  - `resolveInitialCourseLocation`: restores `(moduleIndex, lessonId, stageId)` from `learnerResume` when `initialLessonId` is absent, while always honoring explicit deep-linked `initialLessonId` routes.
  - `getStageActionMessage`: maps `StageActionOutcome` results to Nepali status and validation notices.

### B. Course Player Progress Hook (`src/hooks/useCoursePlayerProgress.ts`)
- Waits for `authReady` before reading or saving actor-scoped IndexedDB state (`uid:<uid>` vs `__guest__`), preventing premature writes into guest scope during Firebase Auth restoration.
- Hydrates `levelSummary`, `recordsByModule`, `savedResume`, and `corruptedCount` with async race-cancellation sequence guards and exposes explicit stage actions (`confirmLearnLesson`, `confirmWatchStage`, `confirmPracticeStage`, `saveApplyStage`, `persistResume`, `refreshProgress`).
- Surfaces IndexedDB unavailable/read/write errors clearly without faking completion.

### C. Practice Hook Sync Revision (`src/hooks/usePracticeSession.ts`)
- Added `persistRevision` counter incremented after `persistPracticeSubmissionForActor` completes so `CoursePlayer` cleanly syncs module practice progress after each IndexedDB write.

### D. Module Apply Panel (`src/components/course/ModuleApplyPanel.tsx`)
- Built dedicated module-specific Apply reflection UX (`applySection`):
  - Module-specific prompt & instructions.
  - Reflection textarea with live non-whitespace character counter (`X/25+` and `Y/500`).
  - Pre-submission Preview/Review toggle (`समीक्षा/पूर्वावलोकन`) before final submit.
  - Required self-check checkbox (`applyChecklistDone`).
  - Mandatory non-auto-checked Human-Review Capstone checkbox (`capstoneReviewConfirmed`) for **Advanced Module 08**.
  - Draft save (`मस्यौदा राख्नुहोस्`) and Submit (`Apply चरण बुझाउनुहोस्`), plus post-submission read-only summary view and Edit (`सम्पादन गर्नुहोस्`) support without losing existing progress.
  - Clear Nepali validation messages and offline/local IndexedDB save status.

### E. Course Player Integration (`src/components/CoursePlayer.tsx`)
- **Learn**: Explicit `"मैले यो पाठ बुझेँ (Confirm Lesson)"` per lesson; multi-lesson modules (`5/5` in Advanced) stay `'in_progress'` until all lessons are confirmed; idempotent confirmations; sidebar lesson checkmarks reflect `learnLessonIds` rather than level completion.
- **Watch**: Honest offline workshop/demo observation activity when no remote media exists, explicit Watch confirmation button, no auto-complete on link click, and explicit offline block when remote video media is unavailable offline.
- **Practice**: Multi-activity switcher bar for multi-lesson modules (`5` mapped activities in Advanced), embedded `ActivityRunner`, and explicit Practice confirmation locked until `completedActivities === totalActivities` (`1/1` or `5/5`).
- **Test**: Live module quiz status summary (`attemptsUsed/3`, `bestScorePercent`, pass vs confirmation pending) and explicit **Blocked** state on Advanced Modules 05 (`idx 4`), 06 (`idx 5`), and 08 (`idx 7`) with zero level-wide fallback.
- **Apply & Secondary Legacy Notes**: Integrates `<ModuleApplyPanel />` at `notesSectionRef`; preserves legacy level-wide Firestore `savedNotes` in a clearly separated collapsible secondary panel (`Legacy Level Notes — मोड्युल Apply को सट्टा होइन`).
- **Stepper, Header, Banner & Resume**: Shows per-module progress (`completedStagesCount/5`, `0..100%`), celebrates completed modules (`5/5 = 100%`) with Next Incomplete Module navigation, and updates/restores `learnerResume` across lesson and stage navigation.

### F. Strict Module Quiz Gating (`src/components/quiz/QuizPrototypeWorkspace.tsx`)
- Filtered active quiz questions to `q.moduleIndex === validInitialModuleIndex` whenever a module quiz route (`#quiz/<levelId>/<moduleIndex>`) is opened, preserving level-wide quizzes when no module index is specified.
- Blocked `Start Quiz` and displayed an explicit Nepali `Module Quiz Blocked` screen when `validInitialModuleIndex !== undefined && !selectedModuleHasDedicatedQuestions` (Advanced Modules 05, 06, 08), returning learners cleanly to `Course Player`, `Reviewer UI Preview`, or level-wide overview.

---

## 3. Preserved Boundaries & Prohibitions Confirmed

- `firestore.rules` and `firestore.rules.backup` remain byte-for-byte identical (`diff -s` verified).
- `firebase-blueprint.json`, `src/lib/firebase.ts`, and `src/contexts/AuthContext.tsx` were not modified.
- `CLOUD_PRACTICE_SYNC_ENABLED` remains `false`; no new Firestore writes or Cloud Sync transport were added.
- IndexedDB `LOCAL_DB_VERSION` remains `3` with no destructive schema changes.
- `LearnerDashboard.tsx` and `PracticeWorkspace.tsx` were not redesigned.

---

## 4. Verification Results

- `npx tsc --noEmit`: Passed (0 errors).
- `npm run build`: Passed (Vite + PWA Workbox build succeeded cleanly).
- Automated tests (`npx tsx --test`):
  - `tests/coursePlayerProgress.test.ts` — **12/12 subtests passed** covering all **15** required Step 08-03 scenarios (Learn 1/1 & 5/5, Watch media/no-media/offline block, Practice 1/5 block vs 5/5, failed vs passed-unconfirmed vs confirmed Quiz, blocked Advanced Modules 05/06/08, Apply <25 chars & whitespace-only rejection, valid Apply save & edit, Advanced Module 08 Capstone review check, stage idempotency, guest vs UID isolation, offline save & IndexedDB error surfacing, `learnerResume` restore, 5/5 module completion, and `toggleMethodStep` removal).
  - Existing regression suites (`progressEngine.test.ts`, `progressStorage.test.ts`, `quizEngine.test.ts`, `quizPersistence.test.ts`, `quizPrototype.test.ts`, `hybridStorage.test.ts`, `practice.system.test.ts`, `pwa.test.ts`) — **all passed (Total: 51/51 passed, 0 failed)**.
- `diff -s firestore.rules firestore.rules.backup`: Files are identical.

### Honest Verification Scope Note
All automated behavioral and storage checks ran via Node `tsx --test` with deterministic in-memory `IDBFactory` simulations, static source checks, TypeScript compilation, and production bundling (`vite build`). **Live interactive browser DOM testing and Firebase Emulator runs were not executed in this step.**

---

## 5. Readiness for Next Step
- **Step 08-04 (Learner Dashboard Progress & Continue Learning)** can now read accurate module-by-module `moduleProgress` and `learnerResume` records produced interactively by learners inside `CoursePlayer`.
