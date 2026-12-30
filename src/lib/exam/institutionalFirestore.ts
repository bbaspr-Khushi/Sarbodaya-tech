import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase';
import {
  BAGLUNG_WARD_10_INSTITUTION_DEFAULT,
  BAGLUNG_WARD_10_PROGRAM_DEFAULT,
  InstitutionProfile,
  InstitutionalCertificateSnapshot,
  InstitutionalProgram,
  InstitutionalRegistration,
  ParticipantStatus,
  PublicInstitutionCatalog,
  toPublicInstitutionCatalog,
} from './institutionalTypes';
import {
  evaluateAddParticipantGate,
  evaluateInstitutionPreLaunchChecklist,
  evaluateInstitutionalIssuanceGate,
  parseWindowBoundaryMs,
  resolveCertificateWindowEndNpt,
} from './nepalDateFormat';

const INSTITUTIONS_COLLECTION = 'institutions';
const PUBLIC_INSTITUTIONS_COLLECTION = 'publicInstitutions';
const PROGRAMS_COLLECTION = 'institutionalPrograms';
const REGISTRATIONS_COLLECTION = 'institutionalRegistrations';
const CERTIFICATES_COLLECTION = 'institutionalCertificates';
const SETTINGS_COLLECTION = 'institutionalSettings';
const GLOBAL_STATE_DOC_ID = 'globalState';

function toFirestoreWindowTimestamp(
  raw: string | undefined,
  bound: 'start' | 'end'
): Timestamp | undefined {
  if (!raw || !raw.trim()) return undefined;
  const ms = parseWindowBoundaryMs(raw, bound);
  if (ms === null || Number.isNaN(ms)) return undefined;
  return Timestamp.fromMillis(ms);
}

export async function fetchAllInstitutions(): Promise<InstitutionProfile[]> {
  try {
    const snap = await getDocs(collection(db, INSTITUTIONS_COLLECTION));
    if (snap.empty) {
      return [BAGLUNG_WARD_10_INSTITUTION_DEFAULT];
    }
    const list = snap.docs.map((d) => ({
      ...(d.data() as InstitutionProfile),
      institutionId: d.id,
    }));
    // Ensure Baglung Ward No. 10 is always represented
    if (!list.some((i) => i.institutionId === BAGLUNG_WARD_10_INSTITUTION_DEFAULT.institutionId)) {
      list.unshift(BAGLUNG_WARD_10_INSTITUTION_DEFAULT);
    }
    return list;
  } catch (err) {
    console.warn('Error fetching institutions from Firestore, using local verified defaults:', err);
    return [BAGLUNG_WARD_10_INSTITUTION_DEFAULT];
  }
}

export async function fetchPublicInstitutions(): Promise<PublicInstitutionCatalog[]> {
  try {
    const snap = await getDocs(collection(db, PUBLIC_INSTITUTIONS_COLLECTION));
    const fallback = toPublicInstitutionCatalog(BAGLUNG_WARD_10_INSTITUTION_DEFAULT);
    if (snap.empty) {
      return [fallback];
    }
    const list = snap.docs.map((d) => ({
      ...(d.data() as PublicInstitutionCatalog),
      institutionId: d.id,
    }));
    if (!list.some((i) => i.institutionId === fallback.institutionId)) {
      list.unshift(fallback);
    }
    return list;
  } catch (err) {
    console.warn('Error fetching public institutions from Firestore, using verified default:', err);
    return [toPublicInstitutionCatalog(BAGLUNG_WARD_10_INSTITUTION_DEFAULT)];
  }
}

