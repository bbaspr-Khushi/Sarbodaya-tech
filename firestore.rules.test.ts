/**
 * Security Rule Verification Spec for Sarbodaya Tech - Ai Sikau
 * Covers the 12 "Dirty Dozen" adversarial payloads against DRAFT_firestore.rules / firestore.rules.
 */

export interface RuleTestCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
}

export const dirtyDozenPayloads: RuleTestCase[] = [
  {
    id: 1,
    name: 'Cross-user profile write',
    collectionPath: '/users/user_a',
    operation: 'create',
    auth: { uid: 'user_b', email_verified: true },
    payload: {
      uid: 'user_a',
      displayName: 'Impersonator',
      learnerGroup: 'students',
      activeLevel: 'basic',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Shadow field injection (isAdmin)',
    collectionPath: '/users/user_a',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: true },
    payload: {
      uid: 'user_a',
      displayName: 'Learner A',
      learnerGroup: 'students',
      activeLevel: 'basic',
      isAdmin: true,
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Unverified email profile write',
    collectionPath: '/users/user_a',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: false },
    payload: {
      uid: 'user_a',
      displayName: 'Unverified User',
      learnerGroup: 'students',
      activeLevel: 'basic',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Path variable ID poisoning',
    collectionPath: '/users/bad$id!',
    operation: 'get',
    auth: { uid: 'bad$id!', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Orphaned enrollment without parent profile',
    collectionPath: '/users/user_no_profile/enrollments/basic',
    operation: 'create',
    auth: { uid: 'user_no_profile', email_verified: true },
    payload: {
      userId: 'user_no_profile',
      levelId: 'basic',
      status: 'enrolled',
      completedSteps: [],
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Level ID mismatch in enrollment',
    collectionPath: '/users/user_a/enrollments/basic',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: true },
    payload: {
      userId: 'user_a',
      levelId: 'advanced',
      status: 'enrolled',
      completedSteps: [],
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Unbounded completedSteps array',
    collectionPath: '/users/user_a/enrollments/basic',
    operation: 'update',
    auth: { uid: 'user_a', email_verified: true },
    payload: {
      completedSteps: ['learn', 'watch', 'practice', 'test', 'apply', 'overflow'],
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Invalid step item in completedSteps',
    collectionPath: '/users/user_a/enrollments/basic',
    operation: 'update',
    auth: { uid: 'user_a', email_verified: true },
    payload: {
      completedSteps: ['arbitrary_step'],
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Spoofed client timestamp',
    collectionPath: '/contactInquiries/inq_1',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: true },
    payload: {
      userId: 'user_a',
      senderName: 'Sita Sharma',
      audienceRole: 'teachers',
      interestedLevel: 'basic',
      trainingMode: 'hybrid',
      message: 'Please share schedule for school teachers workshop.',
      createdAt: '2020-01-01T00:00:00Z',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Immutable uid tampering on update',
    collectionPath: '/users/user_a',
    operation: 'update',
    auth: { uid: 'user_a', email_verified: true },
    payload: {
      uid: 'user_b',
      displayName: 'Tampered',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Terminal state downgrade after completed',
    collectionPath: '/users/user_a/enrollments/basic',
    operation: 'update',
    auth: { uid: 'user_a', email_verified: true },
    payload: {
      status: 'enrolled',
      completedSteps: [],
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Unauthorized contactInquiries list query',
    collectionPath: '/contactInquiries',
    operation: 'list',
    auth: { uid: 'user_b', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
];
