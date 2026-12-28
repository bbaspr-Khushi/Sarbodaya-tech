import { SiteSettingsAvailabilityStatus, isSampleCertificateId } from './certificateEligibility';

export const REGULAR_CERTIFICATE_TYPE = 'AISIKAU_LMS' as const;
export const LEGACY_REGULAR_CERTIFICATE_TYPE = 'lms_regular' as const;
export type CertificateType = 'ward_official' | typeof REGULAR_CERTIFICATE_TYPE;
export type StoredCertificateType = CertificateType | typeof LEGACY_REGULAR_CERTIFICATE_TYPE;

export interface RegularCertificateSettingsConfig {
  regularCertificateEnabled?: boolean;
}

export interface RegularCertificateCandidate {
  certificateId: string;
  certificateType?: StoredCertificateType | string;
  status?: 'valid' | 'revoked' | string;
}

export type RegularCertificateDenialReason =
  | 'ELIGIBLE'
  | 'REGULAR_CERT_DISABLED'
  | 'SETTINGS_UNAVAILABLE'
  | 'SETTINGS_INVALID'
  | 'LEARNER_INELIGIBLE'
  | 'WRONG_CERTIFICATE_TYPE'
  | 'SAMPLE_CERTIFICATE'
  | 'CERTIFICATE_NOT_ISSUED'
  | 'CERTIFICATE_REVOKED';

export interface RegularCertificateEligibilityInput {
  siteSettings: RegularCertificateSettingsConfig | null | undefined;
  availabilityStatus?: SiteSettingsAvailabilityStatus;
  isVerifiedUser?: boolean;
  learnerEligible?: boolean;
  isIssued?: boolean;
  certificate?: RegularCertificateCandidate | null;
}

export interface RegularCertificateEligibilityResult {
  allowed: boolean;
  mode: 'official' | 'sample';
  certificateType: typeof REGULAR_CERTIFICATE_TYPE;
  reasonCode: RegularCertificateDenialReason;
  reasonNe: string;
  reasonEn: string;
}

function denyRegular(
  reasonCode: Exclude<RegularCertificateDenialReason, 'ELIGIBLE'>,
  reasonNe: string,
  reasonEn: string
): RegularCertificateEligibilityResult {
  return {
    allowed: false,
    mode: 'sample',
    certificateType: REGULAR_CERTIFICATE_TYPE,
    reasonCode,
    reasonNe,
    reasonEn,
  };
}

/**
 * Normalizes a Firestore certificateType field safely.
 * - Canonical 'AISIKAU_LMS' and legacy 'lms_regular' both normalize to 'AISIKAU_LMS'.
 * - Legacy records without certificateType are ALWAYS treated as 'ward_official'
 *   so existing Ward Official Certificates are never downgraded or mislabeled.
 */
export function normalizeCertificateType(raw: unknown): CertificateType {
  if (raw === REGULAR_CERTIFICATE_TYPE || raw === LEGACY_REGULAR_CERTIFICATE_TYPE) {
    return REGULAR_CERTIFICATE_TYPE;
  }
  return 'ward_official';
}

/**
 * Independent eligibility evaluator for the Ai Sikau Regular LMS Certificate.
 *
 * Explicitly does NOT depend on:
 * - Offline Workshop start date or active/inactive status
 * - Ward Official Certificate toggle (certificatePrintDownloadEnabled)
 * - Municipal approval or Ward branding
 *
 * Depends strictly on:
 * - Independent regularCertificateEnabled admin toggle (default true when CMS doc is missing; denied when unavailable/loading)
 * - Verified learner meeting existing LMS assessment requirements
 * - Officially issued, non-sample, non-revoked 'AISIKAU_LMS' (or legacy 'lms_regular') certificate
 */
