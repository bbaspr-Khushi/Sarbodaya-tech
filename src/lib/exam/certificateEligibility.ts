export type WorkshopLifecycleStatus =
  | 'not_started'
  | 'scheduled'
  | 'active'
  | 'paused'
  | 'completed';

export type SiteSettingsAvailabilityStatus =
  | 'loading'
  | 'loaded'
  | 'missing'
  | 'unavailable';

export interface WorkshopStatusConfig {
  certificatePortalEnabled: boolean;
  certificatePrintDownloadEnabled: boolean;
  workshopStatus?: WorkshopLifecycleStatus | string | null;
  workshopStartAt?: string | number | Date | null;
  workshopEndAt?: string | number | Date | null;
}

export interface CertificateEligibilityCandidate {
  certificateId: string;
  status?: 'valid' | 'revoked' | string;
}

export type CertificateDenialReason =
  | 'ELIGIBLE'
  | 'WORKSHOP_STATUS_MISSING'
  | 'WORKSHOP_STATUS_UNAVAILABLE'
  | 'WORKSHOP_CONFIG_INVALID'
  | 'PORTAL_DISABLED'
  | 'WORKSHOP_NOT_STARTED'
  | 'WORKSHOP_SCHEDULED_FUTURE'
  | 'WORKSHOP_NOT_ACTIVE'
  | 'LEARNER_INELIGIBLE'
  | 'SAMPLE_CERTIFICATE'
  | 'CERTIFICATE_NOT_ISSUED'
  | 'CERTIFICATE_REVOKED';

export interface CertificateEligibilityInput {
  siteSettings: WorkshopStatusConfig | null | undefined;
  availabilityStatus?: SiteSettingsAvailabilityStatus;
  isVerifiedUser?: boolean;
  learnerEligible?: boolean;
  isIssued?: boolean;
  certificate?: CertificateEligibilityCandidate | null;
  now?: Date | number;
}

export interface CertificateEligibilityResult {
  allowed: boolean;
  mode: 'official' | 'sample';
  reasonCode: CertificateDenialReason;
  reasonNe: string;
  reasonEn: string;
}

const VALID_WORKSHOP_STATUSES = new Set<WorkshopLifecycleStatus>([
  'not_started',
  'scheduled',
  'active',
  'paused',
  'completed',
]);

function deny(
  reasonCode: Exclude<CertificateDenialReason, 'ELIGIBLE'>,
  reasonNe: string,
  reasonEn: string
): CertificateEligibilityResult {
  return {
    allowed: false,
    mode: 'sample',
    reasonCode,
    reasonNe,
    reasonEn,
  };
}

function parseOptionalTimestampMs(value: string | number | Date | null | undefined): number | null | 'invalid' {
  if (value === undefined || value === null || value === '') {
    return null;
  }
  if (value instanceof Date) {
    const ms = value.getTime();
    return Number.isFinite(ms) ? ms : 'invalid';
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 'invalid';
  }
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : 'invalid';
  }
  return 'invalid';
}

export function isSampleCertificateId(certificateId: unknown): boolean {
  if (typeof certificateId !== 'string') return true;
  const trimmed = certificateId.trim().toUpperCase();
  if (!trimmed) return true;
  return (
    trimmed.includes('SAMPLE') ||
    trimmed.includes('PREVIEW') ||
    trimmed.startsWith('DEMO-')
  );
}

/**
 * Single centralized certificate eligibility rule.
 *
 * Fail-closed by default: if workshop status or configuration is missing,
 * loading, invalid, or unavailable, access is ALWAYS DENIED.
 * Admins do NOT bypass this rule for official certificate download/print/export.
 */
