/**
 * Phase 0: Security TDD Specification for Firestore Rules ("Dirty Dozen" Payloads)
 * Verifies expected PERMISSION_DENIED behavior against DRAFT_firestore.rules / firestore.rules invariants.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'create' | 'update' | 'get' | 'list';
  auth: { uid: string; email: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Create',
    collectionPath: '/users/userA/sppdRecords/sppd-1',
    operation: 'create',
    auth: null,
    payload: { id: 'sppd-1', ownerId: 'userA' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified Email Admin Spoof',
    collectionPath: '/users/userB/sppdRecords/sppd-1',
    operation: 'update',
    auth: { uid: 'attacker', email: 'babelhendri@gmail.com', email_verified: false },
    payload: { status: 'Menunggu TTE' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Cross-Tenant Path Write',
    collectionPath: '/users/userB/sppdRecords/sppd-1',
    operation: 'create',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: { id: 'sppd-1', ownerId: 'userA' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'OwnerId Spoofing in Payload',
    collectionPath: '/users/userA/sppdRecords/sppd-1',
    operation: 'create',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: { id: 'sppd-1', ownerId: 'userB' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Shadow / Ghost Field Injection',
    collectionPath: '/users/userA/sppdRecords/sppd-1',
    operation: 'update',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: { status: 'Terverifikasi', ghostAdminFlag: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Path ID Poisoning',
    collectionPath: '/users/userA/sppdRecords/bad$id',
    operation: 'create',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: { id: 'bad$id', ownerId: 'userA' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Client-Forged Timestamp',
    collectionPath: '/users/userA/sppdRecords/sppd-2',
    operation: 'create',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: { id: 'sppd-2', ownerId: 'userA', createdAt: '2020-01-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Immutable createdAt Tampering',
    collectionPath: '/users/userA/sppdRecords/sppd-1',
    operation: 'update',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: { createdAt: '1999-01-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Terminal State LPJ Selesai Mutation by Non-Admin',
    collectionPath: '/users/userA/sppdRecords/sppd-locked',
    operation: 'update',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: { status: 'Menunggu TTE' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Invalid Enum Status Poisoning',
    collectionPath: '/users/userA/sppdRecords/sppd-1',
    operation: 'update',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: { status: 'INVALID_STATUS' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Oversized Kop Surat Image (>750KB)',
    collectionPath: '/users/userA/settings/instansi',
    operation: 'update',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: { kopSuratImage: 'data:image/png;base64,' + 'A'.repeat(800000) },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Cross-Tenant Collection List Query',
    collectionPath: '/users/userB/sppdRecords',
    operation: 'list',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
];
