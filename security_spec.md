# Security Specification & Payload-First TDD (`security_spec.md`)

## 1. Data Invariants
1. **Strict Ownership & PII Isolation**: `/users/{userId}` contains PII (`email`). Only the authenticated, email-verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`) may `get`, `create`, or `update` their own profile. Blanket `list` on `/users` is denied.
2. **Master Gate on Subcollections**: Every document inside `/users/{userId}/srsCards/{cardId}`, `/users/{userId}/dailyLogs/{dateKey}`, `/users/{userId}/aiCorrections/{correctionId}`, and `/users/{userId}/videoTranscripts/{transcriptId}` requires that the parent `/users/{userId}` document exists, `request.auth.uid == userId`, and `data.userId == request.auth.uid`.
3. **Bootstrapped Verified Admin & Anti-Self-Escalation**: `/admins/{adminId}` forbids all client writes (`create`, `update`, `delete`, `list`). `isAdmin()` strictly requires `request.auth.token.email_verified == true` alongside either the bootstrapped owner email (`sunnychen085@gmail.com`) or an existing `/admins/{uid}` document.
4. **Admin-Only Global Text Overrides**: `/textOverrides/{overrideId}` allows public reads only when `isPublished == true` (or by verified admin). All `create`, `update`, and `delete` operations require `isAdmin()`, strict schema validation (`isValidTextOverride`), immutable `overrideKey`/`originalText`/`createdAt`, and server `request.time` timestamps.
5. **Path Variable Hardening & Volumetric Bounds**: `isValidId()` (`^[a-zA-Z0-9_\-]+$`, `1..128` chars) guards every single-document operation. Every string enforces `.size()` bounds (`originalText <= 2000`, `customText <= 4000`, `scope <= 80`, ebook `title <= 180`, unit `aiSummaryVi <= 1000`), and every array enforces item-count caps (`lessonSections <= 25`, `keyVocab <= 40`, `exercises <= 25`).
6. **Nested Ebook Unit Master Gate**: Every document inside `/users/{userId}/ebooks/{ebookId}/units/{unitId}` requires BOTH `/users/{userId}` and `/users/{userId}/ebooks/{ebookId}` to exist, strict owner verification, immutable `userId`/`ebookId`/`createdAt`, and action-based `affectedKeys().hasOnly(...)` updates for saving practice progress or refreshing scanned content.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Cross-User PII Read**: User B attempts `get /users/userA`.
2. **Blanket User List**: Authenticated user attempts `list /users`.
3. **Unverified Email Admin Spoof**: Attacker signs in with `email: "sunnychen085@gmail.com"` and `email_verified: false` and attempts `create /textOverrides/txt_123`.
4. **Admin Self-Escalation**: Non-admin attempts `create /admins/{theirUid}` to grant themselves admin role.
5. **Non-Admin Text Override Hijack**: Verified non-admin user attempts `create`, `update`, or `delete` on `/textOverrides/txt_123`.
6. **Shadow Field Injection (Ghost Field)**: Admin attempts `create /textOverrides/txt_123` with extra field `script: "<img onerror=...>"`.
7. **Immutable Field Mutation**: User A attempts `update /users/userA/ebooks/eb1` mutating `userId`, `fileName`, or `createdAt`, or `update /users/userA/ebooks/eb1/units/u1` mutating `ebookId`.
8. **Value Poisoning on Ebook / Unit**: User A creates a unit with `exercises.size() == 50` (> 25) or `pageEnd < pageStart` or non-map elements inside `lessonSections`.
9. **Orphan Unit Creation**: User A attempts `create /users/userA/ebooks/nonexistentBook/units/u1` when parent ebook does not exist.
10. **ID Poisoning**: User A attempts `create /users/userA/ebooks/bad..id$with/slashes`.
11. **Identity Spoofing on Subcollection**: User A creates `/users/userA/ebooks/eb1` with `userId: "userB"`.
12. **Timestamp Forgery**: User A creates `/users/userA/ebooks/eb1` with client-forged `createdAt` not equal to `request.time`.
