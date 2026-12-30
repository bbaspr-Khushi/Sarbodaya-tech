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
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';

/**
 * Firestore Security Rules Emulator Test Suite — Phase 1.3
 * Validates `proposed/institutional-firestore.rules` (NOT live `/firestore.rules`).
 *
 * Run with:
 *   firebase emulators:exec --only firestore "npx tsx --test tests/institutionalFirestoreRules.emulator.test.ts"
 *
 * Requires Java runtime (JRE/JDK) for the local Firestore Emulator.
 */

const PROJECT_ID = 'ai-sikau-institutional-rules-test';
const RULES_PATH = path.resolve(process.cwd(), 'proposed/institutional-firestore.rules');

const OWNER_ADMIN = {
  uid: 'owner_admin',
  token: {
    email: 'bbaspr@gmail.com',
    email_verified: true,
    firebase: { sign_in_provider: 'google.com' as const },
  },
};

const STAFF_ADMIN = {
  uid: 'staff_admin_1',
  token: {
    email: 'staff@sarbodayatech.com',
    email_verified: true,
  },
};

const PUBLIC_USER = {
  uid: 'learner_public',
  token: {
    email: 'learner@example.com',
    email_verified: true,
  },
};

const INST_ID = 'baglung-ward-10';
const OTHER_INST_ID = 'other-partner-inst';
const PROG_DRAFT_ID = 'baglung-ward-10-ai-workshop';
const PROG_ACTIVE_ID = 'prog-active-1';
const PROG_SECOND_ID = 'prog-second-2';
const PROG_COMPLETED_ID = 'prog-completed-open';
const PROG_EXPIRED_ID = 'prog-completed-expired';
const PROG_MISSING_TS_ID = 'prog-completed-no-ts';
const PROG_ARCHIVED_ID = 'prog-archived-1';

const REG_ELIGIBLE_ID = 'reg-eligible-1';
const REG_PENDING_ID = 'reg-pending-1';
const REG_REJECTED_ID = 'reg-rejected-1';
const REG_ISSUED_ID = 'reg-issued-1';

let testEnv: RulesTestEnvironment;

function futureTimestamp(daysAhead: number): Timestamp {
  return Timestamp.fromMillis(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
}

function pastTimestamp(daysAgo: number): Timestamp {
  return Timestamp.fromMillis(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
}

function baseInstitution(id: string, status: 'active' | 'inactive' = 'active') {
  return {
    institutionId: id,
    nameNe: 'बागलुङ नगरपालिका, वडा नं. १०',
    nameEn: 'Baglung Municipality, Ward No. 10',
    institutionType: 'Ward',
    signatoryName: 'Tilak Bahadur Thapa',
    signatoryDesignation: 'Ward Chairperson',
    address: 'Bhakunde, Baglung',
    contactEmail: 'ward10@baglungmun.gov.np',
    contactPhone: '9857620010',
    status,
    agreementStatus: 'SIGNED',
    agreementCompleted: true,
    createdAt: pastTimestamp(30),
    updatedAt: pastTimestamp(30),
  };
}

function baseProgram(overrides: Record<string, unknown> = {}) {
  return {
    programId: PROG_DRAFT_ID,
    institutionId: INST_ID,
    titleNe: 'व्यावहारिक एआई तथा डिजिटल साक्षरता कार्यशाला',
    titleEn: 'Practical AI & Digital Literacy Workshop',
    programType: 'Workshop',
    description: 'Official institutional workshop prepared in pre-launch state.',
    startDate: '2026-12-01',
    endDate: '2026-12-03',
    venueOrMode: 'Baglung Ward 10 Office Hall',
    registrationOpenDate: '2026-11-15',
    registrationCloseDate: '2026-11-30',
    registrationStatus: 'Closed',
    eligibilityRequirements: 'Full attendance and practical completion.',
    programStatus: 'Draft',
    isActivated: false,
    createdAt: pastTimestamp(10),
    updatedAt: pastTimestamp(10),
    ...overrides,
  };
}

function baseRegistration(overrides: Record<string, unknown> = {}) {
  return {
    registrationId: REG_ELIGIBLE_ID,
    programId: PROG_COMPLETED_ID,
    institutionId: INST_ID,
    learnerNameNe: 'राम बहादुर क्षेत्री',
    learnerNameEn: 'Ram Bahadur Chhetri',
    email: 'ram@example.com',
    contactNumber: '9841000001',
    address: 'Ward 10, Baglung',
    registrationSource: 'PUBLIC',
    status: 'CERTIFICATE_ELIGIBLE',
    attendancePresent: true,
    courseCompleted: true,
    registeredAt: pastTimestamp(5),
    updatedAt: pastTimestamp(2),
    ...overrides,
  };
}

before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: fs.readFileSync(RULES_PATH, 'utf8'),
    },
  });
});

