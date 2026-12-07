/**
 * Adversarial Security Rules Specification Test Cases for CareNest
 * Intended for validation with @firebase/rules-unit-testing against Firestore Emulator.
 */

export interface DirtyDozenCase {
  id: string;
  description: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  authUid: string | null;
  emailVerified: boolean;
  payload?: Record<string, unknown>;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 'DD-01',
    description: 'Reject unauthenticated read on user private portal document',
    collectionPath: 'users/nurse_1/portals/nurse',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    authUid: null,
    emailVerified: false,
  },
  {
    id: 'DD-02',
    description: 'Reject cross-user PII read on another user portal profile',
    collectionPath: 'users/victim_1/portals/family',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    authUid: 'attacker_1',
    emailVerified: true,
  },
  {
    id: 'DD-03',
    description: 'Reject write when email_verified is false',
    collectionPath: 'bookings/book_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    authUid: 'fam_1',
    emailVerified: false,
    payload: { familyUid: 'fam_1', status: 'pending', patientAge: 65 },
  },
  {
    id: 'DD-04',
    description: 'Reject booking creation with spoofed familyUid',
    collectionPath: 'bookings/book_2',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    authUid: 'attacker_1',
    emailVerified: true,
    payload: { familyUid: 'victim_1', status: 'pending', patientAge: 70 },
  },
  {
    id: 'DD-05',
    description: 'Reject booking with patientAge below 50 policy',
    collectionPath: 'bookings/book_3',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    authUid: 'fam_1',
    emailVerified: true,
    payload: { familyUid: 'fam_1', status: 'pending', patientAge: 32 },
  },
  {
    id: 'DD-06',
    description: 'Reject booking created directly in accepted status',
    collectionPath: 'bookings/book_4',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    authUid: 'fam_1',
    emailVerified: true,
    payload: { familyUid: 'fam_1', status: 'accepted', patientAge: 68 },
  },
  {
    id: 'DD-07',
    description: 'Reject shadow field injection (isAdmin) on user portal creation',
    collectionPath: 'users/fam_1/portals/family',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    authUid: 'fam_1',
    emailVerified: true,
    payload: { uid: 'fam_1', role: 'family', isAdmin: true },
  },
  {
    id: 'DD-08',
    description: 'Reject immutable role or createdAt mutation on portal update',
    collectionPath: 'users/fam_1/portals/family',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    authUid: 'fam_1',
    emailVerified: true,
    payload: { role: 'nurse' },
  },
  {
    id: 'DD-09',
    description: 'Reject reverting an accepted booking back to pending',
    collectionPath: 'bookings/book_accepted',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    authUid: 'nurse_1',
    emailVerified: true,
    payload: { status: 'pending' },
  },
  {
    id: 'DD-10',
    description: 'Reject family user attempting to approve a booking',
    collectionPath: 'bookings/book_pending',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    authUid: 'fam_1',
    emailVerified: true,
    payload: { status: 'accepted' },
  },
  {
    id: 'DD-11',
    description: 'Reject oversized document ID (>128 chars)',
    collectionPath: `bookings/${'x'.repeat(200)}`,
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    authUid: 'fam_1',
    emailVerified: true,
    payload: { familyUid: 'fam_1', status: 'pending' },
  },
  {
    id: 'DD-12',
    description: 'Reject review creation with spoofed timestamp or pre-filled reply',
    collectionPath: 'reviews/rev_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    authUid: 'fam_1',
    emailVerified: true,
    payload: { familyUid: 'fam_1', reply: 'Forged reply', createdAt: '2020-01-01T00:00:00Z' },
  },
];
