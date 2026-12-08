# Security Specification — e-SPPD Firestore Rules

## 1. Data Invariants
1. **Strict Tenant Ownership**: Every `SppdRecord` (`/users/{userId}/sppdRecords/{recordId}`) and `InstansiProfile` (`/users/{userId}/settings/{settingId}`) MUST belong to the authenticated, email-verified user (`request.auth.uid == userId` and `data.ownerId == userId`).
2. **Path & ID Integrity**: Every `userId` and `recordId` MUST match `^[a-zA-Z0-9_\-]+$` and be at most 128 characters. `InstansiProfile` settings document ID is strictly `'instansi'`.
3. **Zero Ghost Fields**: Incoming payloads on `create` and `update` MUST satisfy `hasAll(...)` and `hasOnly(...)` matching `firebase-blueprint.json`.
4. **Immutable Origin Fields**: `ownerId`, `id`, and `createdAt` cannot be modified after creation.
5. **Server Timestamp Integrity**: `createdAt == request.time` on `create` and `updatedAt == request.time` on `update`.
6. **Terminal State Locking**: Once an `SppdRecord` reaches `'LPJ Selesai'`, standard users cannot modify it; only a verified admin (`babelhendri@gmail.com` with `email_verified == true` or `/admins/{uid}`) may amend it.
7. **Payload Bounds**: Strings have strict `maxLength` guards (`kopSuratImage <= 750000` chars to stay under Firestore's 1MB limit), and arrays (`pengikut`) are capped at `<= 15`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Write**: Creating an `sppdRecords` doc with `request.auth == null` -> `PERMISSION_DENIED`.
2. **Unverified Email Spoof**: Writing as `babelhendri@gmail.com` when `email_verified == false` -> `PERMISSION_DENIED`.
3. **Cross-Tenant Ownership Hijack**: User A writing under `/users/{userB}/sppdRecords/{id}` with `ownerId: userA` -> `PERMISSION_DENIED`.
4. **UID Forgery Inside Payload**: User A writing under `/users/{userA}/sppdRecords/{id}` with `ownerId: userB` -> `PERMISSION_DENIED`.
5. **Shadow / Ghost Field Injection**: Creating/updating an `SppdRecord` with extra key `{ isAdminOverride: true }` -> `PERMISSION_DENIED`.
6. **Path ID Poisoning**: Creating `/users/{uid}/sppdRecords/bad$path..` -> `PERMISSION_DENIED`.
7. **Client-Forged Timestamp**: Creating an `SppdRecord` with a hardcoded past `createdAt` instead of `request.time` -> `PERMISSION_DENIED`.
8. **Immutable Field Tampering**: Updating `createdAt` or `ownerId` on an existing `SppdRecord` -> `PERMISSION_DENIED`.
9. **Terminal State Mutation**: Non-admin updating an `SppdRecord` whose existing `status == 'LPJ Selesai'` -> `PERMISSION_DENIED`.
10. **Invalid Status / Enum Value**: Setting `status: 'ApprovedByHack'` -> `PERMISSION_DENIED`.
11. **Oversized Image / Resource Exhaustion**: Setting `kopSuratImage` > 750,000 chars or `pengikut.size() > 15` -> `PERMISSION_DENIED`.
12. **Blanket Collection Read / Cross-User List**: User A attempting `list` on `/users/{userB}/sppdRecords` or `/sharedLaporan` -> `PERMISSION_DENIED`.
13. **Shared Link Capability Isolation**: `/sharedLaporan/{shareToken}` requires an unguessable token (`>= 24` chars, `allow list: if false`) and excludes cost/budget data; `/submissions/{submissionId}` enforces parent `active == true` via `get()` and strict `submissionId` format (`utama` or `pengikut_<id>`).