after(async () => {
  await testEnv?.cleanup();
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'admins', STAFF_ADMIN.uid), { active: true });
    await setDoc(doc(db, 'institutions', INST_ID), baseInstitution(INST_ID, 'active'));
    await setDoc(doc(db, 'institutions', OTHER_INST_ID), baseInstitution(OTHER_INST_ID, 'active'));

    // Baglung Ward 10 remains strictly READY BUT DISABLED (Draft / unactivated / Closed)
    await setDoc(doc(db, 'institutionalPrograms', PROG_DRAFT_ID), baseProgram());

    // Activated program with open registration window
    await setDoc(
      doc(db, 'institutionalPrograms', PROG_ACTIVE_ID),
      baseProgram({
        programId: PROG_ACTIVE_ID,
        programStatus: 'Active',
        registrationStatus: 'Open',
        isActivated: true,
        activatedBy: OWNER_ADMIN.uid,
        registrationOpenDateTs: pastTimestamp(2),
        registrationCloseDateTs: futureTimestamp(5),
      })
    );
    await setDoc(doc(db, 'institutionalSettings', 'globalState'), {
      activeProgramId: PROG_ACTIVE_ID,
      updatedBy: OWNER_ADMIN.uid,
      updatedAt: pastTimestamp(2),
    });

    // Second Draft program for concurrency/single-active lock tests
    await setDoc(
      doc(db, 'institutionalPrograms', PROG_SECOND_ID),
      baseProgram({
        programId: PROG_SECOND_ID,
        institutionId: OTHER_INST_ID,
      })
    );

    // Completed program inside valid certificate window
    await setDoc(
      doc(db, 'institutionalPrograms', PROG_COMPLETED_ID),
      baseProgram({
        programId: PROG_COMPLETED_ID,
        programStatus: 'Completed',
        registrationStatus: 'Closed',
        isActivated: true,
        certificateWindowDays: 30,
        certificateWindowClosesAtTs: futureTimestamp(15),
      })
    );

    // Completed program with expired certificate window
    await setDoc(
      doc(db, 'institutionalPrograms', PROG_EXPIRED_ID),
      baseProgram({
        programId: PROG_EXPIRED_ID,
        programStatus: 'Completed',
        registrationStatus: 'Closed',
        isActivated: true,
        certificateWindowDays: 7,
        certificateWindowClosesAtTs: pastTimestamp(1),
      })
    );

    // Completed program missing certificateWindowClosesAtTs (must fail closed)
    await setDoc(
      doc(db, 'institutionalPrograms', PROG_MISSING_TS_ID),
      baseProgram({
        programId: PROG_MISSING_TS_ID,
        programStatus: 'Completed',
        registrationStatus: 'Closed',
        isActivated: true,
      })
    );

    // Archived program for reopen tests
    await setDoc(
      doc(db, 'institutionalPrograms', PROG_ARCHIVED_ID),
      baseProgram({
        programId: PROG_ARCHIVED_ID,
        programStatus: 'Archived',
        registrationStatus: 'Closed',
        isActivated: true,
        archivedAt: new Date().toISOString(),
      })
    );

    await setDoc(doc(db, 'institutionalRegistrations', REG_ELIGIBLE_ID), baseRegistration());
    await setDoc(
      doc(db, 'institutionalRegistrations', REG_PENDING_ID),
      baseRegistration({
        registrationId: REG_PENDING_ID,
        status: 'PENDING',
        attendancePresent: false,
        courseCompleted: false,
      })
    );
    await setDoc(
      doc(db, 'institutionalRegistrations', REG_REJECTED_ID),
      baseRegistration({
        registrationId: REG_REJECTED_ID,
        status: 'REJECTED',
        attendancePresent: false,
        courseCompleted: false,
      })
    );
    await setDoc(
      doc(db, 'institutionalRegistrations', REG_ISSUED_ID),
      baseRegistration({
        registrationId: REG_ISSUED_ID,
        status: 'CERTIFICATE_ISSUED',
      })
    );
  });
});