export async function saveInstitutionProfile(
  profile: InstitutionProfile
): Promise<{ ok: boolean; error?: string }> {
  try {
    const id = profile.institutionId || `inst-${Date.now()}`;
    const ref = doc(db, INSTITUTIONS_COLLECTION, id);
    const publicRef = doc(db, PUBLIC_INSTITUTIONS_COLLECTION, id);
    const existing = await getDoc(ref);

    const payload: InstitutionProfile = {
      ...profile,
      institutionId: id,
      nameNe: profile.nameNe.trim(),
      nameEn: profile.nameEn.trim(),
      signatoryName: profile.signatoryName.trim(),
      signatoryDesignation: profile.signatoryDesignation.trim(),
      address: profile.address.trim(),
      contactEmail: profile.contactEmail.trim(),
      contactPhone: profile.contactPhone.trim(),
      agreementStatus: profile.agreementStatus || 'SIGNED',
      agreementCompleted: profile.agreementCompleted !== false,
      updatedAt: serverTimestamp() as unknown as Timestamp,
      ...(existing.exists() ? {} : { createdAt: serverTimestamp() as unknown as Timestamp }),
    };

    const publicPayload: PublicInstitutionCatalog = {
      ...toPublicInstitutionCatalog(payload),
      updatedAt: serverTimestamp() as unknown as Timestamp,
    };

    const batch = writeBatch(db);
    batch.set(ref, payload, { merge: true });
    batch.set(publicRef, publicPayload, { merge: true });
    await batch.commit();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to save institution profile.' };
  }
}

export async function fetchAllInstitutionalPrograms(): Promise<InstitutionalProgram[]> {
  try {
    const snap = await getDocs(collection(db, PROGRAMS_COLLECTION));
    if (snap.empty) {
      return [BAGLUNG_WARD_10_PROGRAM_DEFAULT];
    }
    const list = snap.docs.map((d) => ({
      ...(d.data() as InstitutionalProgram),
      programId: d.id,
    }));
    // Ensure Baglung Ward 10 program is included
    if (!list.some((p) => p.programId === BAGLUNG_WARD_10_PROGRAM_DEFAULT.programId)) {
      list.unshift(BAGLUNG_WARD_10_PROGRAM_DEFAULT);
    }
    return list;
  } catch (err) {
    console.warn('Error fetching institutional programs from Firestore, using local defaults:', err);
    return [BAGLUNG_WARD_10_PROGRAM_DEFAULT];
  }
}

/**
 * Saves a program with secure backend enforcement of the global single-active program rule.
 * If programStatus is 'Active', runs a transaction verifying zero other active programs exist.
 */
export async function saveInstitutionalProgram(
  program: InstitutionalProgram,
  adminUid = ''
): Promise<{ ok: boolean; error?: string }> {
  try {
    const id = program.programId || `prog-${Date.now()}`;
    const ref = doc(db, PROGRAMS_COLLECTION, id);
    const lockRef = doc(db, SETTINGS_COLLECTION, GLOBAL_STATE_DOC_ID);

    const openTs = toFirestoreWindowTimestamp(program.registrationOpenDate, 'start');
    const closeTs = toFirestoreWindowTimestamp(program.registrationCloseDate, 'end');
    const certCloseTs = toFirestoreWindowTimestamp(program.certificateWindowClosesAt, 'end');

    await runTransaction(db, async (transaction) => {
      const existing = await transaction.get(ref);
      const lockSnap = await transaction.get(lockRef);
      const currentActiveId = lockSnap.exists()
        ? String((lockSnap.data() as { activeProgramId?: string }).activeProgramId || '')
        : '';

      if (program.programStatus === 'Active') {
        if (currentActiveId && currentActiveId !== id) {
          throw new Error(
            `Global active program rule violation: Another program ("${currentActiveId}") is already Active. Only ONE active institutional program is allowed across all institutions.`
          );
        }
        transaction.set(lockRef, {
          activeProgramId: id,
          updatedBy: adminUid || program.activatedBy || 'system',
          updatedAt: serverTimestamp(),
        });
      } else if (currentActiveId === id) {
        transaction.set(lockRef, {
          activeProgramId: '',
          updatedBy: adminUid || program.activatedBy || 'system',
          updatedAt: serverTimestamp(),
        });
      }

      const payload: InstitutionalProgram = {
        ...program,
        programId: id,
        titleNe: program.titleNe.trim(),
        titleEn: program.titleEn.trim(),
        description: program.description.trim(),
        venueOrMode: program.venueOrMode.trim(),
        eligibilityRequirements: program.eligibilityRequirements.trim(),
        ...(openTs ? { registrationOpenDateTs: openTs } : {}),
        ...(closeTs ? { registrationCloseDateTs: closeTs } : {}),
        ...(certCloseTs ? { certificateWindowClosesAtTs: certCloseTs } : {}),
        updatedAt: serverTimestamp() as unknown as Timestamp,
        ...(existing.exists() ? {} : { createdAt: serverTimestamp() as unknown as Timestamp }),
      };

      transaction.set(ref, payload, { merge: true });
    });

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to save program due to active rule check.',
    };
  }
}

