/**
 * Nepal Standard Time (Asia/Kathmandu, UTC+05:45) date formatting helpers
 * and institutional participant-registration UI state guards.
 *
 * All stored timestamps remain ISO-8601 strings or Firestore Timestamps.
 * These helpers only affect display formatting and UI state alignment.
 */

export const NEPAL_TIMEZONE = 'Asia/Kathmandu' as const;

type DateInput = Date | string | number | { toDate: () => Date } | null | undefined;

function toValidDate(value: DateInput): Date | null {
  if (value === null || value === undefined || value === '') return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value === 'object') {
    if ('toDate' in value && typeof value.toDate === 'function') {
      const converted = value.toDate();
      return Number.isNaN(converted.getTime()) ? null : converted;
    }
    return null;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Formats an absolute timestamp/ISO date string in Asia/Kathmandu (Nepal Standard Time).
 * Returns fallback (default '—') when value is missing or invalid.
 */
export function formatNepalDate(
  value: DateInput,
  locale: 'en-US' | 'ne-NP' = 'en-US',
  fallback = '—'
): string {
  const date = toValidDate(value);
  if (!date) return fallback;
  return new Intl.DateTimeFormat(locale, {
    timeZone: NEPAL_TIMEZONE,
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

/**
 * Formats an absolute timestamp/ISO date string with time in Asia/Kathmandu (NPT).
 * Appends 'NPT' suffix so admins clearly recognize Nepal Standard Time regardless of device locale.
 */
export function formatNepalDateTime(
  value: DateInput,
  locale: 'en-US' | 'ne-NP' = 'en-US',
  fallback = '—'
): string {
  const date = toValidDate(value);
  if (!date) return fallback;
  const formatted = new Intl.DateTimeFormat(locale, {
    timeZone: NEPAL_TIMEZONE,
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
  return `${formatted} NPT`;
}

export interface ProgramRegistrationGateInput {
  programStatus?: string;
  registrationStatus?: string;
  isActivated?: boolean;
  registrationOpenDate?: string;
  registrationCloseDate?: string;
  registrationOpenDateTs?: { toMillis: () => number } | null;
  registrationCloseDateTs?: { toMillis: () => number } | null;
  certificateWindowClosesAt?: string;
  certificateWindowClosesAtTs?: { toMillis: () => number } | null;
}

export interface GateOptions {
  institution?: { status?: string } | null;
  nowMs?: number;
  participantStatus?: string;
}

export interface AddParticipantGateResult {
  allowed: boolean;
  reasonCode:
    | 'ALLOWED'
    | 'PRE_LAUNCH'
    | 'REGISTRATION_CLOSED'
    | 'REGISTRATION_NOT_OPEN_YET'
    | 'REGISTRATION_WINDOW_EXPIRED'
    | 'INVALID_REGISTRATION_WINDOW'
    | 'COMPLETED'
    | 'ARCHIVED'
    | 'DISABLED'
    | 'PROGRAM_NOT_ELIGIBLE'
    | 'INSTITUTION_INACTIVE';
  reasonNe: string;
  reasonEn: string;
}

export interface IssuanceGateResult {
  allowed: boolean;
  reasonCode:
    | 'ALLOWED'
    | 'PRE_LAUNCH'
    | 'DISABLED'
    | 'ARCHIVED'
    | 'PROGRAM_NOT_COMPLETED'
    | 'CERT_WINDOW_EXPIRED'
    | 'INVALID_CERT_WINDOW'
    | 'INSTITUTION_INACTIVE'
    | 'ALREADY_ISSUED'
    | 'PARTICIPANT_NOT_ELIGIBLE';
  reasonNe: string;
  reasonEn: string;
}

const ELIGIBLE_REGISTRATION_STATUSES = new Set(['Active', 'Registration Open']);

/**
 * Parses an ISO string or YYYY-MM-DD date string in Asia/Kathmandu (UTC+05:45).
 * For date-only YYYY-MM-DD values:
 * - 'start' resolves to 00:00:00.000+05:45
 * - 'end' resolves to 23:59:59.999+05:45
 */
export function parseWindowBoundaryMs(raw: string, bound: 'start' | 'end'): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const suffix = bound === 'start' ? 'T00:00:00.000+05:45' : 'T23:59:59.999+05:45';
    const ms = new Date(`${trimmed}${suffix}`).getTime();
    return Number.isNaN(ms) ? NaN : ms;
  }
  const ms = new Date(trimmed).getTime();
  return Number.isNaN(ms) ? NaN : ms;
}

/**
 * Single source of truth for whether institutional registration and participant-management
 * operations are allowed. Used by Admin UI, Public UI, and institutionalFirestore.ts.
 */
export function evaluateAddParticipantGate(
  program: ProgramRegistrationGateInput | null | undefined,
  options?: GateOptions
): AddParticipantGateResult {
  if (options?.institution && options.institution.status !== 'active') {
    return {
      allowed: false,
      reasonCode: 'INSTITUTION_INACTIVE',
      reasonNe: 'संस्था सक्रिय (Active) नभएकाले सहभागी दर्ता तथा व्यवस्थापन बन्द छ।',
      reasonEn: 'Registration and participant management are disabled because the institution is inactive.',
    };
  }
  if (!program || program.isActivated !== true || program.programStatus === 'Draft') {
    return {
      allowed: false,
      reasonCode: 'PRE_LAUNCH',
      reasonNe: 'कार्यक्रम सञ्चालन सुरु नभएकोले (Pre-Launch) सहभागी दर्ता तथा व्यवस्थापन बन्द छ।',
      reasonEn: 'Registration and participant management are disabled in Pre-Launch state.',
    };
  }
  if (program.programStatus === 'Archived') {
    return {
      allowed: false,
      reasonCode: 'ARCHIVED',
      reasonNe: 'कार्यक्रम अभिलेख (Archived) गरिएकाले दर्ता तथा सहभागी व्यवस्थापन बन्द छ।',
      reasonEn: 'Registration and participant management are disabled because the program is Archived.',
    };
  }
  if (program.programStatus === 'Completed') {
    return {
      allowed: false,
      reasonCode: 'COMPLETED',
      reasonNe: 'कार्यक्रम सम्पन्न (Completed) भएकाले नयाँ सहभागी दर्ता तथा स्थिति परिवर्तन बन्द छ।',
      reasonEn: 'Registration and participant management are disabled because the program is Completed.',
    };
  }
  if (program.programStatus === 'Disabled') {
    return {
      allowed: false,
      reasonCode: 'DISABLED',
      reasonNe: 'कार्यक्रम हाल निष्क्रिय (Disabled) भएकाले दर्ता तथा सहभागी व्यवस्थापन बन्द छ।',
      reasonEn: 'Registration and participant management are disabled because the program is Disabled.',
    };
  }
  if (!program.programStatus || !ELIGIBLE_REGISTRATION_STATUSES.has(program.programStatus)) {
    return {
      allowed: false,
      reasonCode: 'PROGRAM_NOT_ELIGIBLE',
      reasonNe: 'यो कार्यक्रम हाल दर्ताका लागि योग्य अवस्थामा छैन।',
      reasonEn: `Program status "${program.programStatus || 'unknown'}" is not eligible for registration.`,
    };
  }
  if (program.registrationStatus !== 'Open') {
    return {
      allowed: false,
      reasonCode: 'REGISTRATION_CLOSED',
      reasonNe: 'यस कार्यक्रमको दर्ता (Registration) हाल बन्द गरिएको छ।',
      reasonEn: 'Registration is currently closed for this program.',
    };
  }

  const nowMs = options?.nowMs ?? Date.now();
  const openMsFromTs =
    program.registrationOpenDateTs && typeof program.registrationOpenDateTs.toMillis === 'function'
      ? program.registrationOpenDateTs.toMillis()
      : null;
  const openMs =
    openMsFromTs !== null
      ? openMsFromTs
      : program.registrationOpenDate && program.registrationOpenDate.trim()
        ? parseWindowBoundaryMs(program.registrationOpenDate, 'start')
        : null;
  if (openMs !== null && Number.isNaN(openMs)) {
    return {
      allowed: false,
      reasonCode: 'INVALID_REGISTRATION_WINDOW',
      reasonNe: 'दर्ता खुल्ने मिति अमान्य भएकाले दर्ता रोकिएको छ।',
      reasonEn: 'Registration is disabled because registrationOpenDate is invalid.',
    };
  }
  if (openMs !== null && nowMs < openMs) {
    return {
      allowed: false,
      reasonCode: 'REGISTRATION_NOT_OPEN_YET',
      reasonNe: 'दर्ता खुल्ने मिति अझै सुरु भएको छैन।',
      reasonEn: 'Registration window has not opened yet.',
    };
  }

  const closeMsFromTs =
    program.registrationCloseDateTs && typeof program.registrationCloseDateTs.toMillis === 'function'
      ? program.registrationCloseDateTs.toMillis()
      : null;
  const closeMs =
    closeMsFromTs !== null
      ? closeMsFromTs
      : program.registrationCloseDate && program.registrationCloseDate.trim()
        ? parseWindowBoundaryMs(program.registrationCloseDate, 'end')
        : null;
  if (closeMs !== null && Number.isNaN(closeMs)) {
    return {
      allowed: false,
      reasonCode: 'INVALID_REGISTRATION_WINDOW',
      reasonNe: 'दर्ता बन्द हुने मिति अमान्य भएकाले दर्ता रोकिएको छ।',
      reasonEn: 'Registration is disabled because registrationCloseDate is invalid.',
    };
  }
  if (closeMs !== null && nowMs > closeMs) {
    return {
      allowed: false,
      reasonCode: 'REGISTRATION_WINDOW_EXPIRED',
      reasonNe: 'दर्ता म्याद समाप्त भइसकेकाले नयाँ दर्ता बन्द छ।',
      reasonEn: 'Registration window has expired.',
    };
  }

  return {
    allowed: true,
    reasonCode: 'ALLOWED',
    reasonNe: '',
    reasonEn: '',
  };
}

/**
 * Single source of truth for whether an Institutional Certificate may be issued.
 * Independently enforced by program completion, active Certificate Window, and participant status.
 */
export function evaluateInstitutionalIssuanceGate(
  program: ProgramRegistrationGateInput | null | undefined,
  options?: GateOptions
): IssuanceGateResult {
  if (options?.institution && options.institution.status !== 'active') {
    return {
      allowed: false,
      reasonCode: 'INSTITUTION_INACTIVE',
      reasonNe: 'संस्था सक्रिय नभएकाले प्रमाणपत्र जारी गर्न सकिँदैन।',
      reasonEn: 'Certificate issuance is disabled because the institution is inactive.',
    };
  }
  if (!program || program.isActivated !== true || program.programStatus === 'Draft') {
    return {
      allowed: false,
      reasonCode: 'PRE_LAUNCH',
      reasonNe: 'कार्यशाला सुरु नभएकोले (Pre-Launch) प्रमाणपत्र जारी गर्न सकिँदैन।',
      reasonEn: 'Certificate issuance is disabled. The workshop has not started yet.',
    };
  }
  if (program.programStatus === 'Disabled') {
    return {
      allowed: false,
      reasonCode: 'DISABLED',
      reasonNe: 'कार्यक्रम निष्क्रिय (Disabled) भएकाले प्रमाणपत्र जारी गर्न सकिँदैन।',
      reasonEn: 'Certificate issuance is disabled because the program is Disabled.',
    };
  }
  if (program.programStatus === 'Archived') {
    return {
      allowed: false,
      reasonCode: 'ARCHIVED',
      reasonNe: 'कार्यक्रम अभिलेख (Archived) गरिएकाले प्रमाणपत्र जारी बन्द छ।',
      reasonEn: 'Certificate issuance is closed because the program is Archived. Reopen the program to issue further certificates.',
    };
  }
  if (program.programStatus !== 'Completed') {
    return {
      allowed: false,
      reasonCode: 'PROGRAM_NOT_COMPLETED',
      reasonNe: 'कार्यशाला सम्पन्न नभई प्रमाणपत्र जारी गर्न सकिँदैन।',
      reasonEn: 'Certificate issuance is disabled. The workshop has not been completed by Admin.',
    };
  }

  const nowMs = options?.nowMs ?? Date.now();
  const closesAtMsFromTs =
    program.certificateWindowClosesAtTs &&
    typeof program.certificateWindowClosesAtTs.toMillis === 'function'
      ? program.certificateWindowClosesAtTs.toMillis()
      : null;
  const closesAtMs =
    closesAtMsFromTs !== null
      ? closesAtMsFromTs
      : program.certificateWindowClosesAt && program.certificateWindowClosesAt.trim()
        ? new Date(program.certificateWindowClosesAt).getTime()
        : null;
  if (closesAtMs !== null) {
    if (Number.isNaN(closesAtMs)) {
      return {
        allowed: false,
        reasonCode: 'INVALID_CERT_WINDOW',
        reasonNe: 'प्रमाणपत्र विन्डो समाप्ति मिति अमान्य भएकाले जारी रोकिएको छ।',
        reasonEn: 'Certificate issuance is disabled because the certificate window timestamp is invalid.',
      };
    }
    if (nowMs > closesAtMs) {
      return {
        allowed: false,
        reasonCode: 'CERT_WINDOW_EXPIRED',
        reasonNe: 'प्रमाणपत्र वितरण विन्डो समाप्त भइसकेको छ।',
        reasonEn: 'Certificate issuance window has expired. Reopen the program to issue further certificates.',
      };
    }
  }

  if (options?.participantStatus !== undefined) {
    if (options.participantStatus === 'CERTIFICATE_ISSUED') {
      return {
        allowed: false,
        reasonCode: 'ALREADY_ISSUED',
        reasonNe: 'यस सहभागीलाई प्रमाणपत्र पहिले नै जारी भइसकेको छ।',
        reasonEn: 'A certificate has already been issued for this participant.',
      };
    }
    if (
      options.participantStatus !== 'APPROVED' &&
      options.participantStatus !== 'CERTIFICATE_ELIGIBLE'
    ) {
      return {
        allowed: false,
        reasonCode: 'PARTICIPANT_NOT_ELIGIBLE',
        reasonNe: `सहभागी प्रमाणपत्रका लागि योग्य छैन (स्थिति: ${options.participantStatus})।`,
        reasonEn: `Participant is not eligible for certificate (current status: ${options.participantStatus}).`,
      };
    }
  }

  return {
    allowed: true,
    reasonCode: 'ALLOWED',
    reasonNe: '',
    reasonEn: '',
  };
}

export type CertificateWindowMode = 'preset' | 'custom';

export interface ResolvedCertificateWindow {
  ok: boolean;
  closesAtIso?: string;
  closesAtMs?: number;
  windowDays?: number;
  error?: string;
}

/**
 * Resolves a Certificate Issuance Window end timestamp in Nepal Standard Time (Asia/Kathmandu, UTC+05:45).
 * Supports either preset duration days (1..365) or a custom date/datetime string (YYYY-MM-DD or YYYY-MM-DDTHH:mm).
 * Date-only inputs resolve to 23:59:59.999+05:45 (end of day in Nepal Time).
 */
export function resolveCertificateWindowEndNpt(input: {
  mode: CertificateWindowMode;
  windowDays?: number;
  customDateNpt?: string;
  nowMs?: number;
}): ResolvedCertificateWindow {
  const nowMs = input.nowMs ?? Date.now();
  const maxAheadMs = 365 * 24 * 60 * 60 * 1000;

  if (input.mode === 'preset') {
    const days = Math.floor(Number(input.windowDays));
    if (!Number.isFinite(days) || days < 1 || days > 365) {
      return {
        ok: false,
        error: 'Certificate window duration must be between 1 and 365 days.',
      };
    }
    const closesAtMs = nowMs + days * 24 * 60 * 60 * 1000;
    return {
      ok: true,
      closesAtIso: new Date(closesAtMs).toISOString(),
      closesAtMs,
      windowDays: days,
    };
  }

  const raw = (input.customDateNpt || '').trim();
  if (!raw) {
    return {
      ok: false,
      error: 'Please select a custom end date in Nepal Time (NPT).',
    };
  }

  let parsedMs = NaN;
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    parsedMs = new Date(`${raw}T23:59:59.999+05:45`).getTime();
  } else if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw)) {
    parsedMs = new Date(`${raw}:59.999+05:45`).getTime();
  } else if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(raw)) {
    parsedMs = new Date(`${raw}.999+05:45`).getTime();
  } else {
    parsedMs = new Date(raw).getTime();
  }

  if (Number.isNaN(parsedMs)) {
    return {
      ok: false,
      error: 'Invalid custom date format. Use YYYY-MM-DD in Nepal Time (NPT).',
    };
  }
  if (parsedMs <= nowMs) {
    return {
      ok: false,
      error: 'Custom certificate window end date must be in the future (Nepal Time).',
    };
  }
  if (parsedMs - nowMs > maxAheadMs) {
    return {
      ok: false,
      error: 'Custom certificate window cannot exceed 365 days from today.',
    };
  }

  const derivedDays = Math.min(
    365,
    Math.max(1, Math.ceil((parsedMs - nowMs) / (24 * 60 * 60 * 1000)))
  );
  return {
    ok: true,
    closesAtIso: new Date(parsedMs).toISOString(),
    closesAtMs: parsedMs,
    windowDays: derivedDays,
  };
}

