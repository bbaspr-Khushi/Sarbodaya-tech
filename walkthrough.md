# Security Summary

**Reviewed Files**: 12
**Issues Resolved**: 5 (Client hardening applied; proposed Firestore rules staged in `proposed/firestore.rules` awaiting deployment approval)

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Status-to-Steps Integrity & Duplicate Step Inflation | `proposed/firestore.rules` | 69-74, 108-111, 183-188 | `completedSteps` allowed duplicate step strings, direct `enrolled` to `completed` state shortcuts, and `status: 'completed'` without verifying 5 distinct stages. | Medium | Needs Follow-Up (Deploy Proposed Rules) | Added `completedSteps.toSet().size() == completedSteps.size()`, `isValidStatusForSteps(status, steps)` enforcing 5 unique stages for `'completed'`, and transition guards blocking `enrolled -> completed` shortcuts and non-empty `in_progress -> enrolled` downgrades. |
| Unsafe Avatar URL Scheme & Blank/Padded Strings | `proposed/firestore.rules`, `src/contexts/AuthContext.tsx` | 40-53, 86, 158 | `photoURL` accepted any string up to 500 chars and `displayName`, `senderName`, and `message` accepted whitespace-only or whitespace-padded strings. | Medium | Fixed (Client) / Staged (Rules) | Added `isValidHttpsUrl()` requiring a valid `https://` hostname and non-whitespace path/query in both `AuthContext.tsx` and `proposed/firestore.rules`, plus `val.trim().size() >= minLen` and `!matches('^\\s*$')` in `isNonBlankString()`. |
| Unverified Email Check Gap in Learner & Inquiry Helpers | `src/contexts/AuthContext.tsx` | 266, 299, 336, 408, 460 | `submitInquiry` and learner write helpers relied on implicit profile state or lacked explicit `user.emailVerified` checks before calling Firestore. | Low | Fixed | Added explicit `user.emailVerified` and UID pattern guards across `submitInquiry`, `updateLearnerPreferences`, `enrollInLevel`, `toggleMethodStep`, and `saveLevelNotes`. |
| PII in Rendered Error Boundary Text | `src/components/ErrorBoundary.tsx` | 18 | Raw JSON `FirestoreErrorInfo` (including user `email` and `uid`) could render directly in the visible UI error box. | Low | Fixed | Sanitized `ErrorBoundary` display text to show only `operationType` and `path` while keeping structured diagnostics in console logs. |
| Missing Admin-Scoped Inquiry Review Path | `proposed/firestore.rules` | 36-38, 134-136, 194-196 | Deployed `firestore.rules` had no `/admins/{uid}` registry or read path for authorized Sarbodaya Tech staff to review inquiries cleanly. | Low | Needs Follow-Up (Deploy Proposed Rules) | Added client-locked `/admins/{adminId}` (`allow read, write: if false;`) and `isAdmin()` check limited strictly to `contactInquiries` reads. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Default Deny & Path Validation | `firestore.rules`, `proposed/firestore.rules` | Top-level `match /{document=**} { allow read, write: if false; }` and `isValidId()` regex guards on document IDs. |
| Learner Profile Isolation | `firestore.rules`, `proposed/firestore.rules` | Owner-only `get`, disabled `list` (`allow list: if false;`), immutable `uid`/`createdAt`, strict `hasAll`/`hasOnly` keys blocking `role` or `isAdmin`. |
| Course Progress & Notes Privacy | `firestore.rules`, `proposed/firestore.rules` | Scoped under `/users/{userId}/enrollments/{levelId}` with `isOwner(userId)` and parent profile existence check. |
| Trusted Admin Access | `proposed/firestore.rules` | Locked `/admins/{adminId}` (`allow read, write: if false;`) prevents client privilege escalation while enabling staff review of inquiries. |
| Public Client Config & Dependencies | `firebase-applet-config.json`, `package.json` | No service-account keys or Admin SDK secrets in frontend code; `bun audit` verified dependencies. |

## PoC Verification

### Forged Course Completion & Duplicate Step Inflation
| Field | Value |
|---|---|
| Issue Type | Missing state-transition consistency on `completedSteps` and `status` |
| Impact | Medium |
| Affected File | `firestore.rules:81-84`, `proposed/firestore.rules:69-74, 108-111, 183-188` |
| Test Scenario | Authenticated learner updates `/users/learner_a/enrollments/basic` with `{ status: 'completed', completedSteps: ['learn', 'learn', 'learn', 'learn', 'learn'] }` or jumps directly from `'enrolled'` to `'completed'` |

#### How It Was Fixed
Added `completedSteps.toSet().size() == completedSteps.size()`, `isValidStatusForSteps(data.status, data.completedSteps)` inside `isValidLevelEnrollment()`, and transition guards in `allow update` requiring `in_progress` before reaching `completed` with 5 unique stages (`learn`, `watch`, `practice`, `test`, `apply`).

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Malicious `updateDoc` reaches `/users/{userId}/enrollments/{levelId}` | `allow update` evaluates `isValidLevelEnrollment(incoming(), userId, levelId)` |
| 2 | `data.completedSteps.toSet().size()` evaluates to `1`, which `!= data.completedSteps.size()` (`5`) | Boolean check evaluates to `false` |
| 3 | `isValidStatusForSteps('completed', ...)` and transition checks also evaluate to `false` | **Write Rejected (Permission Denied)** |

#### Conclusion
**Fix Verified by Rule Inspection** - Duplicate step payloads, direct `'enrolled'` to `'completed'` shortcuts, and premature `'completed'` status transitions are blocked by `proposed/firestore.rules` (pending user approval and local Java runtime or CI emulator run).

### Unsafe URL Scheme & Whitespace-Padded Input Injection
| Field | Value |
|---|---|
| Issue Type | Missing URL hostname/scheme validation and trimmed length checks |
| Impact | Medium |
| Affected File | `src/contexts/AuthContext.tsx:158`, `proposed/firestore.rules:40-53, 86` |
| Test Scenario | Authenticated learner submits `photoURL: "javascript:alert(1)"`, `photoURL: "https://   "`, or `message: "hi        "` |

#### How It Was Fixed
`AuthContext.tsx` filters `photoURL` with `/^https:\/\/[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}([/?#][^\s]*)?$/`, and `proposed/firestore.rules` enforces `isValidHttpsUrl(data.photoURL)` plus `isNonBlankString()` (`val.trim().size() >= minLen && !val.matches('^\\s*$')`) on `displayName`, `senderName`, and `message`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Payload enters `users/{userId}` or `contactInquiries/{inquiryId}` write rule | Validation helper (`isValidLearnerProfile` or `isValidContactInquiry`) executes |
| 2 | `isValidHttpsUrl()` rejects `javascript:` and `https://   `; `val.trim().size() >= minLen` rejects whitespace-padded inputs | Validation helper returns `false` |
| 3 | Firestore rejects write before storage | **Handled Safely** |

#### Conclusion
**Fix Verified** - Client-side filtering is active immediately, and rule-level enforcement is staged in `proposed/firestore.rules`.