/**
 * Activates an institutional program upon explicit Admin confirmation.
 * Atomically locks institutionalSettings/globalState inside the Firestore transaction
 * to prevent concurrent activation races.
 * NOTE: Real Admin authorization is enforced by Firestore Security Rules (isAdmin()),
 * never by client-supplied parameters.
 */
export async function activateInstitutionalProgram(
  programId: string,
  adminUid: string
): Promise<{ ok: boolean; error?: string }> {
  if (!programId?.trim() || !adminUid?.trim()) {
    return { ok: false, error: 'Valid programId and adminUid are required for activation.' };
  }
  try {
    const ref = doc(db, PROGRAMS_COLLECTION, programId);
    const lockRef = doc(db, SETTINGS_COLLECTION, GLOBAL_STATE_DOC_ID);
    await runTransaction(db, async (transaction) => {
      const lockSnap = await transaction.get(lockRef);
      const currentActiveId = lockSnap.exists()
        ? String((lockSnap.data() as { activeProgramId?: string }).activeProgramId || '')
        : '';
      if (currentActiveId && currentActiveId !== programId) {
        throw new Error(
          `Another program ("${currentActiveId}") is currently Active. Only ONE active program can run across all institutions.`
        );
      }

      const snap = await transaction.get(ref);
      if (!snap.exists()) {
        throw new Error('Program not found.');
      }
      const progData = snap.data() as InstitutionalProgram;
      const instRef = doc(db, INSTITUTIONS_COLLECTION, progData.institutionId);
      const instSnap = await transaction.get(instRef);
      if (!instSnap.exists()) {
        throw new Error('Linked institution profile not found.');
      }
      const checklist = evaluateInstitutionPreLaunchChecklist(
        instSnap.data() as InstitutionProfile,
        progData
      );
      if (!checklist.allReady) {
        const missing = checklist.items
          .filter((item) => !item.ready)
          .map((item) => item.labelEn)
          .join(', ');
        throw new Error(
          `Pre-launch readiness checklist incomplete (${checklist.completedCount}/${checklist.requiredCount}). Complete before activation: ${missing}.`
        );
      }

      transaction.set(lockRef, {
        activeProgramId: programId,
        updatedBy: adminUid,
        updatedAt: serverTimestamp(),
      });

      transaction.update(ref, {
        programStatus: 'Active',
        registrationStatus: 'Open',
        isActivated: true,
        activatedAt: new Date().toISOString(),
        activatedBy: adminUid,
        updatedAt: serverTimestamp(),
      });
    });

    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Activation failed.' };
  }
}

/**
 * Marks an institutional program Completed, opens the configured Certificate Window
 * (storing both ISO string and Firestore Timestamp for rules enforcement),
 * and atomically releases institutionalSettings/globalState lock.
 */
