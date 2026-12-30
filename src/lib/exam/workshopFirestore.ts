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
import { SiteSettingsAvailabilityStatus } from './certificateEligibility';
import {
  CertificateType,
  normalizeCertificateType,
} from './regularCertificateEligibility';
import {
  buildPiiFreeIssuanceDiagnostic,
  mapRegularIssuanceError,
  RegularCertificateIssuanceError,
} from './regularIssuanceErrors';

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
  certificateType?: CertificateType;
  /** Read-only raw stored value preserved for Admin audit badges (never written to Firestore). */
  rawCertificateType?: string;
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
  certificateType: CertificateType;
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
    return `https://www.sarbodaya.com.np/${hash}`;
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

export function makeValidDocId(prefix: string, seed: string): string {
  const cleanSeed = seed.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6).toUpperCase() || 'USER';
  const timePart = Date.now().toString(36).toUpperCase();
  const randPart = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${prefix}-${cleanSeed}-${timePart}-${randPart}`.slice(0, 64);
}

export const BOOTSTRAPPED_ADMIN_EMAILS = ['bbaspr@gmail.com'] as const;

export function isBootstrappedAdminEmail(
  email?: string | null,
  emailVerified?: boolean | null
): boolean {
  return Boolean(
    emailVerified &&
      email &&
      BOOTSTRAPPED_ADMIN_EMAILS.includes(
        email.trim().toLowerCase() as (typeof BOOTSTRAPPED_ADMIN_EMAILS)[number]
      )
  );
}

export async function checkUserAdminStatus(
  uid: string,
  email?: string | null,
  emailVerified?: boolean | null
): Promise<{
  isAdmin: boolean;
  errorReason: 'none' | 'permission_denied' | 'network';
}> {
  if (isBootstrappedAdminEmail(email, emailVerified)) {
    return { isAdmin: true, errorReason: 'none' };
  }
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
          attemptId: raw.attemptId || d.id,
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
          certificateType: normalizeCertificateType(raw.certificateType),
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

export function findMatchingPassingAttemptForCertificate(
  attempts: Pick<
    MasterExamAttemptRecord,
    'attemptId' | 'assessmentLevel' | 'passed' | 'learnerName'
  >[],
  certificate: Pick<WorkshopCertificateRecord, 'attemptId' | 'certificateLevel'>
): Pick<
  MasterExamAttemptRecord,
  'attemptId' | 'assessmentLevel' | 'passed' | 'learnerName'
> | null {
  const exactMatch = attempts.find(
    (a) =>
      a.passed === true &&
      a.assessmentLevel === certificate.certificateLevel &&
      a.attemptId === certificate.attemptId
  );
  if (exactMatch) return exactMatch;

  return (
    attempts.find(
      (a) => a.passed === true && a.assessmentLevel === certificate.certificateLevel
    ) ?? null
  );
}

/**
 * Registers an existing local-only valid certificate into both private /certificates/{id}
 * and public /certificateVerifications/{id} using the learner's verified passing Firestore attempt.
 */
export async function syncLocalCertificateToFirestore(params: {
  uid: string;
  localCert: WorkshopCertificateRecord;
  remoteAttempts: MasterExamAttemptRecord[];
  fallbackLearnerName?: string;
}): Promise<WorkshopCertificateRecord | null> {
  const { uid, localCert, remoteAttempts, fallbackLearnerName } = params;
  if (
    !BLUEPRINT_LIMITS.VALID_ID_PATTERN.test(uid) ||
    !BLUEPRINT_LIMITS.VALID_ID_PATTERN.test(localCert.certificateId) ||
    localCert.userId !== uid ||
    localCert.status !== 'valid'
  ) {
    return null;
  }

  const matchingAttempt = findMatchingPassingAttemptForCertificate(remoteAttempts, localCert);
  if (!matchingAttempt || !BLUEPRINT_LIMITS.VALID_ID_PATTERN.test(matchingAttempt.attemptId)) {
    return null;
  }

  const rawName = (
    localCert.learnerName ||
    matchingAttempt.learnerName ||
    fallbackLearnerName ||
    ''
  )
    .trim()
    .slice(0, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX);
  if (rawName.length < 2) {
    return null;
  }

  const phoneCheck = normalizeAndValidateNepalPhone(localCert.phoneNumber);
  if (!phoneCheck.valid) {
    return null;
  }

  const certId = localCert.certificateId;
  const certPath = `certificates/${certId}`;
  const sharedIssuedAt = serverTimestamp();

  const privateCertPayload = {
    certificateId: certId,
    userId: uid,
    attemptId: matchingAttempt.attemptId,
    learnerName: rawName,
    phoneNumber: phoneCheck.normalized,
    certificateLevel: localCert.certificateLevel,
    certificateType: 'ward_official' as const,
    status: 'valid' as const,
    issuedAt: sharedIssuedAt,
  };

  const publicVerificationPayload = {
    certificateId: certId,
    learnerName: rawName,
    certificateLevel: localCert.certificateLevel,
    certificateType: 'ward_official' as const,
    status: 'valid' as const,
    issuedAt: sharedIssuedAt,
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'certificates', certId), privateCertPayload);
    batch.set(doc(db, 'certificateVerifications', certId), publicVerificationPayload);
    await batch.commit();
  } catch (error) {
    logStructuredFirestoreError(error, OperationType.CREATE, certPath);
    throw error;
  }

  return {
    certificateId: certId,
    userId: uid,
    attemptId: matchingAttempt.attemptId,
    learnerName: rawName,
    phoneNumber: phoneCheck.normalized,
    certificateLevel: localCert.certificateLevel,
    certificateType: 'ward_official',
    status: 'valid',
    issuedAt: Timestamp.now(),
  };
}

export async function saveMasterExamAttemptAndCertificate(params: {
  uid: string;
  learnerName: string;
  phoneNumber: string;
  assessmentLevel: LevelId;
  grade: MasterExamGradeResult;
  existingValidCertificate?: WorkshopCertificateRecord | null;
  preferredCertificateId?: string;
}): Promise<{
  attempt: MasterExamAttemptRecord;
  certificate: WorkshopCertificateRecord | null;
  issuedNewCertificate: boolean;
}> {
  const {
    uid,
    learnerName,
    phoneNumber,
    assessmentLevel,
    grade,
    existingValidCertificate,
    preferredCertificateId,
  } = params;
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

  // Only reuse an existing certificate if it genuinely has a public verification record in Firestore.
  let existingForLevel: WorkshopCertificateRecord | null = null;
  if (
    existingValidCertificate &&
    existingValidCertificate.status === 'valid' &&
    normalizeLevelId(existingValidCertificate.certificateLevel) === assessmentLevel &&
    BLUEPRINT_LIMITS.VALID_ID_PATTERN.test(existingValidCertificate.certificateId)
  ) {
    try {
      const verifySnap = await getDoc(
        doc(db, 'certificateVerifications', existingValidCertificate.certificateId)
      );
      if (verifySnap.exists()) {
        existingForLevel = existingValidCertificate;
      }
    } catch {
      // Fall through to authoritative /certificates query below
    }
  }

  if (!existingForLevel) {
    try {
      const existingCertSnap = await getDocs(
        query(collection(db, 'certificates'), where('userId', '==', uid), limit(20))
      );
      const loadedCerts = existingCertSnap.docs
        .map((d) => {
          const raw = d.data() as Partial<WorkshopCertificateRecord>;
          return {
            ...(raw as WorkshopCertificateRecord),
            certificateLevel: normalizeLevelId(raw.certificateLevel),
            certificateType: normalizeCertificateType(raw.certificateType),
          };
        })
        .filter((c) => c.certificateType !== 'AISIKAU_LMS');
      const candidate = findValidCertificateForLevel(loadedCerts, assessmentLevel);
      if (candidate && BLUEPRINT_LIMITS.VALID_ID_PATTERN.test(candidate.certificateId)) {
        const verifySnap = await getDoc(
          doc(db, 'certificateVerifications', candidate.certificateId)
        );
        if (verifySnap.exists()) {
          existingForLevel = candidate;
        }
      }
    } catch {
      // Proceed to atomic batch issuance below when pre-check cannot confirm cloud record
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
  const cleanedPreferredId = preferredCertificateId?.trim();
  const certificateId =
    cleanedPreferredId && BLUEPRINT_LIMITS.VALID_ID_PATTERN.test(cleanedPreferredId)
      ? cleanedPreferredId.slice(0, 64)
      : makeValidDocId(levelPrefix, uid);
  const certPath = `certificates/${certificateId}`;
  const sharedIssuedAt = serverTimestamp();

  const privateCertPayload = {
    certificateId,
    userId: uid,
    attemptId,
    learnerName: trimmedName,
    phoneNumber: phoneCheck.normalized,
    certificateLevel: assessmentLevel,
    certificateType: 'ward_official' as const,
    status: 'valid' as const,
    issuedAt: sharedIssuedAt,
  };

  const publicVerificationPayload = {
    certificateId,
    learnerName: trimmedName,
    certificateLevel: assessmentLevel,
    certificateType: 'ward_official' as const,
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
    certificateType: 'ward_official',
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
        certificateType: normalizeCertificateType(raw.certificateType),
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
        const rawType = typeof raw.certificateType === 'string' ? raw.certificateType : undefined;
        return {
          ...(raw as WorkshopCertificateRecord),
          certificateLevel: normalizeLevelId(raw.certificateLevel),
          certificateType: normalizeCertificateType(raw.certificateType),
          ...(rawType ? { rawCertificateType: rawType } : {}),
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

export function makeRegularCertificateId(level: LevelId, uid: string): string {
  const prefix = level === 'basic' ? 'ALRB' : level === 'intermediate' ? 'ALRI' : 'ALRA';
  return makeValidDocId(prefix, uid);
}

/**
 * Issues an independent Ai Sikau Regular LMS Certificate ('AISIKAU_LMS') from an
 * existing verified passing MasterExamAttempt record in Firestore.
 * Does NOT touch, modify, or depend on Ward Official Certificate records or Workshop dates.
 */
export async function issueRegularLmsCertificate(params: {
  uid: string;
  attempt: Pick<MasterExamAttemptRecord, 'attemptId' | 'assessmentLevel' | 'passed' | 'learnerName'>;
  learnerName: string;
  phoneNumber: string;
  existingRegularCertificates?: WorkshopCertificateRecord[];
  regularCertificateEnabled?: boolean;
  availabilityStatus?: SiteSettingsAvailabilityStatus;
}): Promise<{ certificate: WorkshopCertificateRecord; issuedNew: boolean }> {
  const {
    uid,
    attempt,
    learnerName,
    phoneNumber,
    existingRegularCertificates = [],
    regularCertificateEnabled,
    availabilityStatus,
  } = params;

  // Enforce Admin ON/OFF toggle at service layer so disabled issuance cannot be bypassed
  if (availabilityStatus === 'unavailable' || availabilityStatus === 'loading') {
    throw new RegularCertificateIssuanceError(
      'SETTINGS_UNAVAILABLE',
      'Platform settings unavailable during Regular LMS certificate issuance.'
    );
  }
  if (regularCertificateEnabled === false) {
    throw new RegularCertificateIssuanceError(
      'REGULAR_CERT_DISABLED',
      'Regular LMS certificate issuance is currently turned OFF by admin.'
    );
  }

  if (!BLUEPRINT_LIMITS.VALID_ID_PATTERN.test(uid)) {
    throw new RegularCertificateIssuanceError('AUTH_REQUIRED', 'Invalid user identity for issuance.');
  }
  if (!attempt.passed || !BLUEPRINT_LIMITS.VALID_ID_PATTERN.test(attempt.attemptId)) {
    throw new RegularCertificateIssuanceError('INCOMPLETE_EXAM', 'Passing attempt record required.');
  }

  const trimmedName = (learnerName || attempt.learnerName || '')
    .trim()
    .slice(0, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX);
  if (trimmedName.length < 2) {
    throw new RegularCertificateIssuanceError('INVALID_INPUT', 'Learner name too short.');
  }

  const phoneCheck = normalizeAndValidateNepalPhone(phoneNumber);
  if (!phoneCheck.valid) {
    throw new RegularCertificateIssuanceError('INVALID_INPUT', 'Invalid phone format.');
  }

  // 1. Check client-passed list first (confirmed against certificateVerifications)
  let existingForLevel: WorkshopCertificateRecord | null = null;
  const clientCandidate = existingRegularCertificates.find(
    (c) =>
      c.status === 'valid' &&
      normalizeCertificateType(c.certificateType) === 'AISIKAU_LMS' &&
      c.certificateLevel === attempt.assessmentLevel
  );
  if (clientCandidate && BLUEPRINT_LIMITS.VALID_ID_PATTERN.test(clientCandidate.certificateId)) {
    try {
      const verifySnap = await getDoc(
        doc(db, 'certificateVerifications', clientCandidate.certificateId)
      );
      if (verifySnap.exists()) {
        existingForLevel = clientCandidate;
      }
    } catch {
      // Fall through to authoritative Firestore /certificates query below
    }
  }

  // 2. Authoritative Firestore query to prevent duplicates across tabs/stale clients
  if (!existingForLevel) {
    try {
      const existingCertSnap = await getDocs(
        query(collection(db, 'certificates'), where('userId', '==', uid), limit(20))
      );
      const regularCerts = existingCertSnap.docs
        .map((d) => {
          const raw = d.data() as Partial<WorkshopCertificateRecord>;
          return {
            ...(raw as WorkshopCertificateRecord),
            certificateId: raw.certificateId || d.id,
            certificateLevel: normalizeLevelId(raw.certificateLevel),
            certificateType: normalizeCertificateType(raw.certificateType),
          };
        })
        .filter(
          (c) =>
            c.status === 'valid' &&
            c.certificateType === 'AISIKAU_LMS' &&
            c.certificateLevel === attempt.assessmentLevel
        );
      const candidate = regularCerts[0];
      if (candidate && BLUEPRINT_LIMITS.VALID_ID_PATTERN.test(candidate.certificateId)) {
        const verifySnap = await getDoc(
          doc(db, 'certificateVerifications', candidate.certificateId)
        );
        if (verifySnap.exists()) {
          existingForLevel = candidate;
        }
      }
    } catch {
      // Proceed to atomic batch issuance only if pre-check could not confirm an existing cloud record
    }
  }

  if (existingForLevel) {
    return { certificate: existingForLevel, issuedNew: false };
  }

  // Pre-verify the authoritative passing attempt record in Firestore so any mismatch surfaces clearly
  let attemptSnap;
  try {
    attemptSnap = await getDoc(doc(db, 'masterExamAttempts', attempt.attemptId));
  } catch (error) {
    const mapped = mapRegularIssuanceError(error);
    console.error(
      'Regular certificate attempt lookup failed:',
      buildPiiFreeIssuanceDiagnostic({
        code: mapped.code,
        certificateId: 'pending',
        attemptId: attempt.attemptId,
        certificateLevel: attempt.assessmentLevel,
        nameBytes: new TextEncoder().encode(trimmedName).length,
        errorCode:
          typeof error === 'object' && error !== null && 'code' in error
            ? String((error as { code?: unknown }).code ?? '')
            : undefined,
      })
    );
    throw new RegularCertificateIssuanceError(mapped.code, mapped.messageEn);
  }
  if (!attemptSnap.exists()) {
    throw new RegularCertificateIssuanceError(
      'MISSING_ATTEMPT',
      'Authoritative masterExamAttempts document not found.'
    );
  }
  const attemptData = attemptSnap.data() as Partial<MasterExamAttemptRecord>;
  if (
    attemptData.userId !== uid ||
    attemptData.passed !== true ||
    attemptData.assessmentLevel !== attempt.assessmentLevel
  ) {
    throw new RegularCertificateIssuanceError(
      'INCOMPLETE_EXAM',
      'Attempt record does not satisfy Regular LMS passing requirements.'
    );
  }

  // Enforce UTF-8 byte length <= 80 to match Firestore Rules string.size()
  let safeName = trimmedName;
  while (new TextEncoder().encode(safeName).length > BLUEPRINT_LIMITS.DISPLAY_NAME_MAX && safeName.length > 2) {
    safeName = safeName.slice(0, -1).trim();
  }

  const certificateId = makeRegularCertificateId(attempt.assessmentLevel, uid);
  const sharedIssuedAt = serverTimestamp();

  const privateCertPayload = {
    certificateId,
    userId: uid,
    attemptId: attempt.attemptId,
    learnerName: safeName,
    phoneNumber: phoneCheck.normalized,
    certificateLevel: attempt.assessmentLevel,
    certificateType: 'AISIKAU_LMS' as const,
    status: 'valid' as const,
    issuedAt: sharedIssuedAt,
  };

  const publicVerificationPayload = {
    certificateId,
    learnerName: safeName,
    certificateLevel: attempt.assessmentLevel,
    certificateType: 'AISIKAU_LMS' as const,
    status: 'valid' as const,
    issuedAt: sharedIssuedAt,
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'certificates', certificateId), privateCertPayload);
    batch.set(doc(db, 'certificateVerifications', certificateId), publicVerificationPayload);
    await batch.commit();
  } catch (error) {
    const mapped = mapRegularIssuanceError(error);
    console.error(
      'Regular certificate issuance failed:',
      buildPiiFreeIssuanceDiagnostic({
        code: mapped.code,
        certificateId,
        attemptId: attempt.attemptId,
        certificateLevel: attempt.assessmentLevel,
        nameBytes: new TextEncoder().encode(safeName).length,
        errorCode:
          typeof error === 'object' && error !== null && 'code' in error
            ? String((error as { code?: unknown }).code ?? '')
            : undefined,
      })
    );
    throw new RegularCertificateIssuanceError(mapped.code, mapped.messageEn);
  }

  const savedCert: WorkshopCertificateRecord = {
    certificateId,
    userId: uid,
    attemptId: attempt.attemptId,
    learnerName: trimmedName,
    phoneNumber: phoneCheck.normalized,
    certificateLevel: attempt.assessmentLevel,
    certificateType: 'AISIKAU_LMS',
    status: 'valid',
    issuedAt: Timestamp.now(),
  };

  return { certificate: savedCert, issuedNew: true };
}


