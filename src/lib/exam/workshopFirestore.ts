import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import { OperationType } from '../firestoreError';
import { BLUEPRINT_LIMITS, LevelId } from '../../data/platformContent';
import {
  findValidCertificateForLevel,
  MasterExamGradeResult,
  normalizeAndValidateNepalPhone,
} from './masterExamEngine';

export interface MasterExamAttemptRecord {
  attemptId: string;
  userId: string;
  learnerName: string;
  assessmentLevel: LevelId;
  totalQuestions: number;
  totalCorrect: number;
  scorePercent: number;
  basicScore: number;
  intermediateScore: number;
  advancedScore: number;
  passed: boolean;
  submittedAt?: Timestamp;
}

export type CertificateVerificationStatus = 'valid' | 'revoked';

/**
 * Private certificate record (/certificates/{certificateId}) readable only by Owner & Admin/Trainer.
 * Contains learnerName and Nepal phoneNumber; explicitly excludes all numerical marks/scores.
 */
export interface WorkshopCertificateRecord {
  certificateId: string;
  userId: string;
  attemptId: string;
  learnerName: string;
  phoneNumber: string;
  certificateLevel: LevelId;
  status: CertificateVerificationStatus;
  issuedAt?: Timestamp;
}

/**
 * Public single-ID verification summary (/certificateVerifications/{certificateId}).
 * Strictly contains zero PII (no phone/email) and zero numerical examination marks.
 */
export interface PublicCertificateSummary {
  certificateId: string;
  learnerName: string;
  certificateLevel: LevelId;
  status: CertificateVerificationStatus;
  issuedDateLabel: string;
}

export type PublicCertificateLookupResult =
  | { found: true; certificate: PublicCertificateSummary }
  | { found: false; reason: 'invalid_id' | 'not_found' | 'rules_unavailable' };

function normalizeLevelId(raw: unknown): LevelId {
  if (raw === 'basic' || raw === 'intermediate' || raw === 'advanced') {
    return raw;
  }
  return 'advanced';
}

export function buildCertificateVerificationHash(certificateId: string): string {
  return `#verify/${encodeURIComponent(certificateId.trim())}`;
}

export function buildCertificateVerificationUrl(certificateId: string): string {
  const hash = buildCertificateVerificationHash(certificateId);
  if (typeof window === 'undefined') {
    return `https://aisikau.sarbodayatech.com/${hash}`;
  }
  return `${window.location.origin}/${hash}`;
}

export function isPermissionDeniedFirestoreError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const code = (error as { code?: string }).code;
  return (
    code === 'permission-denied' ||
    error.message.includes('Missing or insufficient permissions') ||
    error.message.includes('permission-denied')
  );
}

function logStructuredFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): void {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
    },
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
}