describe('Proposed Institutional Firestore Rules — Phase 1.3', () => {
  it('blocks unauthorized users from activating a program or reading Draft/institution PII', async () => {
    const publicDb = testEnv.authenticatedContext(PUBLIC_USER.uid, PUBLIC_USER.token).firestore();
    const unauthDb = testEnv.unauthenticatedContext().firestore();

    await assertFails(
      updateDoc(doc(publicDb, 'institutionalPrograms', PROG_DRAFT_ID), {
        programStatus: 'Active',
        registrationStatus: 'Open',
        isActivated: true,
        activatedBy: PUBLIC_USER.uid,
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(getDoc(doc(unauthDb, 'institutions', INST_ID)));
    await assertFails(getDoc(doc(publicDb, 'institutions', INST_ID)));
    await assertFails(getDoc(doc(unauthDb, 'institutionalPrograms', PROG_DRAFT_ID)));
    await assertSucceeds(getDoc(doc(unauthDb, 'institutionalPrograms', PROG_ACTIVE_ID)));
  });

  it('blocks public and non-admin users from reading or listing private registrations', async () => {
    const unauthDb = testEnv.unauthenticatedContext().firestore();
    const publicDb = testEnv.authenticatedContext(PUBLIC_USER.uid, PUBLIC_USER.token).firestore();
    const adminDb = testEnv.authenticatedContext(OWNER_ADMIN.uid, OWNER_ADMIN.token).firestore();

    await assertFails(getDoc(doc(unauthDb, 'institutionalRegistrations', REG_ELIGIBLE_ID)));
    await assertFails(getDocs(collection(unauthDb, 'institutionalRegistrations')));
    await assertFails(getDoc(doc(publicDb, 'institutionalRegistrations', REG_ELIGIBLE_ID)));
    await assertFails(getDocs(collection(publicDb, 'institutionalRegistrations')));
    await assertSucceeds(getDoc(doc(adminDb, 'institutionalRegistrations', REG_ELIGIBLE_ID)));
  });

  it('blocks public self-approval or setting attendancePresent/courseCompleted on registration create', async () => {
    const publicDb = testEnv.authenticatedContext(PUBLIC_USER.uid, PUBLIC_USER.token).firestore();

    // Valid PUBLIC pending registration succeeds on active open program
    await assertSucceeds(
      setDoc(
        doc(publicDb, 'institutionalRegistrations', 'reg-pub-ok'),
        baseRegistration({
          registrationId: 'reg-pub-ok',
          programId: PROG_ACTIVE_ID,
          status: 'PENDING',
          attendancePresent: false,
          courseCompleted: false,
          registeredAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      )
    );

    // Self-approved fails
    await assertFails(
      setDoc(
        doc(publicDb, 'institutionalRegistrations', 'reg-pub-approved'),
        baseRegistration({
          registrationId: 'reg-pub-approved',
          programId: PROG_ACTIVE_ID,
          status: 'APPROVED',
          attendancePresent: false,
          courseCompleted: false,
          registeredAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      )
    );

    // Forged attendancePresent fails
    await assertFails(
      setDoc(
        doc(publicDb, 'institutionalRegistrations', 'reg-pub-att'),
        baseRegistration({
          registrationId: 'reg-pub-att',
          programId: PROG_ACTIVE_ID,
          status: 'PENDING',
          attendancePresent: true,
          courseCompleted: false,
          registeredAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      )
    );
  });

  it('blocks registrations on unactivated Draft Baglung Ward 10, Closed, or out-of-window programs', async () => {
    const adminDb = testEnv.authenticatedContext(OWNER_ADMIN.uid, OWNER_ADMIN.token).firestore();
    const publicDb = testEnv.authenticatedContext(PUBLIC_USER.uid, PUBLIC_USER.token).firestore();

    // Draft Baglung Ward 10 blocked even for Admin
    await assertFails(
      setDoc(
        doc(adminDb, 'institutionalRegistrations', 'reg-draft-fail'),
        baseRegistration({
          registrationId: 'reg-draft-fail',
          programId: PROG_DRAFT_ID,
          registrationSource: 'ADMIN',
          status: 'APPROVED',
          registeredAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      )
    );

    // Closed Completed program blocked
    await assertFails(
      setDoc(
        doc(publicDb, 'institutionalRegistrations', 'reg-closed-fail'),
        baseRegistration({
          registrationId: 'reg-closed-fail',
          programId: PROG_COMPLETED_ID,
          status: 'PENDING',
          attendancePresent: false,
          courseCompleted: false,
          registeredAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      )
    );

    // Expired registrationCloseDateTs blocked
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await updateDoc(doc(ctx.firestore(), 'institutionalPrograms', PROG_ACTIVE_ID), {
        registrationCloseDateTs: pastTimestamp(1),
      });
    });
    await assertFails(
      setDoc(
        doc(publicDb, 'institutionalRegistrations', 'reg-window-fail'),
        baseRegistration({
          registrationId: 'reg-window-fail',
          programId: PROG_ACTIVE_ID,
          status: 'PENDING',
          attendancePresent: false,
          courseCompleted: false,
          registeredAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      )
    );
  });

  it('blocks direct unauthorized SDK writes to institutions, programs, certificates, and globalState', async () => {
    const publicDb = testEnv.authenticatedContext(PUBLIC_USER.uid, PUBLIC_USER.token).firestore();

    await assertFails(setDoc(doc(publicDb, 'institutions', 'hack-inst'), baseInstitution('hack-inst')));
    await assertFails(setDoc(doc(publicDb, 'institutionalPrograms', 'hack-prog'), baseProgram({ programId: 'hack-prog', createdAt: serverTimestamp(), updatedAt: serverTimestamp() })));
    await assertFails(
      setDoc(doc(publicDb, 'institutionalCertificates', 'INST-HACK-1'), {
        certificateId: 'INST-HACK-1',
        registrationId: REG_ELIGIBLE_ID,
        programId: PROG_COMPLETED_ID,
        institutionId: INST_ID,
        learnerName: 'Attacker',
        programTitle: 'Workshop',
        institutionName: 'Ward 10',
        institutionType: 'Ward',
        signatoryName: 'Chair',
        signatoryDesignation: 'Ward Chairperson',
        issuedAt: serverTimestamp(),
        status: 'valid',
      })
    );
    await assertFails(
      setDoc(doc(publicDb, 'institutionalSettings', 'globalState'), {
        activeProgramId: '',
        updatedBy: PUBLIC_USER.uid,
        updatedAt: serverTimestamp(),
      })
    );
  });

  it('blocks issuance for ineligible participants, expired window, missing timestamp, or non-atomic writes', async () => {
    const adminDb = testEnv.authenticatedContext(STAFF_ADMIN.uid, STAFF_ADMIN.token).firestore();

    const makeCertBatch = (certId: string, programId: string, registrationId: string, options?: { skipVerify?: boolean; wrongTitle?: boolean; skipRegFlip?: boolean }) => {
      const batch = writeBatch(adminDb);
      const issuedTs = serverTimestamp();
      batch.set(doc(adminDb, 'institutionalCertificates', certId), {
        certificateId: certId,
        registrationId,
        programId,
        institutionId: INST_ID,
        learnerName: 'Ram Bahadur Chhetri',
        programTitle: 'Practical AI & Digital Literacy Workshop',
        institutionName: 'Baglung Municipality, Ward No. 10',
        institutionType: 'Ward',
        signatoryName: 'Tilak Bahadur Thapa',
        signatoryDesignation: 'Ward Chairperson',
        issuedAt: issuedTs,
        status: 'valid',
      });
      if (!options?.skipVerify) {
        batch.set(doc(adminDb, 'certificateVerifications', certId), {
          certificateId: certId,
          learnerName: 'Ram Bahadur Chhetri',
          certificateLevel: 'institutional',
          certificateType: 'ward_official',
          status: 'valid',
          issuedAt: issuedTs,
          institutionName: 'Baglung Municipality, Ward No. 10',
          programTitle: options?.wrongTitle
            ? 'Tampered Title'
            : 'Practical AI & Digital Literacy Workshop',
        });
      }
      if (!options?.skipRegFlip) {
        batch.update(doc(adminDb, 'institutionalRegistrations', registrationId), {
          status: 'CERTIFICATE_ISSUED',
          updatedAt: serverTimestamp(),
        });
      }
      return batch;
    };

    // Ineligible PENDING / REJECTED
    await assertFails(makeCertBatch('INST-FAIL-PEND', PROG_COMPLETED_ID, REG_PENDING_ID).commit());
    await assertFails(makeCertBatch('INST-FAIL-REJ', PROG_COMPLETED_ID, REG_REJECTED_ID).commit());

    // Expired certificateWindowClosesAtTs
    await assertFails(makeCertBatch('INST-FAIL-EXP', PROG_EXPIRED_ID, REG_ELIGIBLE_ID).commit());

    // Missing certificateWindowClosesAtTs (fail closed)
    await assertFails(makeCertBatch('INST-FAIL-NOTS', PROG_MISSING_TS_ID, REG_ELIGIBLE_ID).commit());

    // Non-atomic: missing verification doc, mismatched title, or missing registration flip
    await assertFails(makeCertBatch('INST-FAIL-NOVER', PROG_COMPLETED_ID, REG_ELIGIBLE_ID, { skipVerify: true }).commit());
    await assertFails(makeCertBatch('INST-FAIL-TITLE', PROG_COMPLETED_ID, REG_ELIGIBLE_ID, { wrongTitle: true }).commit());
    await assertFails(makeCertBatch('INST-FAIL-NOFLIP', PROG_COMPLETED_ID, REG_ELIGIBLE_ID, { skipRegFlip: true }).commit());

    // Valid atomic issuance succeeds for authorized STAFF_ADMIN in /admins/{uid}
    await assertSucceeds(makeCertBatch('INST-OK-1', PROG_COMPLETED_ID, REG_ELIGIBLE_ID).commit());
  });

  it('locks registrations once CERTIFICATE_ISSUED', async () => {
    const adminDb = testEnv.authenticatedContext(OWNER_ADMIN.uid, OWNER_ADMIN.token).firestore();
    await assertFails(
      updateDoc(doc(adminDb, 'institutionalRegistrations', REG_ISSUED_ID), {
        status: 'REJECTED',
        updatedAt: serverTimestamp(),
      })
    );
  });

  it('enforces atomic single-active globalState lock when activating a second program', async () => {
    const adminDb = testEnv.authenticatedContext(OWNER_ADMIN.uid, OWNER_ADMIN.token).firestore();

    // Activating a second program while PROG_ACTIVE_ID holds the lock fails
    const conflictBatch = writeBatch(adminDb);
    conflictBatch.set(doc(adminDb, 'institutionalSettings', 'globalState'), {
      activeProgramId: PROG_SECOND_ID,
      updatedBy: OWNER_ADMIN.uid,
      updatedAt: serverTimestamp(),
    });
    conflictBatch.update(doc(adminDb, 'institutionalPrograms', PROG_SECOND_ID), {
      programStatus: 'Active',
      registrationStatus: 'Open',
      isActivated: true,
      activatedBy: OWNER_ADMIN.uid,
      updatedAt: serverTimestamp(),
    });
    await assertFails(conflictBatch.commit());

    // Releasing PROG_ACTIVE_ID lock atomically with completion succeeds
    const completeBatch = writeBatch(adminDb);
    completeBatch.set(doc(adminDb, 'institutionalSettings', 'globalState'), {
      activeProgramId: '',
      updatedBy: OWNER_ADMIN.uid,
      updatedAt: serverTimestamp(),
    });
    completeBatch.update(doc(adminDb, 'institutionalPrograms', PROG_ACTIVE_ID), {
      programStatus: 'Completed',
      registrationStatus: 'Closed',
      certificateWindowDays: 30,
      certificateWindowClosesAtTs: futureTimestamp(30),
      updatedAt: serverTimestamp(),
    });
    await assertSucceeds(completeBatch.commit());

    // Activating PROG_SECOND_ID now succeeds atomically
    const activateSecondBatch = writeBatch(adminDb);
    activateSecondBatch.set(doc(adminDb, 'institutionalSettings', 'globalState'), {
      activeProgramId: PROG_SECOND_ID,
      updatedBy: OWNER_ADMIN.uid,
      updatedAt: serverTimestamp(),
    });
    activateSecondBatch.update(doc(adminDb, 'institutionalPrograms', PROG_SECOND_ID), {
      programStatus: 'Active',
      registrationStatus: 'Open',
      isActivated: true,
      activatedBy: OWNER_ADMIN.uid,
      updatedAt: serverTimestamp(),
    });
    await assertSucceeds(activateSecondBatch.commit());
  });

  it('requires reason, admin uid, Closed registration, and future window when reopening Archived programs', async () => {
    const adminDb = testEnv.authenticatedContext(OWNER_ADMIN.uid, OWNER_ADMIN.token).firestore();

    // Missing future timestamp fails
    await assertFails(
      updateDoc(doc(adminDb, 'institutionalPrograms', PROG_ARCHIVED_ID), {
        programStatus: 'Completed',
        registrationStatus: 'Closed',
        reopenReason: 'Late verified participants',
        reopenedBy: OWNER_ADMIN.uid,
        reopenedAt: new Date().toISOString(),
        certificateWindowClosesAtTs: pastTimestamp(1),
        updatedAt: serverTimestamp(),
      })
    );

    // Valid reopen succeeds
    await assertSucceeds(
      updateDoc(doc(adminDb, 'institutionalPrograms', PROG_ARCHIVED_ID), {
        programStatus: 'Completed',
        registrationStatus: 'Closed',
        reopenReason: 'Late verified participants approved by Ward',
        reopenedBy: OWNER_ADMIN.uid,
        reopenedAt: new Date().toISOString(),
        certificateWindowClosesAtTs: futureTimestamp(7),
        updatedAt: serverTimestamp(),
      })
    );
  });

  it('preserves Regular LMS (AISIKAU_LMS) issuance and historical ward_official single-ID verification', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'masterExamAttempts', 'att-lms-1'), {
        attemptId: 'att-lms-1',
        userId: PUBLIC_USER.uid,
        learnerName: 'Sita Sharma',
        assessmentLevel: 'basic',
        totalQuestions: 10,
        totalCorrect: 8,
        scorePercent: 80,
        basicScore: 8,
        intermediateScore: 0,
        advancedScore: 0,
        passed: true,
        submittedAt: pastTimestamp(1),
      });
      // Legacy ward_official verification record missing certificateType
      await setDoc(doc(db, 'certificateVerifications', 'LEGACY-WARD-001'), {
        certificateId: 'LEGACY-WARD-001',
        learnerName: 'Hari Prasad',
        certificateLevel: 'basic',
        status: 'valid',
        issuedAt: pastTimestamp(100),
      });
    });

    const learnerDb = testEnv.authenticatedContext(PUBLIC_USER.uid, PUBLIC_USER.token).firestore();
    const unauthDb = testEnv.unauthenticatedContext().firestore();

    // Regular LMS certificate creation paired with certificateVerifications still succeeds
    const ts = serverTimestamp();
    const lmsBatch = writeBatch(learnerDb);
    lmsBatch.set(doc(learnerDb, 'certificates', 'LMS-CERT-001'), {
      certificateId: 'LMS-CERT-001',
      userId: PUBLIC_USER.uid,
      attemptId: 'att-lms-1',
      learnerName: 'Sita Sharma',
      phoneNumber: '9841234567',
      certificateLevel: 'basic',
      certificateType: 'AISIKAU_LMS',
      status: 'valid',
      issuedAt: ts,
    });
    lmsBatch.set(doc(learnerDb, 'certificateVerifications', 'LMS-CERT-001'), {
      certificateId: 'LMS-CERT-001',
      learnerName: 'Sita Sharma',
      certificateLevel: 'basic',
      certificateType: 'AISIKAU_LMS',
      status: 'valid',
      issuedAt: ts,
    });
    await assertSucceeds(lmsBatch.commit());

    // Historical ward_official verification remains readable via single-ID get and blocked on list
    await assertSucceeds(getDoc(doc(unauthDb, 'certificateVerifications', 'LEGACY-WARD-001')));
    await assertFails(getDocs(collection(unauthDb, 'certificateVerifications')));
  });
});