export function evaluateCertificateEligibility(
  input: CertificateEligibilityInput
): CertificateEligibilityResult {
  const {
    siteSettings,
    availabilityStatus,
    isVerifiedUser,
    learnerEligible,
    isIssued,
    certificate,
    now,
  } = input;

  // 1. Workshop config availability check (default DENY)
  if (availabilityStatus === 'unavailable') {
    return deny(
      'WORKSHOP_STATUS_UNAVAILABLE',
      'कार्यशाला स्थिति हाल उपलब्ध छैन। सुरक्षा कारणले प्रमाणपत्र डाउनलोड र प्रिन्ट बन्द गरिएको छ।',
      'Workshop status is currently unavailable. Certificate download and printing are disabled.'
    );
  }

  if (availabilityStatus === 'loading' || availabilityStatus === 'missing' || !siteSettings) {
    return deny(
      'WORKSHOP_STATUS_MISSING',
      'कार्यशाला स्थिति अझै लोड वा कन्फिगर भएको छैन। यो केवल स्याम्पल प्रिभ्यू हो।',
      'Workshop status is not configured or still loading. Sample preview only.'
    );
  }

  if (
    typeof siteSettings.certificatePortalEnabled !== 'boolean' ||
    typeof siteSettings.certificatePrintDownloadEnabled !== 'boolean'
  ) {
    return deny(
      'WORKSHOP_CONFIG_INVALID',
      'कार्यशाला कन्फिगरेसन अमान्य छ। प्रमाणपत्र डाउनलोड र प्रिन्ट बन्द गरिएको छ।',
      'Workshop configuration is invalid. Certificate download and printing are disabled.'
    );
  }

  // 2. Portal must be enabled
  if (!siteSettings.certificatePortalEnabled) {
    return deny(
      'PORTAL_DISABLED',
      'प्रमाणपत्र पोर्टल हाल बन्द गरिएको छ। डाउनलोड र प्रिन्ट उपलब्ध छैन।',
      'The certificate portal is currently disabled. Download and printing are unavailable.'
    );
  }

  // 3. Validate optional explicit workshop lifecycle status when configured
  if (
    siteSettings.workshopStatus !== undefined &&
    siteSettings.workshopStatus !== null &&
    siteSettings.workshopStatus !== ''
  ) {
    if (
      typeof siteSettings.workshopStatus !== 'string' ||
      !VALID_WORKSHOP_STATUSES.has(siteSettings.workshopStatus as WorkshopLifecycleStatus)
    ) {
      return deny(
        'WORKSHOP_CONFIG_INVALID',
        'कार्यशाला स्थिति अमान्य छ। प्रमाणपत्र डाउनलोड र प्रिन्ट बन्द गरिएको छ।',
        'Workshop status value is invalid. Certificate download and printing are disabled.'
      );
    }

    if (siteSettings.workshopStatus === 'not_started') {
      return deny(
        'WORKSHOP_NOT_STARTED',
        'अफलाइन AI कार्यशाला अझै सुरु भएको छैन। फाइनल प्रमाणपत्र डाउनलोड र प्रिन्ट हाल बन्द गरिएको छ (स्याम्पल प्रिभ्यू मात्र)।',
        'The Offline AI Workshop has not started yet. Final certificate download and printing are disabled (sample preview only).'
      );
    }

    if (siteSettings.workshopStatus === 'scheduled') {
      return deny(
        'WORKSHOP_SCHEDULED_FUTURE',
        'अफलाइन AI कार्यशाला भविष्यको मितिमा तय गरिएको छ। कार्यशाला सुरु नभएसम्म प्रमाणपत्र डाउनलोड र प्रिन्ट उपलब्ध हुँदैन।',
        'The Offline AI Workshop is scheduled for a future date. Certificate download and printing are not available yet.'
      );
    }

    if (siteSettings.workshopStatus === 'paused' || siteSettings.workshopStatus === 'completed') {
      return deny(
        'WORKSHOP_NOT_ACTIVE',
        'अफलाइन AI कार्यशाला हाल सक्रिय छैन। फाइनल प्रमाणपत्र डाउनलोड र प्रिन्ट बन्द गरिएको छ।',
        'The Offline AI Workshop is not currently active. Certificate download and printing are disabled.'
      );
    }
  }

  // 4. Validate optional start/end timestamps when configured (no dates invented)
  const nowMs =
    now instanceof Date
      ? now.getTime()
      : typeof now === 'number'
        ? now
        : Date.now();

  if (!Number.isFinite(nowMs)) {
    return deny(
      'WORKSHOP_CONFIG_INVALID',
      'समय जाँच गर्न सकिएन। सुरक्षा कारणले प्रमाणपत्र डाउनलोड र प्रिन्ट बन्द गरिएको छ।',
      'Unable to validate current time. Certificate download and printing are disabled.'
    );
  }

  const startMs = parseOptionalTimestampMs(siteSettings.workshopStartAt);
  const endMs = parseOptionalTimestampMs(siteSettings.workshopEndAt);

  if (startMs === 'invalid' || endMs === 'invalid') {
    return deny(
      'WORKSHOP_CONFIG_INVALID',
      'कार्यशाला मिति कन्फिगरेसन अमान्य छ। प्रमाणपत्र डाउनलोड र प्रिन्ट बन्द गरिएको छ।',
      'Workshop schedule dates are invalid. Certificate download and printing are disabled.'
    );
  }

  if (startMs !== null && nowMs < startMs) {
    return deny(
      'WORKSHOP_SCHEDULED_FUTURE',
      'अफलाइन AI कार्यशाला अझै सुरु भएको छैन। निर्धारित मितिभन्दा अघि प्रमाणपत्र डाउनलोड वा प्रिन्ट गर्न सकिँदैन।',
      'The Offline AI Workshop has not started yet. Certificates cannot be downloaded or printed before the start date.'
    );
  }

  if (endMs !== null && nowMs > endMs) {
    return deny(
      'WORKSHOP_NOT_ACTIVE',
      'अफलाइन AI कार्यशाला हाल सक्रिय अवधिमा छैन। प्रमाणपत्र डाउनलोड र प्रिन्ट बन्द गरिएको छ।',
      'The Offline AI Workshop is outside its active period. Certificate download and printing are disabled.'
    );
  }

  // 5. Existing admin workshop activation toggle (default false = not started)
  if (!siteSettings.certificatePrintDownloadEnabled) {
    return deny(
      'WORKSHOP_NOT_STARTED',
      'अफलाइन कार्यशाला सुरु नभईसकेको वा प्रशासकद्वारा सक्रिय नगरिएको कारणले फाइनल प्रमाणपत्र प्रिन्ट र डाउनलोड हाल बन्द गरिएको छ। यो केवल स्याम्पल प्रिभ्यू हो।',
      'Final certificate download and printing are disabled until the Offline Workshop officially starts and is activated by the administrator. Sample preview only.'
    );
  }

  // 6. Learner eligibility check
  if (isVerifiedUser !== true || learnerEligible === false) {
    return deny(
      'LEARNER_INELIGIBLE',
      'तपाईँको खाता प्रमाणपत्र डाउनलोड/प्रिन्टका लागि योग्य छैन। कृपया प्रमाणित खाता र आवश्यक मूल्याङ्कन पूरा गर्नुहोस्।',
      'Your account has not met all certificate eligibility requirements yet.'
    );
  }

  // 7. Certificate presence, official issuance, and non-revoked checks
  if (!certificate || !certificate.certificateId || !certificate.certificateId.trim()) {
    return deny(
      'CERTIFICATE_NOT_ISSUED',
      'तपाईँको आधिकारिक प्रमाणपत्र अझै जारी वा स्वीकृत भएको छैन।',
      'No officially issued or approved certificate was found.'
    );
  }

  if (isSampleCertificateId(certificate.certificateId)) {
    return deny(
      'SAMPLE_CERTIFICATE',
      'यो केवल नमुना (Sample) प्रमाणपत्र हो; डाउनलोड वा प्रिन्ट गर्न सकिँदैन।',
      'This is a sample preview certificate and cannot be downloaded or printed.'
    );
  }

  if (isIssued !== true) {
    return deny(
      'CERTIFICATE_NOT_ISSUED',
      'यो प्रमाणपत्र आधिकारिक रूपमा जारी / अनलाइन दर्ता भइसकेको छैन।',
      'This certificate has not been officially issued or synced to the verification system yet.'
    );
  }

  if (certificate.status === 'revoked') {
    return deny(
      'CERTIFICATE_REVOKED',
      'यो प्रमाणपत्र रद्द (Revoked) गरिएको हुनाले डाउनलोड वा प्रिन्ट गर्न सकिँदैन।',
      'This certificate has been revoked and cannot be downloaded or printed.'
    );
  }

  if (certificate.status !== 'valid') {
    return deny(
      'CERTIFICATE_NOT_ISSUED',
      'प्रमाणपत्रको स्थिति मान्य नभएकाले डाउनलोड वा प्रिन्ट गर्न सकिँदैन।',
      'This certificate does not have a valid issued status.'
    );
  }

  return {
    allowed: true,
    mode: 'official',
    reasonCode: 'ELIGIBLE',
    reasonNe: 'तपाईँको आधिकारिक प्रमाणपत्र डाउनलोड र प्रिन्ट गर्न तयार छ।',
    reasonEn: 'Your official certificate is eligible for download and printing.',
  };
}
