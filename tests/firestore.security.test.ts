import { after, before, beforeEach, describe, it } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';

const PROJECT_ID = 'ai-sikau-security-test';
const RULES_PATH = process.env.FIRESTORE_RULES_PATH
  ? path.resolve(process.cwd(), process.env.FIRESTORE_RULES_PATH)
  : path.resolve(process.cwd(), 'firestore.rules');

let testEnv: RulesTestEnvironment;

const LEARNER_A = {
  uid: 'learner_a',
  token: {
    email: 'learnera@example.com',
    email_verified: true,
  },
};

const LEARNER_B = {
  uid: 'learner_b',
  token: {
    email: 'learnerb@example.com',
    email_verified: true,
  },
};

const UNVERIFIED_USER = {
  uid: 'unverified_u',
  token: {
    email: 'unverified@example.com',
    email_verified: false,
  },
};

const ADMIN_USER = {
  uid: 'staff_admin_1',
  token: {
    email: 'admin@sarbodayatech.com',
    email_verified: true,
  },
};

before(async () => {
  const rules = fs.readFileSync(RULES_PATH, 'utf8');
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules,
      host: '127.0.0.1',
      port: 8080,
    },
  });
});

after(async () => {
  await testEnv?.cleanup();
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const adminDb = ctx.firestore();
    await setDoc(doc(adminDb, 'admins', ADMIN_USER.uid), {
      assignedBy: 'system',
    });
    await setDoc(doc(adminDb, 'users', LEARNER_A.uid), {
      uid: LEARNER_A.uid,
      displayName: 'Aarav Shrestha',
      learnerGroup: 'students',
      activeLevel: 'basic',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(adminDb, 'users', LEARNER_B.uid), {
      uid: LEARNER_B.uid,
      displayName: 'Bina Gurung',
      learnerGroup: 'teachers',
      activeLevel: 'advanced',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(adminDb, 'users', LEARNER_A.uid, 'enrollments', 'basic'), {
      userId: LEARNER_A.uid,
      levelId: 'basic',
      status: 'in_progress',
      completedSteps: ['learn', 'watch'],
      savedNotes: 'Review prompt engineering basics',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(adminDb, 'users', LEARNER_B.uid, 'enrollments', 'advanced'), {
      userId: LEARNER_B.uid,
      levelId: 'advanced',
      status: 'completed',
      completedSteps: ['learn', 'watch', 'practice', 'test', 'apply'],
      savedNotes: 'NotebookLM guide for Grade 9 Science',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(adminDb, 'contactInquiries', 'inq_existing_a'), {
      userId: LEARNER_A.uid,
      senderName: 'Aarav Shrestha',
      audienceRole: 'students',
      interestedLevel: 'basic',
      trainingMode: 'hybrid',
      message: 'Looking for weekend basic AI workshop details.',
      createdAt: serverTimestamp(),
    });
  });
});

describe('A. Unauthenticated User Restrictions', () => {
  it('denies reading learner profiles', async () => {
    const db = testEnv.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(db, 'users', LEARNER_A.uid)));
  });

  it('denies writing learner progress', async () => {
    const db = testEnv.unauthenticatedContext().firestore();
    await assertFails(
      setDoc(doc(db, 'users', LEARNER_A.uid, 'enrollments', 'intermediate'), {
        userId: LEARNER_A.uid,
        levelId: 'intermediate',
        status: 'enrolled',
        completedSteps: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  });

  it('denies reading or modifying personal study notes', async () => {
    const db = testEnv.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(db, 'users', LEARNER_A.uid, 'enrollments', 'basic')));
    await assertFails(
      updateDoc(doc(db, 'users', LEARNER_A.uid, 'enrollments', 'basic'), {
        savedNotes: 'Tampered note',
        updatedAt: serverTimestamp(),
      })
    );
  });

  it('denies reading or creating training inquiries', async () => {
    const db = testEnv.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(db, 'contactInquiries', 'inq_existing_a')));
    await assertFails(getDocs(collection(db, 'contactInquiries')));
    await assertFails(
      setDoc(doc(db, 'contactInquiries', 'inq_unauth'), {
        userId: 'anon',
        senderName: 'Anon User',
        audienceRole: 'students',
        interestedLevel: 'basic',
        trainingMode: 'online',
        message: 'Unauthenticated inquiry test message.',
        createdAt: serverTimestamp(),
      })
    );
  });
});