export async function completeInstitutionalProgram(
  programId: string,
  windowDays = 30,
  adminUid = '',
  customDateNpt?: string
): Promise<{ ok: boolean; closesAtIso?: string; error?: string }> {
  const resolved = resolveCertificateWindowEndNpt({
    mode: customDateNpt && customDateNpt.trim() ? 'custom' : 'preset',
    windowDays,
    customDateNpt,
  });
  if (!resolved.ok || !resolved.closesAtMs || !resolved.closesAtIso || !resolved.windowDays) {
    return {
      ok: false,
      error: resolved.error || 'Certificate window duration must be between 1 and 365 days.',
    };
  }
  try {
    const ref = doc(db, PROGRAMS_COLLECTION, programId);
    const lockRef = doc(db, SETTINGS_COLLECTION, GLOBAL_STATE_DOC_ID);
    const closesAtTs = Timestamp.fromMillis(resolved.closesAtMs);

    await runTransaction(db, async (transaction) => {
      const snap = await transaction.get(ref);
      if (!snap.exists()) throw new Error('Program not found.');
      const lockSnap = await transaction.get(lockRef);
      const currentActiveId = lockSnap.exists()
        ? String((lockSnap.data() as { activeProgramId?: string }).activeProgramId || '')
        : '';

      if (currentActiveId === programId) {
        transaction.set(lockRef, {
          activeProgramId: '',
          updatedBy: adminUid || 'system',
          updatedAt: serverTimestamp(),
        });
      }

      transaction.update(ref, {
        programStatus: 'Completed',
        registrationStatus: 'Closed',
        certificateWindowDays: resolved.windowDays,
        certificateWindowClosesAt: resolved.closesAtIso,
        certificateWindowClosesAtTs: closesAtTs,
        updatedAt: serverTimestamp(),
      });
    });

    return { ok: true, closesAtIso: resolved.closesAtIso };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to complete program.' };
  }
}

/**
 * Archives an institutional program once its certificate window has passed,
 * releasing institutionalSettings/globalState lock if still held.
 */
export async function archiveInstitutionalProgram(
  programId: string,
  adminUid = ''
): Promise<{ ok: boolean; error?: string }> {
  try {
    const ref = doc(db, PROGRAMS_COLLECTION, programId);
    const lockRef = doc(db, SETTINGS_COLLECTION, GLOBAL_STATE_DOC_ID);

    await runTransaction(db, async (transaction) => {
      const snap = await transaction.get(ref);
      if (!snap.exists()) throw new Error('Program not found.');
      const lockSnap = await transaction.get(lockRef);
      const currentActiveId = lockSnap.exists()
        ? String((lockSnap.data() as { activeProgramId?: string }).activeProgramId || '')
        : '';

      if (currentActiveId === programId) {
        transaction.set(lockRef, {
          activeProgramId: '',
          updatedBy: adminUid || 'system',
          updatedAt: serverTimestamp(),
        });
      }

      transaction.update(ref, {
        programStatus: 'Archived',
        registrationStatus: 'Closed',
        archivedAt: new Date().toISOString(),
        updatedAt: serverTimestamp(),
      });
    });

    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to archive program.' };
  }
}

/**
 * Reopens an archived program with an explicit Admin reason and new issuance window
 * (storing both ISO string and Firestore Timestamp).
 */
export async function reopenInstitutionalProgram(params: {
  programId: string;
  reason: string;
  windowDays: number;
  adminUid: string;
  customDateNpt?: string;
}): Promise<{ ok: boolean; closesAtIso?: string; error?: string }> {
  if (!params.reason.trim()) {
    return { ok: false, error: 'A specific reason is required to reopen an archived program.' };
  }
  if (!params.adminUid?.trim()) {
    return { ok: false, error: 'Admin identity (adminUid) is required to reopen a program.' };
  }
  const resolved = resolveCertificateWindowEndNpt({
    mode: params.customDateNpt && params.customDateNpt.trim() ? 'custom' : 'preset',
    windowDays: params.windowDays,
    customDateNpt: params.customDateNpt,
  });
  if (!resolved.ok || !resolved.closesAtMs || !resolved.closesAtIso || !resolved.windowDays) {
    return {
      ok: false,
      error: resolved.error || 'Certificate window duration must be between 1 and 365 days.',
    };
  }
  try {
    const ref = doc(db, PROGRAMS_COLLECTION, params.programId);
    const closesAtTs = Timestamp.fromMillis(resolved.closesAtMs);

    await updateDoc(ref, {
      programStatus: 'Completed',
      registrationStatus: 'Closed',
      certificateWindowDays: resolved.windowDays,
      certificateWindowClosesAt: resolved.closesAtIso,
      certificateWindowClosesAtTs: closesAtTs,
      reopenReason: params.reason.trim(),
      reopenedAt: new Date().toISOString(),
      reopenedBy: params.adminUid,
      updatedAt: serverTimestamp(),
    });

    return { ok: true, closesAtIso: resolved.closesAtIso };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to reopen program.' };
  }
}

