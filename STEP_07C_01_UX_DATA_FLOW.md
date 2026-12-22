# Step 07C-01: Quiz UX & Data Flow Design Specification

**Project:** Sarbodaya Tech – Ai Sikau (`AI सिकौँ, बुझौँ र प्रयोग गरौँ`)  
**Stage:** Step 07C-01 — UX Prototype & Technical Architecture Design  
**Status:** Implemented as non-privileged UI/UX prototype only; backend AI generation, persisted scoring, Firestore schema, security rules, and Cloud Sync remain **proposed** pending project-owner approval.

---

## 1. Implementation Boundary: Implemented UI vs. Proposed Future Functionality

| Capability | Step 07C-01 (Implemented Now) | Proposed Future Steps (Step 07C-02+) |
| :--- | :--- | :--- |
| Learner Quiz Screens (5 views) | Interactive ephemeral React prototype using static bilingual fixtures (`#quiz/<levelId>`) | Dynamic loading from Approved Question Bank & persisted scoring |
| Course Player Test Stage Entry | Launch card inside Test & Summary section linking to `#quiz/<levelId>/<moduleIndex>` | Automatic completion of `test` method step upon verified pass |
| Retry Policy | Enforced in ephemeral UI prototype (`max 3 retries` per module quiz + reset control) | Server/IndexedDB-persisted attempt counter & cooldown policy |
| Offline & Pending Sync UX | Interactive UX State Simulator toolbar previewing Offline, Pending Sync, Loading, Empty, and Error states | Real IndexedDB `quizAttempts` store + Step 07A `syncQueue` integration |
| Human Reviewer Console | Non-privileged UI prototype (`#reviewer-preview`) editing ephemeral in-memory drafts | Role-gated backend/Firestore workflow with Firebase Auth custom claims |
| AI Question Generation | Documented in data flow only; zero AI API calls or keys added | Server-side Gemini Interactions API job generating structured drafts from lesson text |
| Firestore & Security Rules | **Untouched** (`firestore.rules` identical to backup; zero schema changes) | Requires explicit owner-approved schema & `firestore.rules` update |

---

## 2. Screen Inventory

### A. Learner Quiz Experience (`#quiz/<levelId>[/<moduleIndex>]`)
1. **Course Player Test Stage Card** (`CoursePlayer` → Test & Summary section)
   - Displays module summary, expected outcome, and direct launch buttons to **Quiz UX Prototype** and **Reviewer Preview**.
2. **Quiz Overview**
   - Course level (`Basic`, `Intermediate`, `Advanced`), educator audience note for Advanced, module scope, quiz title, total question count (`5`), MCQ & True/False format instructions, remaining retry indicator (`3/3`), and **Start Quiz** / **Attempt History** triggers.
3. **Quiz Taking Screen**
   - One question per view with progress bar (`Question X / 5`), question navigator grid (`1..5`), single-line metadata (`Level · Module · Type · Difficulty`), accessible MCQ (`A/B/C/D`) and True/False (`T/F`) radio cards, **Previous** / **Next** navigation, **Submit Quiz** action, and a **Confirmation Dialog** summarizing answered vs. unanswered questions before submission.
4. **Quiz Result Screen**
   - Displays total questions, correct count, incorrect/skipped count, percentage (`tabular-nums`), constructive bilingual feedback, simulated sync status notice, **Review Answers**, **Attempt History**, and **Retry** (strictly capped at 3 retries per module quiz).
5. **Answer Review Screen**
   - Displays every question with dual-coded correctness indicators (icon + text label + color), learner's selected answer, correct answer, and clear Nepali/English explanation.
6. **Attempt History Screen**
   - Lists session and sample baseline attempts with date, module title, attempt number (`#1..#3`), score/percentage, completion status, and **Pending Sync (Simulated Queue)** vs. **Local Preview Only** indicators.

### B. Human Reviewer Experience (`#reviewer-preview`)
*(Visually distinct editorial-review amber/slate styling + prominent non-privileged prototype banner)*
1. **Question Draft List**
   - Filterable list (`All`, `Draft`, `Approved`, `Rejected`) showing status, level, module/lesson reference, question type (`MCQ` / `True-False`), difficulty, and creation date.
2. **Question Review Screen**
   - Full inspection of question prompt, answer options, highlighted correct answer, explanation, source lesson reference, difficulty level, and reviewer note.
3. **Reviewer Actions Panel**
   - Interactive in-memory **Edit** form (prompt, options, correct option selector, difficulty, explanation, reviewer note), **Approve**, **Reject**, and **Save as Draft** actions.
4. **Approved Question Bank**
   - Live search input plus **Course Level**, **Module**, and **Question Type** filters with dual-coded `Approved` status indicators.

---

## 3. User Journeys

