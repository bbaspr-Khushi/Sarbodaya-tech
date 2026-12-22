# Firebase Security Audit Report — Sarbodaya Tech – Ai Sikau

**Date:** 2026-12-17  
**Firebase Project ID:** `modern-pier-rc43l`  
**Firestore Database ID:** `ai-studio-29bddaaa-0092-4f29-913d-7b401b2e6b49`  
**Production Rules Status:** Unchanged (`firestore.rules` is identical to `firestore.rules.backup`). No rules have been deployed and no live Firebase data has been modified.

---

## 1. Files Inspected
- `firestore.rules` (currently active/deployed baseline) & `firestore.rules.backup`
- `proposed/firestore.rules` (staged hardened ruleset)
- `firebase.json`, `firebase-blueprint.json`, `firebase-applet-config.json`
- `package.json` & `eslint.config.mjs`
- `src/lib/firebase.ts`
- `src/contexts/AuthContext.tsx`
- `src/lib/firestoreError.ts` & `src/components/ErrorBoundary.tsx`
- `src/data/platformContent.ts`
- `src/App.tsx`, `src/components/Navbar.tsx`, `src/components/AudienceSection.tsx`, `src/components/LearningLevelsSection.tsx`, `src/components/LearningMethodSection.tsx`, `src/components/LevelModal.tsx`, `src/components/CtaAndContactSection.tsx`
- `tests/firestore.security.test.ts`, `firestore.rules.test.ts`, `security_spec.md`

---

## 2. Actual Firestore Data Structure & Query Patterns

1. **`/users/{userId}` (Learner Profile)**
   - **Fields:** `uid` (string), `displayName` (string, 1–80), optional `photoURL` (string, `<= 500`), `learnerGroup` (`students | teachers | entrepreneurs | professionals | community`), `activeLevel` (`basic | intermediate | advanced`), `createdAt` (timestamp), `updatedAt` (timestamp).
   - **Client operations (`src/contexts/AuthContext.tsx`):** `getDoc(doc(db, 'users', uid))`, `setDoc`, `updateDoc`. No collection `list` query is used.
2. **`/users/{userId}/enrollments/{levelId}` (Enrollment, 5-Stage Progress, & Personal Notes)**
   - **Note on data placement:** Personal study notes are stored as an optional `savedNotes` string field (`<= 500` chars) directly on each `/users/{userId}/enrollments/{levelId}` document—there is no separate `notes` collection or subcollection.
   - **Fields:** `userId` (string), `levelId` (`basic | intermediate | advanced`), `status` (`enrolled | in_progress | completed`), `completedSteps` (list of `['learn', 'watch', 'practice', 'test', 'apply']`), optional `savedNotes` (string, `<= 500`), `createdAt` (timestamp), `updatedAt` (timestamp).
   - **Client operations (`src/contexts/AuthContext.tsx`):** `query(collection(db, 'users', uid, 'enrollments'), where('userId', '==', uid), limit(10))`, `setDoc`, `updateDoc`.
3. **`/contactInquiries/{inquiryId}` (Training Inquiries)**
   - **Fields:** `userId` (string), `senderName` (string, 2–80), `audienceRole` (learner group), `interestedLevel` (level ID), `trainingMode` (`online | offline | hybrid`), `message` (string, 10–800), `createdAt` (timestamp).
   - **Client operations (`src/contexts/AuthContext.tsx`):** `query(collection(db, 'contactInquiries'), where('userId', '==', uid), limit(15))`, `addDoc`. No `updateDoc` or `deleteDoc` operations exist.
4. **`/admins/{adminId}` (Staged in `proposed/firestore.rules` only)**
   - Client-locked (`allow read, write: if false;`); not used by client SDK.
5. **Startup Connectivity Check (`src/lib/firebase.ts`)**
   - `getDocFromServer(doc(db, 'test', 'connection'))` intentionally hits default-deny and only logs offline errors.

---

## 3. Current Security Rule Assessment (`firestore.rules` vs `proposed/firestore.rules`)