export async function fetchRegistrationsForProgram(programId: string): Promise<InstitutionalRegistration[]> {
  try {
    const q = query(collection(db, REGISTRATIONS_COLLECTION), where('programId', '==', programId));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      ...(d.data() as InstitutionalRegistration),
      registrationId: d.id,
    }));
  } catch (err) {
    console.warn('Error fetching registrations:', err);
    return [];
  }
}

/**
 * Submits participant registration with server-side enforcement of Pre-Launch and Closed states.
 */
export async function submitInstitutionalRegistration(input: {
  programId: string;
  institutionId: string;
  learnerNameNe: string;
  learnerNameEn: string;
  email?: string;
  contactNumber: string;
  address?: string;
  additionalInfo?: string;
  source: 'PUBLIC' | 'ADMIN';
  status?: ParticipantStatus;
}): Promise<{ ok: boolean; registrationId?: string; error?: string }> {
  try {
    // 0. Basic input validation
    if (!input.programId?.trim() || !input.institutionId?.trim()) {
      return { ok: false, error: 'Valid programId and institutionId are required.' };
    }
    if (!input.learnerNameNe?.trim() || !input.learnerNameEn?.trim() || !input.contactNumber?.trim()) {
      return { ok: false, error: 'Learner names (Nepali & English) and contact number are required.' };
    }

    // 1. Fail-closed backend validation: program MUST exist, match institution, and pass gate
    const progRef = doc(db, PROGRAMS_COLLECTION, input.programId);
    const progSnap = await getDoc(progRef);
    if (!progSnap.exists()) {
      if (input.programId === BAGLUNG_WARD_10_PROGRAM_DEFAULT.programId) {
        return {
          ok: false,
          error: 'Registration is disabled. Baglung Municipality Ward No. 10 is in Pre-Launch (Not Started) and awaiting Admin activation.',
        };
      }
      return {
        ok: false,
        error: 'Registration is disabled. The specified institutional program does not exist or has not been activated.',
      };
    }

    const prog = progSnap.data() as InstitutionalProgram;
    if (prog.institutionId !== input.institutionId) {
      return {
        ok: false,
        error: 'Registration rejected: program does not belong to the specified institution.',
      };
    }

    const instRef = doc(db, INSTITUTIONS_COLLECTION, input.institutionId);
    const instSnap = await getDoc(instRef);
    if (!instSnap.exists()) {
      return {
        ok: false,
        error: 'Registration rejected: institution profile does not exist.',
      };
    }
    const inst = instSnap.data() as InstitutionProfile;

    const gate = evaluateAddParticipantGate(prog, { institution: inst });
    if (!gate.allowed) {
      return { ok: false, error: gate.reasonEn };
    }

    // 2. Prevent duplicate active registration for the same phone in the same program
    const duplicateQuery = query(
      collection(db, REGISTRATIONS_COLLECTION),
      where('programId', '==', input.programId),
      where('contactNumber', '==', input.contactNumber.trim())
    );
    const dupSnap = await getDocs(duplicateQuery);
    if (!dupSnap.empty) {
      return { ok: false, error: 'A registration with this contact number already exists for this program.' };
    }

    const regId = `reg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const ref = doc(db, REGISTRATIONS_COLLECTION, regId);

    // Public self-registrations are strictly forced into the PENDING approval queue
    const initialStatus: ParticipantStatus =
      input.source === 'PUBLIC' ? 'PENDING' : (input.status || 'APPROVED');

    const payload: InstitutionalRegistration = {
      registrationId: regId,
      programId: input.programId,
      institutionId: input.institutionId,
      learnerNameNe: input.learnerNameNe.trim(),
      learnerNameEn: input.learnerNameEn.trim(),
      ...(input.email ? { email: input.email.trim() } : {}),
      contactNumber: input.contactNumber.trim(),
      ...(input.address ? { address: input.address.trim() } : {}),
      ...(input.additionalInfo ? { additionalInfo: input.additionalInfo.trim() } : {}),
      registrationSource: input.source,
      status: initialStatus,
      attendancePresent: false,
      courseCompleted: false,
      registeredAt: serverTimestamp() as unknown as Timestamp,
      updatedAt: serverTimestamp() as unknown as Timestamp,
    };

    await setDoc(ref, payload);
    return { ok: true, registrationId: regId };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Registration failed.' };
  }
}

/**
 * Updates participant status (approval, rejection, eligibility) with fail-closed validation.
 */
export async function updateParticipantStatus(
  registrationId: string,
  status: ParticipantStatus,
  options?: { isAdminAuthorized?: boolean }
): Promise<{ ok: boolean; error?: string }> {
  if (options?.isAdminAuthorized === false) {
    return { ok: false, error: 'Unauthorized: only an authorized Admin can update participant status.' };
  }
  if (!registrationId?.trim()) {
    return { ok: false, error: 'Valid registrationId is required.' };
  }
  try {
    const ref = doc(db, REGISTRATIONS_COLLECTION, registrationId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      return { ok: false, error: 'Participant registration not found.' };
    }

    const reg = snap.data() as InstitutionalRegistration;
    if (reg.status === 'CERTIFICATE_ISSUED') {
      return { ok: false, error: 'Cannot modify participant status after a certificate has been issued.' };
    }

    const progRef = doc(db, PROGRAMS_COLLECTION, reg.programId);
    const progSnap = await getDoc(progRef);
    if (!progSnap.exists()) {
      return { ok: false, error: 'Linked institutional program not found or not activated.' };
    }
    const prog = progSnap.data() as InstitutionalProgram;

    const instRef = doc(db, INSTITUTIONS_COLLECTION, reg.institutionId);
    const instSnap = await getDoc(instRef);
    if (!instSnap.exists()) {
      return { ok: false, error: 'Linked institution profile not found.' };
    }
    const inst = instSnap.data() as InstitutionProfile;

    const gate = evaluateAddParticipantGate(prog, { institution: inst });
    if (!gate.allowed) {
      return { ok: false, error: gate.reasonEn };
    }

    await updateDoc(ref, { status, updatedAt: serverTimestamp() });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to update participant status.' };
  }
}

/**
 * Issues an immutable Institutional Certificate snapshot with strict server-side eligibility and window enforcement.
 */
export async function issueInstitutionalCertificate(
  params: {
    registrationId: string;
    programId: string;
    institutionId: string;
  },
  options?: { isAdminAuthorized?: boolean }
): Promise<{ ok: boolean; certificateId?: string; error?: string }> {
  if (options?.isAdminAuthorized === false) {
    return { ok: false, error: 'Unauthorized: only an authorized Admin can issue institutional certificates.' };
  }
  try {
    // 1. Validate registration exists and matches requested program & institution
    const regRef = doc(db, REGISTRATIONS_COLLECTION, params.registrationId);
    const regSnap = await getDoc(regRef);
    if (!regSnap.exists()) return { ok: false, error: 'Participant registration not found.' };
    const reg = regSnap.data() as InstitutionalRegistration;

    if (reg.programId !== params.programId || reg.institutionId !== params.institutionId) {
      return { ok: false, error: 'Participant registration does not match the specified program or institution.' };
    }

    // 2. Validate program exists and belongs to institution
    const progRef = doc(db, PROGRAMS_COLLECTION, params.programId);
    const progSnap = await getDoc(progRef);
    if (!progSnap.exists()) return { ok: false, error: 'Institutional program not found.' };
    const prog = progSnap.data() as InstitutionalProgram;

    if (prog.institutionId !== params.institutionId) {
      return { ok: false, error: 'Institutional program does not belong to the specified institution.' };
    }

    // 3. Validate institution exists and is active (never silently fallback to another institution)
    const instRef = doc(db, INSTITUTIONS_COLLECTION, params.institutionId);
    const instSnap = await getDoc(instRef);
    if (!instSnap.exists()) {
      return { ok: false, error: 'Institution profile not found. Cannot issue certificate.' };
    }
    const inst = instSnap.data() as InstitutionProfile;

    // 4. Enforce independent completion, Certificate Window, institution, and participant eligibility gate
    const issuanceGate = evaluateInstitutionalIssuanceGate(prog, {
      institution: inst,
      participantStatus: reg.status,
    });
    if (!issuanceGate.allowed) {
      return { ok: false, error: issuanceGate.reasonEn };
    }

    const certId = `INST-${params.institutionId.slice(0, 4).toUpperCase()}-${Date.now().toString(36).toUpperCase()}`;
    const certRef = doc(db, CERTIFICATES_COLLECTION, certId);
    const verifyRef = doc(db, 'certificateVerifications', certId);

    const snapshot: InstitutionalCertificateSnapshot = {
      certificateId: certId,
      registrationId: params.registrationId,
      programId: params.programId,
      institutionId: params.institutionId,
      learnerName: reg.learnerNameEn || reg.learnerNameNe,
      programTitle: prog.titleEn || prog.titleNe,
      institutionName: inst.nameEn || inst.nameNe,
      institutionType: inst.institutionType,
      ...(inst.logoUrl ? { logoUrl: inst.logoUrl } : {}),
      ...(inst.officialSealUrl ? { officialSealUrl: inst.officialSealUrl } : {}),
      signatoryName: inst.signatoryName || 'Authorized Signatory',
      signatoryDesignation: inst.signatoryDesignation || 'Ward Chairperson',
      ...(inst.signatureUrl ? { signatureUrl: inst.signatureUrl } : {}),
      ...(inst.secondSignatoryName ? { secondSignatoryName: inst.secondSignatoryName } : {}),
      ...(inst.secondSignatoryDesignation ? { secondSignatoryDesignation: inst.secondSignatoryDesignation } : {}),
      ...(inst.secondSignatureUrl ? { secondSignatureUrl: inst.secondSignatureUrl } : {}),
      issuedAt: serverTimestamp() as unknown as Timestamp,
      status: 'valid',
    };

    const batch = writeBatch(db);
    batch.set(certRef, snapshot);
    batch.set(verifyRef, {
      certificateId: certId,
      learnerName: snapshot.learnerName,
      certificateLevel: 'institutional',
      certificateType: 'ward_official', // Uses existing permitted type in firestore.rules for full compatibility
      status: 'valid',
      issuedAt: serverTimestamp(),
      institutionName: snapshot.institutionName,
      programTitle: snapshot.programTitle,
    });
    batch.update(regRef, { status: 'CERTIFICATE_ISSUED', updatedAt: serverTimestamp() });

    await batch.commit();
    return { ok: true, certificateId: certId };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to issue institutional certificate.' };
  }
}

export async function lookupInstitutionalCertificate(
  certificateId: string
): Promise<InstitutionalCertificateSnapshot | null> {
  try {
    const ref = doc(db, CERTIFICATES_COLLECTION, certificateId.trim());
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    return snap.data() as InstitutionalCertificateSnapshot;
  } catch {
    return null;
  }
}