### Journey 1: Learner Completing the Test Stage
1. Learner finishes **Learn**, **Watch**, and **Practice** inside `CoursePlayer` (`#course/<levelId>`).
2. Learner selects the **Test** stage (`सारांश र मुख्य बुँदा`) and opens **Quiz UX Prototype** (`#quiz/<levelId>/<moduleIndex>`).
3. On **Quiz Overview**, learner reviews question count, instructions, and retry allowance (`3/3`), then selects **Start Quiz**.
4. Learner answers MCQ and True/False items one at a time using **Next** / **Previous** or the question navigator grid, then clicks **Submit Quiz** and confirms in the **Confirmation Dialog**.
5. On **Quiz Result**, learner reviews score summary, clicks **Review Answers** to study explanations, checks **Attempt History**, or triggers **Retry** (up to 3 attempts).

### Journey 2: Subject-Matter Reviewer Curating AI Question Drafts (UI Prototype)
1. Stakeholder or reviewer opens `#reviewer-preview` (via Course Player Test card or Footer) and sees the **Prototype Preview Only** security banner confirming no privileged access is granted.
2. Reviewer filters **Question Draft List** to `Draft`, selects an AI-generated draft (e.g., Advanced Module 02 NotebookLM or Module 03 RAG), and verifies it against the **Source Lesson Reference**.
3. Reviewer optionally clicks **Edit** to refine Nepali wording, options, or explanation, then clicks **Approve**, **Reject**, or **Save as Draft**.
4. Approved questions immediately appear in the **Approved Question Bank** tab for filtering by level, module, question type, or search text.

---

## 4. Navigation Flow

```
Home (#home)
 ├── Footer ─────────────────────────────────────┬──▶ #quiz/basic
 │                                               └──▶ #reviewer-preview
 ├── Dashboard (#dashboard)
 └── Course Player (#course/<levelId>/<lessonId>)
      ├── Practice Stage ──▶ Practice Lab (#practice/<levelId>)
      └── Test Stage ──────┬──▶ Learner Quiz (#quiz/<levelId>[/<moduleIndex>])
                           │     ├── Overview
                           │     ├── Taking ──▶ Confirmation Dialog ──▶ Result
                           │     ├── Answer Review
                           │     └── Attempt History
                           └──▶ Human Reviewer UI Prototype (#reviewer-preview)
                                 ├── Question Draft List + Review + Actions
                                 └── Approved Question Bank (Search & Filters)
```

- Unknown paths or unrecognized hash routes resolve cleanly to the in-app **Unavailable / Offline Route Fallback** screen in `App.tsx` (never crashing or showing raw browser errors).

---

## 5. Data Flow Design

### A. Content Generation, Human Review & Assessment Pipeline (Proposed Future Flow)

```
┌───────────────────────────┐
│ Existing Lesson Content   │  (COURSE_LEVELS modules, topics, objectives)
└─────────────┬─────────────┘
              │  [Future Step: Server-side AI Prompt + Lesson Context]
              ▼
┌───────────────────────────┐
│ AI Question Generation    │  (Gemini API via backend only — NO client API keys)
└─────────────┬─────────────┘
              ▼
┌───────────────────────────┐
│ Draft Questions           │  status = "draft" · sourceLessonRef · difficulty
└─────────────┬─────────────┘
              │  [Human Reviewer Console: Edit / Approve / Reject / Save Draft]
              ▼
┌───────────────────────────┐
│ Human Review              │  Authenticated reviewer role + server/rules enforcement
└─────────────┬─────────────┘
       ┌──────┴──────┐
       │ Rejected    │ Approved
       ▼             ▼
  (Archived /   ┌───────────────────────────┐
   Re-drafted)  │ Approved Question Bank    │  status = "approved" (Read-only to learners)
                └─────────────┬─────────────┘
                              │  [Fetched when online / cached selectively]
                              ▼
                ┌───────────────────────────┐
                │ Learner Quiz              │  MCQ + True/False (1 question/screen)
                └─────────────┬─────────────┘
                              │  [Confirmed Submit · Max 3 retries]
                              ▼
                ┌───────────────────────────┐
                │ Result and Feedback       │  Score, %, Explanations, Answer Review
                └─────────────┬─────────────┘
                              ▼
                ┌───────────────────────────┐
                │ Attempt History           │  Dated record + Sync Status
                └───────────────────────────┘
```

### B. Offline Quiz Attempt & Sync Pipeline (Proposed Future Flow)

```
┌───────────────────────────┐
│ Available Quiz Content    │  Approved questions cached via Essential PWA / local cache
└─────────────┬─────────────┘
              │  [Learner completes quiz while offline]
              ▼
┌───────────────────────────┐
│ Local Quiz Attempt        │  Answers + Attempt # + Timestamp captured locally
└─────────────┬─────────────┘
              ▼
┌───────────────────────────┐
│ IndexedDB                 │  Proposed UID-scoped store in aisikau_offline_db
└─────────────┬─────────────┘
              │  [Deterministic queueId prevents duplicates]
              ▼
┌───────────────────────────┐
│ Pending Sync Queue        │  Existing Step 07A syncQueue pattern ("Pending sync")
└─────────────┬─────────────┘
              │  [Connectivity restored + Cloud Quiz Sync explicitly enabled]
              ▼
┌───────────────────────────┐
│ Future Cloud Sync         │  Server/Firestore write -> "Synced" only on explicit OK
└───────────────────────────┘
```