export interface PreLaunchChecklistItem {
  id: string;
  labelNe: string;
  labelEn: string;
  ready: boolean;
  required: boolean;
  detail: string;
}

export interface PreLaunchChecklistResult {
  allReady: boolean;
  completedCount: number;
  requiredCount: number;
  items: PreLaunchChecklistItem[];
}

const STATIC_CERT_ASSET_PATTERN = /^\/assets\/certificate\/[a-zA-Z0-9_-]+\.(png|jpg|jpeg|webp)$/;

function isValidLocalStaticAsset(url?: string): boolean {
  return typeof url === 'string' && STATIC_CERT_ASSET_PATTERN.test(url.trim());
}

/**
 * Evaluates institutional pre-launch readiness before an Admin may activate a program.
 * Keeps Baglung Municipality, Ward No. 10 locked in Pre-Launch until every required detail is verified.
 */
export function evaluateInstitutionPreLaunchChecklist(
  institution: {
    agreementStatus?: string;
    agreementCompleted?: boolean;
    agreementDate?: string;
    signatoryName?: string;
    signatoryDesignation?: string;
    contactEmail?: string;
    contactPhone?: string;
    address?: string;
    logoUrl?: string;
    officialSealUrl?: string;
    signatureUrl?: string;
  } | null | undefined,
  program?: {
    startDate?: string;
    endDate?: string;
    registrationOpenDate?: string;
    registrationCloseDate?: string;
  } | null
): PreLaunchChecklistResult {
  const agreementSigned =
    institution?.agreementStatus === 'SIGNED' && institution?.agreementCompleted === true;
  const hasAgreementDate = Boolean(institution?.agreementDate?.trim());
  const hasSignatoryName = Boolean(institution?.signatoryName?.trim());
  const hasSignatoryDesignation = Boolean(institution?.signatoryDesignation?.trim());
  const hasEmail = Boolean(
    institution?.contactEmail?.trim() &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(institution.contactEmail.trim())
  );
  const hasPhone = Boolean(
    institution?.contactPhone?.trim() && institution.contactPhone.trim().length >= 7
  );
  const hasAddress = Boolean(institution?.address?.trim());
  const assetsOk =
    isValidLocalStaticAsset(institution?.logoUrl) &&
    isValidLocalStaticAsset(institution?.officialSealUrl) &&
    isValidLocalStaticAsset(institution?.signatureUrl);
  const hasSchedule = Boolean(
    program?.startDate?.trim() &&
      program?.endDate?.trim() &&
      program?.registrationOpenDate?.trim() &&
      program?.registrationCloseDate?.trim()
  );

  const items: PreLaunchChecklistItem[] = [
    {
      id: 'agreement_signed',
      labelNe: 'संस्थागत सम्झौता सम्पन्न',
      labelEn: 'Agreement signed & completed',
      ready: agreementSigned,
      required: true,
      detail: agreementSigned ? 'SIGNED' : 'Agreement must be marked SIGNED before activation.',
    },
    {
      id: 'agreement_date',
      labelNe: 'सम्झौता मिति',
      labelEn: 'Agreement date',
      ready: hasAgreementDate,
      required: true,
      detail: hasAgreementDate ? String(institution?.agreementDate) : 'Pending official agreement date.',
    },
    {
      id: 'signatory_name',
      labelNe: 'मुख्य हस्ताक्षरकर्ताको नाम',
      labelEn: 'Primary signatory name',
      ready: hasSignatoryName,
      required: true,
      detail: hasSignatoryName ? String(institution?.signatoryName) : 'Pending authorized signatory name.',
    },
    {
      id: 'signatory_designation',
      labelNe: 'हस्ताक्षरकर्ताको पद',
      labelEn: 'Signatory designation',
      ready: hasSignatoryDesignation,
      required: true,
      detail: hasSignatoryDesignation
        ? String(institution?.signatoryDesignation)
        : 'Pending designation.',
    },
    {
      id: 'contact_email',
      labelNe: 'आधिकारिक इमेल',
      labelEn: 'Official contact email',
      ready: hasEmail,
      required: true,
      detail: hasEmail ? String(institution?.contactEmail) : 'Pending valid institutional email.',
    },
    {
      id: 'contact_phone',
      labelNe: 'आधिकारिक फोन नम्बर',
      labelEn: 'Official contact phone',
      ready: hasPhone,
      required: true,
      detail: hasPhone ? String(institution?.contactPhone) : 'Pending official contact number.',
    },
    {
      id: 'address',
      labelNe: 'आधिकारिक ठेगाना',
      labelEn: 'Official address',
      ready: hasAddress,
      required: true,
      detail: hasAddress ? String(institution?.address) : 'Pending address.',
    },
    {
      id: 'static_assets',
      labelNe: 'स्थानीय छाप/लोगो/हस्ताक्षर छवि',
      labelEn: 'Local static seal, logo & signature assets',
      ready: assetsOk,
      required: true,
      detail: assetsOk
        ? 'Verified under /assets/certificate/'
        : 'Requires valid local PNG/JPG/WebP assets under /assets/certificate/.',
    },
    {
      id: 'program_schedule',
      labelNe: 'कार्यशाला तथा दर्ता मिति तालिका',
      labelEn: 'Workshop & registration dates',
      ready: hasSchedule,
      required: true,
      detail: hasSchedule
        ? `${program?.startDate} → ${program?.endDate}`
        : 'Pending start/end and registration open/close dates.',
    },
  ];

  const requiredItems = items.filter((item) => item.required);
  const completedCount = requiredItems.filter((item) => item.ready).length;
  return {
    allReady: completedCount === requiredItems.length,
    completedCount,
    requiredCount: requiredItems.length,
    items,
  };
}