| Check | `firestore.rules` (Current Production Baseline) | `proposed/firestore.rules` (Staged) | Classification |
|---|---|---|---|
| Static ESLint (`@firebase/eslint-plugin-security-rules`) | Passes (`0` errors) | Passes (`0` errors) | Verified by executed test (`npx eslint`) |
| Default-deny catch-all (`/{document=**}`) | Present (`allow read, write: if false;`) | Present (`allow read, write: if false;`) | Verified by code inspection |
| Authentication & `email_verified == true` | Enforced on all reads/writes | Enforced on all reads/writes | Verified by code inspection |
| Duplicate `completedSteps` prevention | **Missing** (`['learn','learn',...]` allowed) | **Enforced** (`toSet().size() == size()`) | Verified by code inspection |
| 5 distinct steps required for `'completed'` | **Missing** (`status: 'completed'` allowed with 0–1 steps) | **Enforced** (`isValidStatusForSteps`) | Verified by code inspection |
| State-transition guards (`enrolled -> completed`, etc.) | **Missing** (allows direct `enrolled -> completed`) | **Enforced** (blocks shortcut & non-empty downgrade) | Verified by code inspection |
| Non-blank / trimmed string validation | **Missing** (allows `'   '`, `'hi        '`) | **Enforced** (`isNonBlankString` with `.trim()`) | Verified by code inspection |
| Safe `https://` `photoURL` validation | **Missing** (accepts `javascript:` / `http://`) | **Enforced** (`isValidHttpsUrl`) | Verified by code inspection |
| Admin registry & inquiry review isolation | **Missing** (no admin read path) | **Enforced** (`/admins/{id}` locked; `isAdmin()` read-only on `contactInquiries`) | Verified by code inspection |

---

## 4. Comparison with the Security Specification

- **A. Identity Ownership (`/users/{userId}`):**
  - *Compliant in both `firestore.rules` & `proposed/firestore.rules`*: Owner-only `get`, disabled `list`, `email_verified == true`, `uid == userId == request.auth.uid`, immutable `uid` & `createdAt`, `hasAll`/`hasOnly` keys blocking `role` or `isAdmin`.
  - *Gap in `firestore.rules`*: Blank `displayName` and unsafe `photoURL` schemes accepted; fixed in `proposed/firestore.rules`.
- **B. Enrollment Relational Integrity (`/users/{userId}/enrollments/{levelId}`):**
  - *Compliant in both*: Verified ownership, `exists(/databases/$(database)/documents/users/$(userId))`, `levelId` restricted to `['basic', 'intermediate', 'advanced']` matching document ID, strict key/type checks.
- **C. Bounded Learning Steps:**
  - *Gap in `firestore.rules`*: Enforces list type, `<= 5` length, and stage allowlist, **but fails** duplicate-step rejection, 5-distinct-stage `'completed'` requirement, and state-transition checks.
  - *Compliant in `proposed/firestore.rules`*: Enforces all requirements (`toSet().size() == size()`, `isValidStatusForSteps`, transition guards).
- **D. Terminal State Locking:**
  - *Compliant in both*: Once `existing().status == 'completed'`, `status` (`'completed'`) and `completedSteps` (`== existing().completedSteps`) are locked; only `savedNotes` and `updatedAt` may update.
- **E. Contact Inquiry Isolation (`/contactInquiries/{inquiryId}`):**
  - *Compliant in both*: Verified user `create` with `userId == request.auth.uid`, owner-scoped `get`/`list` (`existing().userId == request.auth.uid`), immutable (`allow update, delete: if false;`), compatible with client `where('userId', '==', uid)` query. `proposed/firestore.rules` adds `|| isAdmin()` read access backed by client-locked `/admins/{uid}`.
- **F. Temporal Integrity:**
  - *Compliant in both*: `createdAt == request.time` and `updatedAt == request.time` on creation; `createdAt == existing().createdAt` and `updatedAt == request.time` on update; arbitrary/historical timestamps rejected.