describe('B. Authenticated Learner Access & Ownership', () => {
  it('allows a learner to read and update permitted fields on their own profile', async () => {
    const db = testEnv.authenticatedContext(LEARNER_A.uid, LEARNER_A.token).firestore();
    await assertSucceeds(getDoc(doc(db, 'users', LEARNER_A.uid)));
    await assertSucceeds(
      updateDoc(doc(db, 'users', LEARNER_A.uid), {
        displayName: 'Aarav S.',
        learnerGroup: 'professionals',
        activeLevel: 'intermediate',
        photoURL: 'https://lh3.googleusercontent.com/a/example',
        updatedAt: serverTimestamp(),
      })
    );
  });

  it('denies reading, creating, or updating another learner profile', async () => {
    const db = testEnv.authenticatedContext(LEARNER_A.uid, LEARNER_A.token).firestore();
    await assertFails(getDoc(doc(db, 'users', LEARNER_B.uid)));
    await assertFails(
      setDoc(doc(db, 'users', 'target_other_user'), {
        uid: 'target_other_user',
        displayName: 'Impersonated Profile',
        learnerGroup: 'students',
        activeLevel: 'basic',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(db, 'users', LEARNER_B.uid), {
        displayName: 'Hacked Name',
        updatedAt: serverTimestamp(),
      })
    );
  });

  it('allows a learner to create, read, and update their own learning progress and notes', async () => {
    const db = testEnv.authenticatedContext(LEARNER_A.uid, LEARNER_A.token).firestore();
    await assertSucceeds(getDoc(doc(db, 'users', LEARNER_A.uid, 'enrollments', 'basic')));
    await assertSucceeds(
      setDoc(doc(db, 'users', LEARNER_A.uid, 'enrollments', 'intermediate'), {
        userId: LEARNER_A.uid,
        levelId: 'intermediate',
        status: 'enrolled',
        completedSteps: [],
        savedNotes: 'Start next week',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      updateDoc(doc(db, 'users', LEARNER_A.uid, 'enrollments', 'basic'), {
        completedSteps: ['learn', 'watch', 'practice'],
        status: 'in_progress',
        savedNotes: '',
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      updateDoc(doc(db, 'users', LEARNER_A.uid, 'enrollments', 'basic'), {
        completedSteps: ['learn', 'watch', 'practice', 'test', 'apply'],
        status: 'completed',
        updatedAt: serverTimestamp(),
      })
    );
  });

  it('denies reading or updating another learner progress or notes', async () => {
    const db = testEnv.authenticatedContext(LEARNER_A.uid, LEARNER_A.token).firestore();
    await assertFails(getDoc(doc(db, 'users', LEARNER_B.uid, 'enrollments', 'advanced')));
    await assertFails(
      updateDoc(doc(db, 'users', LEARNER_B.uid, 'enrollments', 'advanced'), {
        savedNotes: 'Overwritten',
        updatedAt: serverTimestamp(),
      })
    );
  });
});

describe('C. Privilege Escalation & Verification Gates', () => {
  it('denies adding role or isAdmin fields to own profile', async () => {
    const db = testEnv.authenticatedContext(LEARNER_A.uid, LEARNER_A.token).firestore();
    await assertFails(
      updateDoc(doc(db, 'users', LEARNER_A.uid), {
        role: 'admin',
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(db, 'users', LEARNER_A.uid), {
        isAdmin: true,
        updatedAt: serverTimestamp(),
      })
    );
  });

  it('denies writing or reading /admins collection from client SDK', async () => {
    const db = testEnv.authenticatedContext(LEARNER_A.uid, LEARNER_A.token).firestore();
    await assertFails(setDoc(doc(db, 'admins', LEARNER_A.uid), { role: 'admin' }));
    await assertFails(getDoc(doc(db, 'admins', ADMIN_USER.uid)));
  });

  it('denies assigning fake verifiedCertificate or forging completed status without 5 unique steps', async () => {
    const db = testEnv.authenticatedContext(LEARNER_A.uid, LEARNER_A.token).firestore();
    await assertFails(
      updateDoc(doc(db, 'users', LEARNER_A.uid, 'enrollments', 'basic'), {
        verifiedCertificate: true,
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(db, 'users', LEARNER_A.uid, 'enrollments', 'basic'), {
        status: 'completed',
        completedSteps: ['learn', 'learn', 'learn', 'learn', 'learn'],
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(db, 'users', LEARNER_A.uid, 'enrollments', 'basic'), {
        status: 'completed',
        completedSteps: ['learn'],
        updatedAt: serverTimestamp(),
      })
    );
  });

  it('denies writes from unverified email accounts', async () => {
    const db = testEnv.authenticatedContext(UNVERIFIED_USER.uid, UNVERIFIED_USER.token).firestore();
    await assertFails(
      setDoc(doc(db, 'users', UNVERIFIED_USER.uid), {
        uid: UNVERIFIED_USER.uid,
        displayName: 'Unverified Learner',
        learnerGroup: 'students',
        activeLevel: 'basic',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  });

  it('denies invalid document IDs, orphaned enrollments, and levelId mismatches', async () => {
    const badIdCtx = testEnv
      .authenticatedContext('bad$id!', { email: 'bad@example.com', email_verified: true })
      .firestore();
    await assertFails(getDoc(doc(badIdCtx, 'users', 'bad$id!')));

    const overlongId = 'a'.repeat(129);
    const longIdCtx = testEnv
      .authenticatedContext(overlongId, { email: 'long@example.com', email_verified: true })
      .firestore();
    await assertFails(getDoc(doc(longIdCtx, 'users', overlongId)));

    const orphanCtx = testEnv
      .authenticatedContext('user_no_profile', {
        email: 'orphan@example.com',
        email_verified: true,
      })
      .firestore();
    await assertFails(
      setDoc(doc(orphanCtx, 'users', 'user_no_profile', 'enrollments', 'basic'), {
        userId: 'user_no_profile',
        levelId: 'basic',
        status: 'enrolled',
        completedSteps: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    const dbA = testEnv.authenticatedContext(LEARNER_A.uid, LEARNER_A.token).firestore();
    await assertFails(
      setDoc(doc(dbA, 'users', LEARNER_A.uid, 'enrollments', 'intermediate'), {
        userId: LEARNER_A.uid,
        levelId: 'advanced',
        status: 'enrolled',
        completedSteps: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  });
});

describe('D. Data Validation & Immutability', () => {
  it('rejects invalid types, unsafe photoURL schemes, and blank names', async () => {
    const db = testEnv.authenticatedContext(LEARNER_A.uid, LEARNER_A.token).firestore();
    await assertFails(
      updateDoc(doc(db, 'users', LEARNER_A.uid), {
        displayName: '   ',
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(db, 'users', LEARNER_A.uid), {
        photoURL: 'javascript:alert(1)',
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(db, 'users', LEARNER_A.uid), {
        photoURL: 'http://insecure.example.com/avatar.png',
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(db, 'users', LEARNER_A.uid), {
        photoURL: 'https://   ',
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(db, 'users', LEARNER_A.uid), {
        displayName: 12345,
        updatedAt: serverTimestamp(),
      })
    );
  });

  it('rejects unexpected fields, invalid status/stages, >5 steps, timestamp spoofing, state shortcuts, terminal downgrade, and immutable tampering', async () => {
    const dbA = testEnv.authenticatedContext(LEARNER_A.uid, LEARNER_A.token).firestore();
    await assertFails(
      updateDoc(doc(dbA, 'users', LEARNER_A.uid), {
        uid: LEARNER_B.uid,
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(dbA, 'users', LEARNER_A.uid), {
        createdAt: Timestamp.fromDate(new Date('2020-01-01T00:00:00Z')),
        updatedAt: serverTimestamp(),
      })
    );

    await assertFails(
      setDoc(doc(dbA, 'contactInquiries', 'inq_spoofed_ts'), {
        userId: LEARNER_A.uid,
        senderName: 'Aarav Shrestha',
        audienceRole: 'students',
        interestedLevel: 'basic',
        trainingMode: 'online',
        message: 'Attempting to spoof a historical creation timestamp.',
        createdAt: Timestamp.fromDate(new Date('2020-01-01T00:00:00Z')),
      })
    );

    await assertFails(
      updateDoc(doc(dbA, 'users', LEARNER_A.uid, 'enrollments', 'basic'), {
        completedSteps: ['learn', 'watch', 'practice', 'test', 'apply', 'extra'],
        status: 'completed',
        updatedAt: serverTimestamp(),
      })
    );

    await assertFails(
      updateDoc(doc(dbA, 'users', LEARNER_A.uid, 'enrollments', 'basic'), {
        completedSteps: ['learn', 'watch', 'hacked_step'],
        status: 'in_progress',
        updatedAt: serverTimestamp(),
      })
    );

    await assertFails(
      updateDoc(doc(dbA, 'users', LEARNER_A.uid, 'enrollments', 'basic'), {
        status: 'hacked_status',
        updatedAt: serverTimestamp(),
      })
    );

    await assertFails(
      updateDoc(doc(dbA, 'users', LEARNER_A.uid, 'enrollments', 'basic'), {
        status: 'enrolled',
        completedSteps: ['learn', 'watch'],
        updatedAt: serverTimestamp(),
      })
    );

    await assertSucceeds(
      setDoc(doc(dbA, 'users', LEARNER_A.uid, 'enrollments', 'intermediate'), {
        userId: LEARNER_A.uid,
        levelId: 'intermediate',
        status: 'enrolled',
        completedSteps: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(dbA, 'users', LEARNER_A.uid, 'enrollments', 'intermediate'), {
        status: 'completed',
        completedSteps: ['learn', 'watch', 'practice', 'test', 'apply'],
        updatedAt: serverTimestamp(),
      })
    );

    const dbB = testEnv.authenticatedContext(LEARNER_B.uid, LEARNER_B.token).firestore();
    await assertFails(
      updateDoc(doc(dbB, 'users', LEARNER_B.uid, 'enrollments', 'advanced'), {
        status: 'in_progress',
        completedSteps: ['learn'],
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(dbB, 'users', LEARNER_B.uid, 'enrollments', 'advanced'), {
        status: 'enrolled',
        completedSteps: [],
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(dbB, 'users', LEARNER_B.uid, 'enrollments', 'advanced'), {
        savedNotes: 'n'.repeat(501),
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      updateDoc(doc(dbB, 'users', LEARNER_B.uid, 'enrollments', 'advanced'), {
        savedNotes: 'Updated post-completion teaching reflection.',
        updatedAt: serverTimestamp(),
      })
    );
  });

  it('rejects document deletion on protected learner collections', async () => {
    const db = testEnv.authenticatedContext(LEARNER_A.uid, LEARNER_A.token).firestore();
    await assertFails(deleteDoc(doc(db, 'users', LEARNER_A.uid)));
    await assertFails(deleteDoc(doc(db, 'users', LEARNER_A.uid, 'enrollments', 'basic')));
    await assertFails(deleteDoc(doc(db, 'contactInquiries', 'inq_existing_a')));
  });
});

describe('E. Training Inquiries & Trusted Staff Review', () => {
  it('allows verified learner to submit and read their own inquiries', async () => {
    const db = testEnv.authenticatedContext(LEARNER_A.uid, LEARNER_A.token).firestore();
    await assertSucceeds(
      setDoc(doc(db, 'contactInquiries', 'inq_new_a'), {
        userId: LEARNER_A.uid,
        senderName: 'Aarav Shrestha',
        audienceRole: 'students',
        interestedLevel: 'basic',
        trainingMode: 'online',
        message: 'Interested in joining the next Nepali AI basics cohort.',
        createdAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      getDocs(query(collection(db, 'contactInquiries'), where('userId', '==', LEARNER_A.uid)))
    );
  });

  it('denies cross-user inquiry reads, unfiltered lists, unverified/padded submissions, and learner modifications', async () => {
    const dbB = testEnv.authenticatedContext(LEARNER_B.uid, LEARNER_B.token).firestore();
    await assertFails(getDoc(doc(dbB, 'contactInquiries', 'inq_existing_a')));
    await assertFails(getDocs(collection(dbB, 'contactInquiries')));

    const dbA = testEnv.authenticatedContext(LEARNER_A.uid, LEARNER_A.token).firestore();
    await assertFails(
      updateDoc(doc(dbA, 'contactInquiries', 'inq_existing_a'), {
        message: 'Edited message after submission',
      })
    );
    await assertFails(
      setDoc(doc(dbA, 'contactInquiries', 'inq_blank_a'), {
        userId: LEARNER_A.uid,
        senderName: 'Aarav Shrestha',
        audienceRole: 'students',
        interestedLevel: 'basic',
        trainingMode: 'online',
        message: '               ',
        createdAt: serverTimestamp(),
      })
    );
    await assertFails(
      setDoc(doc(dbA, 'contactInquiries', 'inq_padded_a'), {
        userId: LEARNER_A.uid,
        senderName: 'Aarav Shrestha',
        audienceRole: 'students',
        interestedLevel: 'basic',
        trainingMode: 'online',
        message: 'hi        ',
        createdAt: serverTimestamp(),
      })
    );

    const dbUnverified = testEnv
      .authenticatedContext(UNVERIFIED_USER.uid, UNVERIFIED_USER.token)
      .firestore();
    await assertFails(
      setDoc(doc(dbUnverified, 'contactInquiries', 'inq_unverified'), {
        userId: UNVERIFIED_USER.uid,
        senderName: 'Unverified User',
        audienceRole: 'students',
        interestedLevel: 'basic',
        trainingMode: 'online',
        message: 'Attempted inquiry from unverified email account.',
        createdAt: serverTimestamp(),
      })
    );
  });

  it('allows trusted admins registered in /admins/{uid} to review inquiries', async () => {
    const adminDb = testEnv.authenticatedContext(ADMIN_USER.uid, ADMIN_USER.token).firestore();
    await assertSucceeds(getDoc(doc(adminDb, 'contactInquiries', 'inq_existing_a')));
    await assertSucceeds(getDocs(collection(adminDb, 'contactInquiries')));
  });
});

describe('F. Master Exam Attempts, Private/Public Certificates & Admin/Trainer Controls', () => {
  it('allows verified learner to record multi-level passing attempt and atomically create private /certificates + public /certificateVerifications without exposing phone or marks', async () => {
    const dbA = testEnv.authenticatedContext(LEARNER_A.uid, LEARNER_A.token).firestore();

    await assertSucceeds(
      setDoc(doc(dbA, 'masterExamAttempts', 'att_learner_a_1'), {
        attemptId: 'att_learner_a_1',
        userId: LEARNER_A.uid,
        learnerName: 'Aarav Shrestha',
        assessmentLevel: 'advanced',
        totalQuestions: 30,
        totalCorrect: 24,
        scorePercent: 80,
        basicScore: 9,
        intermediateScore: 8,
        advancedScore: 7,
        passed: true,
        submittedAt: serverTimestamp(),
      })
    );

    const sharedTs = serverTimestamp();
    const batch = writeBatch(dbA);
    batch.set(doc(dbA, 'certificates', 'ASW-LEARNER-A-1'), {
      certificateId: 'ASW-LEARNER-A-1',
      userId: LEARNER_A.uid,
      attemptId: 'att_learner_a_1',
      learnerName: 'Aarav Shrestha',
      phoneNumber: '+9779841234567',
      certificateLevel: 'advanced',
      status: 'valid',
      issuedAt: sharedTs,
    });
    batch.set(doc(dbA, 'certificateVerifications', 'ASW-LEARNER-A-1'), {
      certificateId: 'ASW-LEARNER-A-1',
      learnerName: 'Aarav Shrestha',
      certificateLevel: 'advanced',
      status: 'valid',
      issuedAt: sharedTs,
    });
    await assertSucceeds(batch.commit());

    // Owner can read own private certificate; unauthenticated/other learners cannot
    await assertSucceeds(getDoc(doc(dbA, 'certificates', 'ASW-LEARNER-A-1')));
    const anonDb = testEnv.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(anonDb, 'certificates', 'ASW-LEARNER-A-1')));
    await assertFails(getDocs(collection(anonDb, 'certificates')));
    await assertFails(getDocs(collection(anonDb, 'masterExamAttempts')));

    // Public single-ID lookup succeeds ONLY on /certificateVerifications (zero PII, zero marks), listing denied
    await assertSucceeds(getDoc(doc(anonDb, 'certificateVerifications', 'ASW-LEARNER-A-1')));
    await assertFails(getDocs(collection(anonDb, 'certificateVerifications')));
  });

  it('blocks learners from forging certificates, storing marks in certificates, reading other phones, or accessing admin functions', async () => {
    const dbA = testEnv.authenticatedContext(LEARNER_A.uid, LEARNER_A.token).firestore();
    const dbB = testEnv.authenticatedContext(LEARNER_B.uid, LEARNER_B.token).firestore();

    // Failing basic attempt (5/10 < 60%)
    await assertSucceeds(
      setDoc(doc(dbA, 'masterExamAttempts', 'att_fail_a'), {
        attemptId: 'att_fail_a',
        userId: LEARNER_A.uid,
        learnerName: 'Aarav Shrestha',
        assessmentLevel: 'basic',
        totalQuestions: 10,
        totalCorrect: 5,
        scorePercent: 50,
        basicScore: 5,
        intermediateScore: 0,
        advancedScore: 0,
        passed: false,
        submittedAt: serverTimestamp(),
      })
    );

    // Cannot create certificate pointing to failing attempt
    const failBatch = writeBatch(dbA);
    const ts = serverTimestamp();
    failBatch.set(doc(dbA, 'certificates', 'ASB-FORGED-1'), {
      certificateId: 'ASB-FORGED-1',
      userId: LEARNER_A.uid,
      attemptId: 'att_fail_a',
      learnerName: 'Aarav Shrestha',
      phoneNumber: '+9779841234567',
      certificateLevel: 'basic',
      status: 'valid',
      issuedAt: ts,
    });
    failBatch.set(doc(dbA, 'certificateVerifications', 'ASB-FORGED-1'), {
      certificateId: 'ASB-FORGED-1',
      learnerName: 'Aarav Shrestha',
      certificateLevel: 'basic',
      status: 'valid',
      issuedAt: ts,
    });
    await assertFails(failBatch.commit());

    // Cannot read another learner's attempts or private certificate/phoneNumber
    await assertFails(getDoc(doc(dbB, 'masterExamAttempts', 'att_fail_a')));
    await assertFails(getDocs(collection(dbB, 'masterExamAttempts')));
    await assertFails(getDocs(collection(dbB, 'certificates')));

    // Learner cannot write /admins or read another user's /admins doc, or tamper with attempt
    await assertFails(setDoc(doc(dbA, 'admins', LEARNER_A.uid), { role: 'admin' }));
    await assertFails(getDoc(doc(dbA, 'admins', ADMIN_USER.uid)));
    await assertFails(
      updateDoc(doc(dbA, 'masterExamAttempts', 'att_fail_a'), {
        passed: true,
        scorePercent: 90,
      })
    );
  });

  it('allows trusted admins to read private certificates with phoneNumber and atomically update status across both collections', async () => {
    const dbA = testEnv.authenticatedContext(LEARNER_A.uid, LEARNER_A.token).firestore();
    await assertSucceeds(
      setDoc(doc(dbA, 'masterExamAttempts', 'att_admin_check'), {
        attemptId: 'att_admin_check',
        userId: LEARNER_A.uid,
        learnerName: 'Aarav Shrestha',
        assessmentLevel: 'intermediate',
        totalQuestions: 20,
        totalCorrect: 14,
        scorePercent: 70,
        basicScore: 7,
        intermediateScore: 7,
        advancedScore: 0,
        passed: true,
        submittedAt: serverTimestamp(),
      })
    );
    const sharedTs = serverTimestamp();
    const createBatch = writeBatch(dbA);
    createBatch.set(doc(dbA, 'certificates', 'ASI-ADMIN-CHK'), {
      certificateId: 'ASI-ADMIN-CHK',
      userId: LEARNER_A.uid,
      attemptId: 'att_admin_check',
      learnerName: 'Aarav Shrestha',
      phoneNumber: '+9779841234567',
      certificateLevel: 'intermediate',
      status: 'valid',
      issuedAt: sharedTs,
    });
    createBatch.set(doc(dbA, 'certificateVerifications', 'ASI-ADMIN-CHK'), {
      certificateId: 'ASI-ADMIN-CHK',
      learnerName: 'Aarav Shrestha',
      certificateLevel: 'intermediate',
      status: 'valid',
      issuedAt: sharedTs,
    });
    await assertSucceeds(createBatch.commit());

    const adminDb = testEnv.authenticatedContext(ADMIN_USER.uid, ADMIN_USER.token).firestore();
    await assertSucceeds(getDoc(doc(adminDb, 'admins', ADMIN_USER.uid)));
    await assertSucceeds(getDocs(collection(adminDb, 'masterExamAttempts')));
    await assertSucceeds(getDocs(collection(adminDb, 'certificates')));

    const revokeBatch = writeBatch(adminDb);
    revokeBatch.update(doc(adminDb, 'certificates', 'ASI-ADMIN-CHK'), { status: 'revoked' });
    revokeBatch.update(doc(adminDb, 'certificateVerifications', 'ASI-ADMIN-CHK'), {
      status: 'revoked',
    });
    await assertSucceeds(revokeBatch.commit());

    // Even admin cannot tamper with learner name or phoneNumber
    const tamperBatch = writeBatch(adminDb);
    tamperBatch.update(doc(adminDb, 'certificates', 'ASI-ADMIN-CHK'), {
      learnerName: 'Tampered Name',
    });
    await assertFails(tamperBatch.commit());
  });
});


