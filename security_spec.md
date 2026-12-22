# Security Specification — Sarbodaya Tech – Ai Sikau

## 1. Data Invariants

1. **Identity Ownership (`/users/{userId}`):** A learner profile can only be read, created, or updated by the verified authenticated user whose `request.auth.uid == userId`. The `uid` field must match `userId` and remain immutable after creation.
2. **Enrollment Relational Integrity (`/users/{userId}/enrollments/{levelId}`):** A level enrollment can only exist under a valid parent `/users/{userId}` profile document (`exists(/databases/$(database)/documents/users/$(userId))`), and `levelId` must strictly be one of `['basic', 'intermediate', 'advanced']` matching `incoming().levelId`.
3. **Bounded Learning Steps:** `completedSteps` is strictly a list of at most 5 elements belonging to `['learn', 'watch', 'practice', 'test', 'apply']`, preventing unbounded array bloat.
4. **Terminal State Locking:** Once a `LevelEnrollment` reaches `status == 'completed'`, subsequent client updates to `status` or `completedSteps` are blocked (notes remain editable only while not locked, or terminal status locks state progression).
5. **Inquiry Isolation (`/contactInquiries/{inquiryId}`):** Contact inquiries can only be created, read, or listed by the verified user whose `userId == request.auth.uid`. Inquiries are immutable once submitted (`allow update, delete: if false;`).
6. **Temporal Integrity:** All `createdAt` and `updatedAt` fields must equal `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Cross-User Profile Read/Write:** User B (`uid: "user_b"`) attempts to write `/users/user_a` with `{ uid: "user_a" }` -> `PERMISSION_DENIED`.
2. **Shadow Field Injection on Profile:** User A writes `/users/user_a` with `{ ..., isAdmin: true }` -> `PERMISSION_DENIED`.
3. **Unverified Email Write:** Authenticated user with `email_verified: false` attempts to create `/users/user_a` -> `PERMISSION_DENIED`.
4. **ID Poisoning:** User attempts to write `/users/invalid$id!` or 200-char ID -> `PERMISSION_DENIED`.
5. **Orphaned Enrollment:** User attempts to create `/users/user_a/enrollments/basic` without an existing `/users/user_a` profile -> `PERMISSION_DENIED`.
6. **Level ID Mismatch:** User writes `/users/user_a/enrollments/basic` with `levelId: "advanced"` -> `PERMISSION_DENIED`.
7. **Unbounded Array Attack:** User writes `completedSteps: ['learn','watch','practice','test','apply','extra']` -> `PERMISSION_DENIED`.
8. **Invalid Step Value:** User writes `completedSteps: ['hacked_step']` -> `PERMISSION_DENIED`.
9. **Client Timestamp Spoofing:** User writes `createdAt: "2020-01-01T00:00:00Z"` instead of `serverTimestamp()` -> `PERMISSION_DENIED`.
10. **Immutable Field Tampering:** User updates `/users/user_a` changing `uid` or `createdAt` -> `PERMISSION_DENIED`.
11. **Terminal State Bypass:** User updates an enrollment whose existing `status == 'completed'` back to `'enrolled'` -> `PERMISSION_DENIED`.
12. **Blanket Inquiry Scraping:** User B runs `list` on `/contactInquiries` without filtering `userId == "user_b"` -> `PERMISSION_DENIED`.