---

## 5. Automated Security Test Results (All 24 Scenarios)

- **Emulator Execution Status:** **NOT RUN** — `java -version` returned `java: not found`. Although `firebase` CLI (`15.39.0`) and `@firebase/rules-unit-testing` (`6.0.0`) are installed, the Firebase Firestore Local Emulator Suite requires a Java runtime (Java 11+). Therefore, **0 emulator tests were executed**, and all 24 runtime scenarios below are **Not verified (runtime emulator)** until executed with Java installed.
- **Static Verification Executed:**
  - `npx eslint firestore.rules proposed/firestore.rules` — **Passed** (0 errors/warnings)
  - `npm run lint` (`tsc --noEmit`) — **Passed** (0 errors across `src/` and `tests/firestore.security.test.ts`)
  - `npm run build` (`vite build`) — **Passed**
  - `diff -s firestore.rules firestore.rules.backup` — **Passed** (identical)

| # | Scenario (`tests/firestore.security.test.ts`) | Expected | `firestore.rules` Assessment | `proposed/firestore.rules` Assessment | Execution Status |
|---|---|---|---|---|---|
| 1 | Cross-user profile write (`setDoc` / `updateDoc`) | `PERMISSION_DENIED` | Blocked by `isOwner(userId)` (inspection) | Blocked by `isOwner(userId)` (inspection) | Not verified (Emulator NOT RUN) |
| 2 | Shadow field injection (`isAdmin: true`) | `PERMISSION_DENIED` | Blocked by `keys().hasOnly(...)` (inspection) | Blocked by `keys().hasOnly(...)` (inspection) | Not verified (Emulator NOT RUN) |
| 3 | Unverified email creates profile (`email_verified: false`) | `PERMISSION_DENIED` | Blocked by `isVerifiedUser()` (inspection) | Blocked by `isVerifiedUser()` (inspection) | Not verified (Emulator NOT RUN) |
| 4 | Invalid document ID (`bad$id!`, length > 128) | `PERMISSION_DENIED` | Blocked by `isValidId()` (inspection) | Blocked by `isValidId()` (inspection) | Not verified (Emulator NOT RUN) |
| 5 | Orphaned enrollment without parent profile | `PERMISSION_DENIED` | Blocked by `exists(/users/{userId})` (inspection) | Blocked by `exists(/users/{userId})` (inspection) | Not verified (Emulator NOT RUN) |
| 6 | Level ID mismatch (path `basic`, data `advanced`) | `PERMISSION_DENIED` | Blocked by `data.levelId == levelId` (inspection) | Blocked by `data.levelId == levelId` (inspection) | Not verified (Emulator NOT RUN) |
| 7 | Unbounded `completedSteps` (> 5 elements) | `PERMISSION_DENIED` | Blocked by `size() <= 5` (inspection) | Blocked by `size() <= 5` (inspection) | Not verified (Emulator NOT RUN) |
| 8 | Invalid step (`'hacked_step'`) | `PERMISSION_DENIED` | Blocked by `hasOnly([...])` (inspection) | Blocked by `hasOnly([...])` (inspection) | Not verified (Emulator NOT RUN) |
| 9 | Historical timestamp spoofing (`createdAt`) | `PERMISSION_DENIED` | Blocked by `== request.time` (inspection) | Blocked by `== request.time` (inspection) | Not verified (Emulator NOT RUN) |
| 10 | Immutable `uid` / `createdAt` tampering on update | `PERMISSION_DENIED` | Blocked by `== existing()` & `affectedKeys` (inspection) | Blocked by `== existing()` & `affectedKeys` (inspection) | Not verified (Emulator NOT RUN) |
| 11 | Terminal state bypass (`completed` -> `enrolled` / `in_progress`) | `PERMISSION_DENIED` | Blocked by `existing().status == 'completed'` branch (inspection) | Blocked by `existing().status == 'completed'` branch (inspection) | Not verified (Emulator NOT RUN) |
| 12 | Inquiry scraping (unfiltered `list` on `contactInquiries`) | `PERMISSION_DENIED` | Blocked by `existing().userId == request.auth.uid` (inspection) | Blocked by `existing().userId == request.auth.uid` (admins exempt) (inspection) | Not verified (Emulator NOT RUN) |
| 13 | Duplicate progress steps (`['learn','learn',...]`) | `PERMISSION_DENIED` | **FAIL (Gap in `firestore.rules`)** (inspection) | Blocked by `toSet().size() == size()` (inspection) | Not verified (Emulator NOT RUN) |
| 14 | Premature `'completed'` status (`['learn']`) | `PERMISSION_DENIED` | **FAIL (Gap in `firestore.rules`)** (inspection) | Blocked by `isValidStatusForSteps` (inspection) | Not verified (Emulator NOT RUN) |
| 15 | Valid completion with all 5 distinct steps | `ALLOW` | Allowed (inspection) | Allowed from `'in_progress'` (inspection) | Not verified (Emulator NOT RUN) |
| 16 | User A reading User B's private profile | `PERMISSION_DENIED` | Blocked by `isOwner(userId)` (inspection) | Blocked by `isOwner(userId)` (inspection) | Not verified (Emulator NOT RUN) |
| 17 | User A updating User B's enrollment | `PERMISSION_DENIED` | Blocked by `isOwner(userId)` (inspection) | Blocked by `isOwner(userId)` (inspection) | Not verified (Emulator NOT RUN) |
| 18 | User B reading User A's inquiry | `PERMISSION_DENIED` | Blocked by `existing().userId == uid` (inspection) | Blocked by `existing().userId == uid` (inspection) | Not verified (Emulator NOT RUN) |
| 19 | Inquiry `update` and `delete` attempts | `PERMISSION_DENIED` | Blocked by `allow update, delete: if false;` (inspection) | Blocked by `allow update, delete: if false;` (inspection) | Not verified (Emulator NOT RUN) |
| 20 | Unauthorized admin privilege assignment (`role`, `isAdmin`, `/admins`) | `PERMISSION_DENIED` | Blocked by `hasOnly` + default-deny (inspection) | Blocked by `hasOnly` + `/admins` locked (inspection) | Not verified (Emulator NOT RUN) |
| 21 | Blank/padded `displayName` or inquiry `message` | `PERMISSION_DENIED` | **FAIL (Gap in `firestore.rules`)** (inspection) | Blocked by `isNonBlankString` (inspection) | Not verified (Emulator NOT RUN) |
| 22 | Unsafe `photoURL` (`javascript:`, `http://`, `https://   `) | `PERMISSION_DENIED` | **FAIL (Gap in `firestore.rules`)** (inspection) | Blocked by `isValidHttpsUrl` (inspection) | Not verified (Emulator NOT RUN) |
| 23 | Invalid `status` (`'hacked_status'`) & unexpected fields | `PERMISSION_DENIED` | Blocked by `isValidEnrollmentStatus` & `hasOnly` (inspection) | Blocked by `isValidEnrollmentStatus` & `hasOnly` (inspection) | Not verified (Emulator NOT RUN) |
| 24 | Notes access & modification after completion (`savedNotes`) | Owner-only post-completion edits allowed; cross-user / >500 chars / state changes denied | Owner-only `savedNotes` edits allowed after completion; `status`/`completedSteps` locked (inspection) | Same + `savedNotes` `<= 500` preserved; cross-user & status changes denied (inspection) | Not verified (Emulator NOT RUN) |