export function evaluateRegularCertificateEligibility(
  input: RegularCertificateEligibilityInput
): RegularCertificateEligibilityResult {
  const {
    siteSettings,
    availabilityStatus,
    isVerifiedUser,
    learnerEligible,
    isIssued,
    certificate,
  } = input;

  // 1. Admin toggle availability check (fail-closed if unavailable/loading)
  if (availabilityStatus === 'unavailable') {
    return denyRegular(
      'SETTINGS_UNAVAILABLE',
      'प्रणाली सेटिङ हाल उपलब्ध नभएकाले नियमित LMS प्रमाणपत्र डाउनलोड/प्रिन्ट अस्थायी रूपमा रोकिएको छ।',
      'Platform settings are currently unavailable. Regular LMS certificate export is temporarily disabled.'
    );
  }

  if (availabilityStatus === 'loading') {
    return denyRegular(
      'SETTINGS_UNAVAILABLE',
      'प्रमाणपत्र सेटिङ लोड हुँदैछ। कृपया एकछिन प्रतीक्षा गर्नुहोस्।',
      'Certificate settings are loading. Please wait a moment.'
    );
  }

  // When CMS doc is explicitly loaded, enforce the exact boolean value.
  // When CMS doc is 'missing' (never customized yet), default is enabled (true).
  if (availabilityStatus === 'loaded') {
    if (!siteSettings) {
      return denyRegular(
        'SETTINGS_INVALID',
        'प्रमाणपत्र सेटिङ अमान्य छ। नियमित LMS प्रमाणपत्र डाउनलोड/प्रिन्ट हाल बन्द छ।',
        'Certificate settings are invalid. Regular LMS certificate export is disabled.'
      );
    }
    if (
      siteSettings.regularCertificateEnabled !== undefined &&
      typeof siteSettings.regularCertificateEnabled !== 'boolean'
    ) {
      return denyRegular(
        'SETTINGS_INVALID',
        'नियमित प्रमाणपत्र सेटिङ अमान्य ढाँचामा छ।',
        'Regular certificate setting has an invalid value.'
      );
    }
    if (siteSettings.regularCertificateEnabled === false) {
      return denyRegular(
        'REGULAR_CERT_DISABLED',
        'प्रशासकद्वारा Ai Sikau नियमित LMS प्रमाणपत्र हाल बन्द (OFF) गरिएको छ।',
        'The Ai Sikau Regular LMS Certificate is currently turned OFF by the administrator.'
      );
    }
  } else if (siteSettings && siteSettings.regularCertificateEnabled === false) {
    return denyRegular(
      'REGULAR_CERT_DISABLED',
      'प्रशासकद्वारा Ai Sikau नियमित LMS प्रमाणपत्र हाल बन्द (OFF) गरिएको छ।',
      'The Ai Sikau Regular LMS Certificate is currently turned OFF by the administrator.'
    );
  }

  // 2. Existing LMS completion and examination eligibility
  if (isVerifiedUser !== true || learnerEligible !== true) {
    return denyRegular(
      'LEARNER_INELIGIBLE',
      'नियमित LMS प्रमाणपत्रका लागि कृपया प्रमाणित खाताबाट सम्बन्धित तहको मूल्याङ्कन (≥६०%) उत्तीर्ण गर्नुहोस्।',
      'Complete and pass the required LMS assessment (≥60%) with a verified account to earn this certificate.'
    );
  }

  // 3. Certificate issuance & type checks
  if (!certificate || !certificate.certificateId || !certificate.certificateId.trim()) {
    return denyRegular(
      'CERTIFICATE_NOT_ISSUED',
      'तपाईँको नियमित LMS प्रमाणपत्र अझै जारी भएको छैन। तलको बटनबाट जारी गर्नुहोस्।',
      'Your Regular LMS Certificate has not been issued yet. Issue it below to view and download.'
    );
  }

  if (normalizeCertificateType(certificate.certificateType) !== REGULAR_CERTIFICATE_TYPE) {
    return denyRegular(
      'WRONG_CERTIFICATE_TYPE',
      'यो प्रमाणपत्र नियमित LMS प्रमाणपत्र होइन।',
      'This certificate record is not a Regular LMS Certificate.'
    );
  }

  if (isSampleCertificateId(certificate.certificateId)) {
    return denyRegular(
      'SAMPLE_CERTIFICATE',
      'यो केवल नमुना (Sample) प्रमाणपत्र हो; डाउनलोड वा प्रिन्ट गर्न सकिँदैन।',
      'This is a sample preview certificate and cannot be downloaded or printed.'
    );
  }

  if (isIssued !== true) {
    return denyRegular(
      'CERTIFICATE_NOT_ISSUED',
      'यो प्रमाणपत्र अनलाइन प्रमाणीकरण प्रणालीमा दर्ता हुन बाँकी छ।',
      'This certificate is not yet registered in the online verification system.'
    );
  }

  if (certificate.status === 'revoked') {
    return denyRegular(
      'CERTIFICATE_REVOKED',
      'यो प्रमाणपत्र रद्द (Revoked) गरिएको छ; डाउनलोड वा प्रिन्ट गर्न सकिँदैन।',
      'This certificate has been revoked and cannot be downloaded or printed.'
    );
  }

  if (certificate.status !== 'valid') {
    return denyRegular(
      'CERTIFICATE_NOT_ISSUED',
      'प्रमाणपत्रको स्थिति मान्य नभएकाले डाउनलोड वा प्रिन्ट गर्न सकिँदैन।',
      'This certificate does not have a valid status.'
    );
  }

  return {
    allowed: true,
    mode: 'official',
    certificateType: REGULAR_CERTIFICATE_TYPE,
    reasonCode: 'ELIGIBLE',
    reasonNe: 'तपाईँको Ai Sikau नियमित LMS प्रमाणपत्र डाउनलोड, PDF, PNG र प्रिन्टका लागि तयार छ।',
    reasonEn: 'Your Ai Sikau Regular LMS Certificate is ready for download, PDF, PNG, and printing.',
  };
}

/**
 * Determines whether the Ward Official Certificate interface should be shown
 * to learners. Strictly fail-closed: hidden unless platform settings are loaded
 * AND the existing admin toggle `certificatePrintDownloadEnabled` is explicitly true.
 * Admin Certificate Studio and existing public verification records remain unaffected.
 */
export function isWardCertificateVisibleToLearners(
  siteSettings: { certificatePrintDownloadEnabled?: boolean } | null | undefined,
  availabilityStatus?: SiteSettingsAvailabilityStatus
): boolean {
  if (availabilityStatus !== 'loaded') return false;
  return siteSettings?.certificatePrintDownloadEnabled === true;
}