function formatTimestampNepali(ts?: Timestamp): string {
  if (!ts || typeof ts.toDate !== 'function') {
    return new Date().toLocaleDateString('ne-NP', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  }
  return ts.toDate().toLocaleDateString('ne-NP', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

function makeValidDocId(prefix: string, seed: string): string {
  const cleanSeed = seed.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6).toUpperCase() || 'USER';
  const timePart = Date.now().toString(36).toUpperCase();
  const randPart = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${prefix}-${cleanSeed}-${timePart}-${randPart}`.slice(0, 64);
}

export async function checkUserAdminStatus(uid: string): Promise<{
  isAdmin: boolean;
  errorReason: 'none' | 'permission_denied' | 'network';
}> {
  if (!BLUEPRINT_LIMITS.VALID_ID_PATTERN.test(uid)) {
    return { isAdmin: false, errorReason: 'permission_denied' };
  }
  const path = `admins/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return { isAdmin: snap.exists(), errorReason: 'none' };
  } catch (error) {
    logStructuredFirestoreError(error, OperationType.GET, path);
    return {
      isAdmin: false,
      errorReason: isPermissionDeniedFirestoreError(error) ? 'permission_denied' : 'network',
    };
  }
}

export async function updateConfirmedDisplayName(uid: string, name: string): Promise<void> {
  const trimmed = name.trim().slice(0, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX);
  if (trimmed.length < 2) {
    throw new Error('प्रमाणपत्रका लागि मान्य पूरा नाम (कम्तीमा २ अक्षर) प्रविष्ट गर्नुहोस्।');
  }
  const path = `users/${uid}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid), {
      displayName: trimmed,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    logStructuredFirestoreError(error, OperationType.UPDATE, path);
    throw error;
  }
}

export async function loadLearnerExamRecords(uid: string): Promise<{
  attempts: MasterExamAttemptRecord[];
  certificates: WorkshopCertificateRecord[];
}> {
  const attemptsPath = 'masterExamAttempts';
  const certsPath = 'certificates';
  try {
    const [attemptsSnap, certsSnap] = await Promise.all([
      getDocs(query(collection(db, attemptsPath), where('userId', '==', uid), limit(50))),
      getDocs(query(collection(db, certsPath), where('userId', '==', uid), limit(20))),
    ]);

    const attempts = attemptsSnap.docs
      .map((d) => {
        const raw = d.data() as Partial<MasterExamAttemptRecord>;
        return {
          ...(raw as MasterExamAttemptRecord),
          assessmentLevel: normalizeLevelId(raw.assessmentLevel),
        };
      })
      .sort((a, b) => (b.submittedAt?.toMillis?.() ?? 0) - (a.submittedAt?.toMillis?.() ?? 0));

    const certificates = certsSnap.docs
      .map((d) => {
        const raw = d.data() as Partial<WorkshopCertificateRecord>;
        return {
          ...(raw as WorkshopCertificateRecord),
          certificateLevel: normalizeLevelId(raw.certificateLevel),
          phoneNumber: typeof raw.phoneNumber === 'string' ? raw.phoneNumber : '',
        };
      })
      .sort((a, b) => (b.issuedAt?.toMillis?.() ?? 0) - (a.issuedAt?.toMillis?.() ?? 0));

    return { attempts, certificates };
  } catch (error) {
    logStructuredFirestoreError(error, OperationType.LIST, attemptsPath);
    throw error;
  }
}

export async function saveMasterExamAttemptAndCertificate(params: {
  uid: string;
  learnerName: string;
  phoneNumber: string;
  assessmentLevel: LevelId;
  grade: MasterExamGradeResult;
  existingValidCertificate?: WorkshopCertificateRecord | null;
}): Promise<{
  attempt: MasterExamAttemptRecord;
  certificate: WorkshopCertificateRecord | null;
  issuedNewCertificate: boolean;
}> {
  const { uid, learnerName, phoneNumber, assessmentLevel, grade, existingValidCertificate } = params;
  const trimmedName = learnerName.trim().slice(0, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX);
  if (trimmedName.length < 2) {
    throw new Error('कृपया कम्तीमा २ अक्षरको मान्य पूरा नाम प्रविष्ट गर्नुहोस्।');
  }
  if (!BLUEPRINT_LIMITS.VALID_ID_PATTERN.test(uid)) {
    throw new Error('अमान्य प्रयोगकर्ता पहिचान।');
  }
  const phoneCheck = normalizeAndValidateNepalPhone(phoneNumber);
  if (!phoneCheck.valid) {
    throw new Error(phoneCheck.error);
  }

  const basicScore =
    assessmentLevel === 'basic' || assessmentLevel === 'intermediate' || assessmentLevel === 'advanced'
      ? grade.levelBreakdown.basic.correctCount
      : 0;
  const intermediateScore =
    assessmentLevel === 'intermediate' || assessmentLevel === 'advanced'
      ? grade.levelBreakdown.intermediate.correctCount
      : 0;
  const advancedScore =
    assessmentLevel === 'advanced' ? grade.levelBreakdown.advanced.correctCount : 0;

  const attemptId = makeValidDocId('ATT', uid);
  const attemptPath = `masterExamAttempts/${attemptId}`;
  const attemptDocPayload = {
    attemptId,
    userId: uid,
    learnerName: trimmedName,
    assessmentLevel,
    totalQuestions: grade.totalQuestions,
    totalCorrect: grade.totalCorrect,
    scorePercent: grade.scorePercent,
    basicScore,
    intermediateScore,
    advancedScore,
    passed: grade.passed,
    submittedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'masterExamAttempts', attemptId), attemptDocPayload);
  } catch (error) {
    logStructuredFirestoreError(error, OperationType.CREATE, attemptPath);
    throw error;
  }

  const savedAttempt: MasterExamAttemptRecord = {
    attemptId,
    userId: uid,
    learnerName: trimmedName,
    assessmentLevel,
    totalQuestions: grade.totalQuestions,
    totalCorrect: grade.totalCorrect,
    scorePercent: grade.scorePercent,
    basicScore,
    intermediateScore,
    advancedScore,
    passed: grade.passed,
    submittedAt: Timestamp.now(),
  };

  if (!grade.passed) {
    return { attempt: savedAttempt, certificate: null, issuedNewCertificate: false };
  }

  // Keep one valid certificate per participant per level (avoid unnecessary duplicates on retake).
  let existingForLevel: WorkshopCertificateRecord | null =
    existingValidCertificate &&
    existingValidCertificate.status === 'valid' &&
    normalizeLevelId(existingValidCertificate.certificateLevel) === assessmentLevel
      ? existingValidCertificate
      : null;

  if (!existingForLevel) {
    try {
      const existingCertSnap = await getDocs(
        query(collection(db, 'certificates'), where('userId', '==', uid), limit(20))
      );
      const loadedCerts = existingCertSnap.docs.map((d) => {
        const raw = d.data() as Partial<WorkshopCertificateRecord>;
        return {
          ...(raw as WorkshopCertificateRecord),
          certificateLevel: normalizeLevelId(raw.certificateLevel),
        };
      });
      existingForLevel = findValidCertificateForLevel(loadedCerts, assessmentLevel);
    } catch {
      // Proceed if pre-check query is temporarily unavailable; existingValidCertificate still protects state
    }
  }

  if (existingForLevel) {
    return {
      attempt: savedAttempt,
      certificate: existingForLevel,
      issuedNewCertificate: false,
    };
  }

  const levelPrefix =
    assessmentLevel === 'basic'
      ? 'ASB'
      : assessmentLevel === 'intermediate'
        ? 'ASI'
        : 'ASW';
  const certificateId = makeValidDocId(levelPrefix, uid);
  const certPath = `certificates/${certificateId}`;
  const sharedIssuedAt = serverTimestamp();

  const privateCertPayload = {
    certificateId,
    userId: uid,
    attemptId,
    learnerName: trimmedName,
    phoneNumber: phoneCheck.normalized,
    certificateLevel: assessmentLevel,
    status: 'valid' as const,
    issuedAt: sharedIssuedAt,
  };

  const publicVerificationPayload = {
    certificateId,
    learnerName: trimmedName,
    certificateLevel: assessmentLevel,
    status: 'valid' as const,
    issuedAt: sharedIssuedAt,
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'certificates', certificateId), privateCertPayload);
    batch.set(doc(db, 'certificateVerifications', certificateId), publicVerificationPayload);
    await batch.commit();
  } catch (error) {
    logStructuredFirestoreError(error, OperationType.CREATE, certPath);
    throw error;
  }

  const savedCert: WorkshopCertificateRecord = {
    certificateId,
    userId: uid,
    attemptId,
    learnerName: trimmedName,
    phoneNumber: phoneCheck.normalized,
    certificateLevel: assessmentLevel,
    status: 'valid',
    issuedAt: Timestamp.now(),
  };

  return {
    attempt: savedAttempt,
    certificate: savedCert,
    issuedNewCertificate: true,
  };
}

/**
 * Public single-document lookup by Certificate ID from /certificateVerifications/{certificateId}.
 * Returns only minimum necessary non-PII, mark-free public fields.
 */
export async function lookupPublicCertificate(
  rawCertificateId: string
): Promise<PublicCertificateLookupResult> {
  const certificateId = rawCertificateId.trim();
  if (!certificateId || !BLUEPRINT_LIMITS.VALID_ID_PATTERN.test(certificateId)) {
    return { found: false, reason: 'invalid_id' };
  }
  const path = `certificateVerifications/${certificateId}`;
  try {
    const snap = await getDoc(doc(db, 'certificateVerifications', certificateId));
    if (!snap.exists()) {
      return { found: false, reason: 'not_found' };
    }
    const raw = snap.data() as Partial<WorkshopCertificateRecord>;
    if (
      typeof raw.learnerName !== 'string' ||
      (raw.status !== 'valid' && raw.status !== 'revoked')
    ) {
      return { found: false, reason: 'not_found' };
    }
    return {
      found: true,
      certificate: {
        certificateId: raw.certificateId || certificateId,
        learnerName: raw.learnerName,
        certificateLevel: normalizeLevelId(raw.certificateLevel),
        status: raw.status,
        issuedDateLabel: formatTimestampNepali(raw.issuedAt),
      },
    };
  } catch (error) {
    logStructuredFirestoreError(error, OperationType.GET, path);
    return {
      found: false,
      reason: isPermissionDeniedFirestoreError(error) ? 'rules_unavailable' : 'not_found',
    };
  }
}

export async function loadAdminWorkshopOverview(): Promise<{
  attempts: MasterExamAttemptRecord[];
  certificates: WorkshopCertificateRecord[];
}> {
  const attemptsPath = 'masterExamAttempts';
  const certsPath = 'certificates';
  try {
    const [attemptsSnap, certsSnap] = await Promise.all([
      getDocs(query(collection(db, attemptsPath), limit(150))),
      getDocs(query(collection(db, certsPath), limit(150))),
    ]);

    const attempts = attemptsSnap.docs
      .map((d) => {
        const raw = d.data() as Partial<MasterExamAttemptRecord>;
        return {
          ...(raw as MasterExamAttemptRecord),
          assessmentLevel: normalizeLevelId(raw.assessmentLevel),
        };
      })
      .sort((a, b) => (b.submittedAt?.toMillis?.() ?? 0) - (a.submittedAt?.toMillis?.() ?? 0));

    const certificates = certsSnap.docs
      .map((d) => {
        const raw = d.data() as Partial<WorkshopCertificateRecord>;
        return {
          ...(raw as WorkshopCertificateRecord),
          certificateLevel: normalizeLevelId(raw.certificateLevel),
          phoneNumber: typeof raw.phoneNumber === 'string' ? raw.phoneNumber : '',
        };
      })
      .sort((a, b) => (b.issuedAt?.toMillis?.() ?? 0) - (a.issuedAt?.toMillis?.() ?? 0));

    return { attempts, certificates };
  } catch (error) {
    logStructuredFirestoreError(error, OperationType.LIST, attemptsPath);
    throw error;
  }
}

export async function adminSetCertificateStatus(
  certificateId: string,
  nextStatus: CertificateVerificationStatus
): Promise<void> {
  const path = `certificates/${certificateId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'certificates', certificateId), { status: nextStatus });
    batch.update(doc(db, 'certificateVerifications', certificateId), { status: nextStatus });
    await batch.commit();
  } catch (error) {
    logStructuredFirestoreError(error, OperationType.UPDATE, path);
    throw error;
  }
}