**Reproducible Emulator Command (Requires Java 11+):**
```bash
npx firebase emulators:exec --only firestore --project ai-sikau-security-test "npx tsx --test tests/firestore.security.test.ts"
# To test against currently deployed baseline rules:
FIRESTORE_RULES_PATH=firestore.rules npx firebase emulators:exec --only firestore --project ai-sikau-security-test "npx tsx --test tests/firestore.security.test.ts"
```

---

## 6. Findings by Severity

- **Critical:** None identified (`Verified by code inspection`; runtime behavior `Not verified` pending emulator execution).
- **High:** None identified (`Verified by code inspection`; runtime behavior `Not verified` pending emulator execution).
- **Medium:**
  1. **Duplicate Steps, Premature Completion, and State Shortcutting in `firestore.rules`** (`firestore.rules:81-84, 154-157`) — `Verified by code inspection` (remediation staged in `proposed/firestore.rules`, `Not verified` in emulator).
  2. **Blank/Whitespace-Padded Text & Unsafe `photoURL` Schemes in `firestore.rules`** (`firestore.rules:59-62, 98-106`) — `Verified by code inspection` (client guard applied in `AuthContext.tsx`, rule guard staged in `proposed/firestore.rules`, `Not verified` in emulator).
- **Low:**
  3. **No Staff Read Path for `contactInquiries`** (`firestore.rules:164-174`) — `Verified by code inspection` (client-locked `/admins/{uid}` + `isAdmin()` staged in `proposed/firestore.rules`, `Requires manual review` for admin UID provisioning).
  4. **No Rate Limiting on `contactInquiries` Submissions** — `Verified by code inspection` (`Requires manual review`; Firestore rules cannot rate-limit repeated valid document creates per day).
  5. **Test Coverage & Emulator Execution Gap in Sandbox** — `Verified by executed test` (`java: not found` prevented running `tests/firestore.security.test.ts` here).