---

## 6. Empty, Loading, Error, and Offline UX States

Every edge state is directly previewable via the **UX State Simulator Toolbar** inside `QuizPrototypeWorkspace`:
- **Loading State**: Pulsing structural skeleton matching question card geometry with clear Nepali status copy.
- **Empty State**: Displayed when a module has zero human-approved questions yet, guiding learners back or letting reviewers inspect `#reviewer-preview`.
- **Error State**: Clear `role="alert"` recovery card explaining failure without losing local state, paired with **Retry** and **Practice Lab** fallback actions.
- **Offline Local State**: Amber status banner visualizing the `Available Quiz Content → Local Quiz Attempt → IndexedDB → Pending Sync Queue → Future Cloud Sync` chain.
- **Pending Sync State**: Explicit `Pending Sync (Simulated Queue)` label on Result and Attempt History (distinct from browser `Online/Offline` state, preserving Step 07A honesty rules).

---

## 7. Mobile Responsiveness & Accessibility

- **Touch Targets**: All option buttons, question jump tiles, navigation buttons, and reviewer action controls enforce `min-h-[40px]` to `min-h-[52px]` (`>= 44px` on primary mobile actions).
- **Layout Adaptation**: Desktop `lg:grid-cols-12` two-zone split (primary stage + side navigator/draft list) stacks cleanly into single-column flow on mobile viewports without horizontal overflow.
- **Semantic Accessibility**: `role="radiogroup"` / `role="radio"` with `aria-checked`, `role="dialog"` / `aria-modal="true"` for submit confirmation, `role="tablist"` / `role="tab"` for Reviewer views, `tabular-nums` for scores and indices, and dual-coded state indicators (icon + text + color).

---

## 8. Existing Components & Infrastructure Reused

- **Design Tokens & Typography**: `src/index.css` (`#080E1C`, `Plus Jakarta Sans`, `Mukta`, `prefers-reduced-motion`).
- **Curriculum Metadata**: `COURSE_LEVELS` and `LevelId` from `src/data/platformContent.ts` (read-only reuse; Advanced educator audience notes preserved).
- **Authentication Awareness**: `useAuth()` from `src/contexts/AuthContext.tsx` (used solely to conditionally show the Dashboard return button when signed in; zero auth modifications).
- **App Shell & Routing**: `Navbar`, `NetworkStatusBar`, `Footer`, and `App.tsx` hash router.
- **Step 07A & 07B Compatibility**: Coexists cleanly with `localDb.ts`, `syncManager.ts`, and `vite-plugin-pwa` Service Worker without modifying IndexedDB schemas or cache policies.

---

## 9. Proposed Future Integration Points & Technical Dependencies

- **Backend AI Question Generator (Future)**: Server-side `/api/*` endpoint using `@google/genai` (server environment key only) to generate structured JSON drafts grounded in `COURSE_LEVELS` content.
- **Firestore Collections (Proposed — Not Created)**:
  - `questionDrafts/{draftId}` (reviewer/admin restricted)
  - `approvedQuestions/{questionId}` (read-only to authenticated learners; write-restricted to approved reviewers)
  - `users/{uid}/quizAttempts/{attemptId}` (strict owner-only access matching `users/{uid}/enrollments`)
- **IndexedDB Extension (Proposed — Not Modified)**: Version bump (`LOCAL_DB_VERSION = 2`) in `localDb.ts` adding a UID-scoped `quizAttempts` store and extending `SyncQueueItem['recordType']` to include `'quiz_attempt'`.
- **Technical Dependencies**: No new npm packages required for Step 07C-01; future steps rely on existing `firebase`, `@google/genai` (server-side), and `vite-plugin-pwa`.

---

## 10. Decisions Still Requiring Project-Owner Approval (Before Step 07C-02)

1. **Passing Threshold & `test` Stage Auto-Completion**: Should scoring e.g. `>= 70%` or `>= 80%` automatically mark the `test` step completed in `users/{uid}/enrollments/{levelId}`, or require explicit confirmation like Practice?
2. **Reviewer Authorization Model**: Will human reviewers be authenticated via Firebase Auth custom claims (`role: 'reviewer'`), an allowlisted UID document collection, or a separate admin backend?
3. **Quiz Sync & Rules Activation**: Formal approval of Firestore collection schemas and updated `firestore.rules` for `questionDrafts`, `approvedQuestions`, and `quizAttempts` (plus Practice `practiceAttempts` sync if bundled).
4. **Offline Quiz Question Availability Policy**: Under Policy A (Essential Offline), should approved questions for the learner's enrolled level be cached in IndexedDB after first load, or require online fetch before starting a quiz?
5. **Retry Reset / Cooldown Policy**: After exhausting all 3 retries per module quiz, should learners unlock additional retries after completing a Practice activity or after a time cooldown?
