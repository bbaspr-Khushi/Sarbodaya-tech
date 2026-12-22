# STEP 07D — Implementation Report: Typography & Visual Design System Upgrade

**Platform:** Sarbodaya Tech – Ai Sikau (`AI सिकौँ, बुझौँ र प्रयोग गरौँ`)  
**Scope:** Complete website typography & light-surface visual design system upgrade (without altering functionality, routes, Firebase Auth/Firestore, `firestore.rules`, IndexedDB, Quiz/Practice engines, PWA config, or course curriculum).

---

## 1. Typography System Architecture

### Font Loading (`/index.html`)
Google Fonts are loaded with `display=swap`:
- **`Mukta`** (weights `500`, `600`, `700`) — Primary Nepali & bilingual heading/display font (`--font-display`)
- **`Noto Sans Devanagari`** (weights `400`, `500`, `600`, `700`) — Primary body font (`--font-sans`)
- **`Inter`** (weights `400`, `500`, `600`, `700`) — Secondary Latin/English fallback

### Design Tokens & Base Typographic Rules (`/src/index.css`)
- `--font-display`: `'Mukta', 'Noto Sans Devanagari', 'Inter', system-ui, sans-serif`
- `--font-sans`: `'Noto Sans Devanagari', 'Inter', 'Mukta', system-ui, sans-serif`
- Base heading hierarchy in `@layer base`:
  - `h1`: `Mukta`, weight `700` (Bold), `line-height: 1.26`
  - `h2`: `Mukta`, weight `600` (SemiBold), `line-height: 1.32`
  - `h3`: `Mukta`, weight `500` (Medium), `line-height: 1.38`
- Body & paragraph readability:
  - Default `body`: `Noto Sans Devanagari`, `#1E293B` on `#F7F9FC`, `-webkit-font-smoothing: antialiased`
  - `p`: `line-height: 1.7`
- Nepali Devanagari matra & vertical metric protection:
  - `input`, `select`, `textarea`: `line-height: 1.55`
  - Truncated Nepali headings/labels use vertical padding (`py-0.5`) so upper/lower matras (`ि`, `ी`, `ु`, `ू`, `े`, `ै`, `ो`, `ौ`) are never clipped.
  - Bilingual action buttons use `sm:whitespace-nowrap` with generous vertical height (`min-h-[40px..52px]`), and scores/counters/dates use `tabular-nums`.

---

## 2. Color & Surface System

Defined in `/src/index.css` (`:root` and `@theme`) and applied across all screens:

| Role | Token / Hex | Usage |
| :--- | :--- | :--- |
| Primary Brand Navy | `#142B4A` | Headings, high-contrast dark banners, primary footer, saffron button text |
| Secondary Education Teal | `#0F766E` | Primary actions, active tabs/nav states, interactive focus rings (`:focus-visible`), learning indicators |
| Accent Warm Saffron | `#F4A62A` | Primary conversion CTAs (always paired with `#142B4A` text for accessible contrast) |
| Soft App Background | `#F7F9FC` | Page canvas across all routes |
| Card / Elevated Surface | `#FFFFFF` | Cards, panels, modals, course workspace surfaces |
| Secondary Soft Surface | `#F1F5F9` | Subtle containers, table/summary blocks, secondary pills/controls |
| Main Body Text | `#1E293B` | Primary readable text |
| Secondary Text | `#64748B` | Captions, metadata, labels |
| Borders & Hairlines | `#E2E8F0` | Card borders, dividers, table rows |
| Semantic Success | `#15803D` (`#DCFCE7` / `#BBF7D0`) | Passed checks, completed stages, valid feedback |
| Semantic Warning | `#D97706` / `#92400E` (`#FEF3C7` / `#FDE68A`) | Offline/pending-sync notices, retry reminders |
| Semantic Error | `#DC2626` (`#FEE2E2` / `#FECACA`) | Validation errors, rejected items, failed attempts |
| Semantic Info | `#2563EB` (`#DBEAFE` / `#BFDBFE`) | Guidance banners, prototype/informational callouts |

---

## 3. Upgraded Screens & Components

- **Shell, Navigation, Status & Offline Fallback**:
  - `/index.html`, `/src/index.css`, `/public/offline.html`
  - `/src/App.tsx`, `/src/components/Navbar.tsx`, `/src/components/Footer.tsx`
  - `/src/components/pwa/NetworkStatusBar.tsx`, `/src/components/pwa/PWAInstallButton.tsx`
  - `/src/components/ErrorBoundary.tsx`, `/src/components/ResilientImage.tsx`
- **Public Landing Sections & Modals**:
  - `/src/components/HeroSection.tsx`
  - `/src/components/AboutSection.tsx`
  - `/src/components/LearningLevelsSection.tsx`
  - `/src/components/AudienceSection.tsx`
  - `/src/components/LearningMethodSection.tsx`
  - `/src/components/WhyAiSikauSection.tsx`
  - `/src/components/CtaAndContactSection.tsx`
  - `/src/components/LevelModal.tsx`
  - `/src/components/LegalModal.tsx`