---

## 7. Recommended Fixes
1. Review and approve promoting `proposed/firestore.rules` to `firestore.rules` after running the emulator suite on a machine or CI runner with Java 11+.
2. Populate `/admins/{uid}` only via Firebase Console or a trusted Admin SDK script for authorized Sarbodaya Tech staff accounts.
3. Consider adding App Check and/or a Cloud Function endpoint with rate limiting if `contactInquiries` experiences automated spam.

---

## 8. Existing Application Compatibility Risks
- **Profiles with non-HTTPS `photoURL`:** Any existing profile containing `http://` or malformed `photoURL` will fail updates unless `photoURL` is updated or omitted (`Verified by code inspection`).
- **Whitespace-only / Short Padded Inputs:** Blank `displayName`, `senderName` (< 2 trimmed chars), or `message` (< 10 trimmed chars) are rejected (`Verified by code inspection`).
- **Test 24 (`savedNotes`) Behavior:** `savedNotes` lives on `/users/{userId}/enrollments/{levelId}` and remains editable by the owner after `status == 'completed'` while `status` and `completedSteps` are locked (`LevelModal.tsx` and `AuthContext.tsx` rely on this behavior; `proposed/firestore.rules` preserves it). `Requires manual review` if you ever want notes frozen upon course completion.
- **Direct `enrolled` to `completed` Update Blocked:** `AuthContext.tsx` (`toggleMethodStep`) always increments one step at a time through `'in_progress'`, so normal UI flows are unaffected, though legacy corrupted docs with duplicate steps or `completed` status with `< 5` steps would fail future updates until repaired (`Verified by code inspection`).

---

## 9. Production Deployment Checklist
- [ ] Install Java 11+ locally or in CI and execute `npx firebase emulators:exec --only firestore --project ai-sikau-security-test "npx tsx --test tests/firestore.security.test.ts"` — confirm **all tests pass**.
- [ ] Review `proposed/firestore.rules` diff against `firestore.rules` and confirm `savedNotes` post-completion edit policy meets product intent.
- [ ] Obtain explicit project-owner approval, then run:
  ```bash
  cp proposed/firestore.rules firestore.rules
  npx eslint firestore.rules
  npx firebase deploy --only firestore:rules --project modern-pier-rc43l
  ```
- [ ] Optionally register authorized staff UIDs in `/admins/{uid}` via Firebase Console.
- [ ] Smoke-test Google Sign-In, profile preference updates, `Learn → Watch → Practice → Test → Apply` completion, study notes saving, and inquiry submission against production.
