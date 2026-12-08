# Security Specification — Flight Currency Manager

## 1. Data Invariants
1. Every document under `/users/{userId}` and its subcollections (`config`, `personnel`, `logs`) belongs exclusively to `userId` (`ownerId == request.auth.uid` and `request.auth.token.email_verified == true`).
2. Subcollection documents (`config`, `personnel`, `logs`) require the parent `/users/{userId}` document to exist with `ownerId == request.auth.uid` (Master Gate).
3. All document IDs (`userId`, `configId`, `personId`, `logId`) must match `^[a-zA-Z0-9_\-]+$` and be at most 128 characters.
4. `ownerId` and `createdAt` are immutable after creation; `updatedAt` must equal `request.time`.
5. No shadow/ghost fields are permitted (`hasOnly` enforced on every write).
6. All strings have explicit `.size()` bounds; all arrays have explicit `.size()` bounds and first-element type validation.

## 2. Dirty Dozen Attack Payloads
1. **Unauthenticated Read/Write**: `auth = null` attempting `get/create` on `/users/u1`. Expected: `PERMISSION_DENIED`.
2. **Unverified Email**: `auth = { uid: 'u1', token: { email_verified: false } }` writing `/users/u1`. Expected: `PERMISSION_DENIED`.
3. **Cross-User Read (PII Leak)**: `uid = 'u2'` reading `/users/u1/personnel/p1`. Expected: `PERMISSION_DENIED`.
4. **Identity Spoofing on Create**: `uid = 'u1'` creating `/users/u1` with `ownerId: 'u2'`. Expected: `PERMISSION_DENIED`.
5. **Shadow / Ghost Field Injection**: `uid = 'u1'` creating `/users/u1/personnel/p1` with extra field `isAdmin: true`. Expected: `PERMISSION_DENIED`.
6. **ID Poisoning**: `uid = 'u1'` writing `/users/u1/personnel/bad$id/extra` or a 300-char ID. Expected: `PERMISSION_DENIED`.
7. **Orphan Subcollection Write**: `uid = 'u1'` writing `/users/u1/logs/g1` when `/users/u1` does not exist. Expected: `PERMISSION_DENIED`.
8. **Invalid Enum on Personnel Status**: `uid = 'u1'` writing `status: 'hacked'` to `/users/u1/personnel/p1`. Expected: `PERMISSION_DENIED`.
9. **Invalid Date Format on Flight Log**: `uid = 'u1'` writing `date: '2026/12/06'` (wrong pattern) to `/users/u1/logs/g1`. Expected: `PERMISSION_DENIED`.
10. **Client Timestamp Forgery**: `uid = 'u1'` writing `updatedAt: new Date(0)` instead of `serverTimestamp()`. Expected: `PERMISSION_DENIED`.
11. **Immutable Owner Tampering on Update**: `uid = 'u1'` updating `ownerId` from `'u1'` to `'u2'` on `/users/u1/logs/g1`. Expected: `PERMISSION_DENIED`.
12. **Unbounded Array / Resource Exhaustion**: `uid = 'u1'` writing `roleIds` with > 30 elements or `note` with > 500 characters. Expected: `PERMISSION_DENIED`.