- **Learner Dashboard & Course Player**:
  - `/src/components/LearnerDashboard.tsx` (Overview, Learning, Notes, Inquiries, and Profile tabs; loading/auth-guard/error states; KPI summaries; 5-stage progress controls)
  - `/src/components/CoursePlayer.tsx` (Desktop two-column player + mobile drawer, 5-stage Learn → Watch → Practice → Test → Apply stepper, Practice `ActivityRunner`, Quiz entry cards, study notes)
- **Practice Lab Workspace & Activity Types**:
  - `/src/components/PracticeWorkspace.tsx`
  - `/src/components/practice/ActivityRunner.tsx`
  - `/src/components/practice/ActivityFeedbackPanel.tsx`
  - `/src/components/practice/SyncStatusIndicator.tsx`
  - `/src/components/practice/PromptWritingActivity.tsx`
  - `/src/components/practice/ScenarioActivity.tsx`
  - `/src/components/practice/ShortAnswerActivity.tsx`
  - `/src/components/practice/DocumentTaskActivity.tsx`
  - `/src/components/practice/WorkflowOrderActivity.tsx`
  - `/src/components/practice/ReflectionActivity.tsx`
- **Quiz & Reviewer Prototype Workspaces**:
  - `/src/components/quiz/QuizPrototypeWorkspace.tsx` (Overview, Quiz Taking, 5-metric Result screen, Answer Review, Attempt History, Offline/Sync UX simulator, Submit confirmation modal)
  - `/src/components/quiz/ReviewerPrototypeWorkspace.tsx` (Draft Review workspace, non-privileged prototype banner, inline draft editor, Approve/Reject/Save Draft actions, Approved Question Bank search & filters)

---

## 4. Preserved Core Systems (Unchanged)

The following business logic, security, storage, and curriculum modules were explicitly preserved untouched:
- Firebase Authentication & Cloud Firestore integration (`/src/contexts/AuthContext.tsx`, `/src/lib/firebase.ts`)
- Production Firestore security rules (`/firestore.rules` confirmed identical to `/firestore.rules.backup`)
- Hybrid offline-first IndexedDB storage & sync manager (`/src/lib/localDb.ts`, `/src/lib/syncManager.ts`, `/src/lib/practiceStorage.ts`)
- Quiz scoring, attempt limits, and IndexedDB persistence adapter (`/src/lib/quiz/quizEngine.ts`, `/src/lib/quiz/quizAttemptAdapter.ts`)
- Essential Offline PWA policy & Vite PWA build configuration (`/src/lib/pwaPolicy.ts`, `/vite.config.ts`)
- Curriculum content & practice/quiz data (`/src/data/platformContent.ts`, `/src/data/practiceActivities.ts`, `/src/data/quizPrototypeFixtures.ts`)
- Hash routing structure (`#course/*`, `#practice/*`, `#quiz/*`, `#dashboard`, `#reviewer-preview`)

---

## 5. Verification Results

### Static Audit & Rules Parity
- **Dark-theme / leftover accent audit** (`grep -rnIE '#080E1C|#0F192E|#0B1324|#101B33|#152442|#172849|cyan-|slate-950|border-l-4' src`):
  - Only `/src/lib/pwaPolicy.ts` matched (`#080E1C` manifest constants intentionally preserved for `tests/pwa.test.ts` parity). Zero UI component remnants remain.
- **Firestore rules parity** (`diff -s firestore.rules firestore.rules.backup`):
  - `Files firestore.rules and firestore.rules.backup are identical`
- **Rules ESLint** (`npx eslint firestore.rules proposed/firestore.rules`): Passed (`exit 0`).

### TypeScript & Production Build
- **TypeScript typecheck** (`npx tsc --noEmit`): Passed (`exit 0`).
- **Vite production build + PWA generation** (`npm run build`): Passed (`vite v8.4.4`, 1,727 modules transformed, `dist/manifest.webmanifest` + `dist/sw.js` generated with 12 precache entries).

### Automated Test Suites (`npx tsx --test`)
- `tests/hybridStorage.test.ts` — 3/3 passed
- `tests/practice.system.test.ts` — 4/4 passed
- `tests/pwa.test.ts` — 4/4 passed
- `tests/quizEngine.test.ts` — 5/5 passed
- `tests/quizPersistence.test.ts` — 5/5 passed
- `tests/quizPrototype.test.ts` — 3/3 passed
- **Total executed tests:** `24/24` passed (`0` failed).

### Server Health & Visual Inspection Note
- Local dev server reachability check (`curl -s -o /dev/null -w "HTTP %{http_code}\n" http://127.0.0.1:3000`): Returned `HTTP 200`.
- **Visual/Browser Inspection Note:** Interactive headless browser screenshot/DOM rendering across breakpoints was not executed in this CLI sandbox; visual polish and responsive layout consistency should be visually verified by the owner in the preview UI.
