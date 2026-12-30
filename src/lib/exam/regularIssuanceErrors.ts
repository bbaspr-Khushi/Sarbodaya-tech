export type RegularIssuanceErrorCode =
  | 'REGULAR_CERT_DISABLED'
  | 'SETTINGS_UNAVAILABLE'
  | 'MISSING_ATTEMPT'
  | 'INCOMPLETE_EXAM'
  | 'AUTH_REQUIRED'
  | 'PERMISSION_DENIED'
  | 'NETWORK_ERROR'
  | 'DUPLICATE_ISSUANCE'
  | 'INVALID_INPUT'
  | 'UNKNOWN';

export interface MappedRegularIssuanceError {
  code: RegularIssuanceErrorCode;
  messageNe: string;
  messageEn: string;
}

export class RegularCertificateIssuanceError extends Error {
  readonly code: RegularIssuanceErrorCode;

  constructor(code: RegularIssuanceErrorCode, debugMessage: string) {
    super(debugMessage);
    this.name = 'RegularCertificateIssuanceError';
    this.code = code;
  }
}

export function mapRegularIssuanceError(error: unknown): MappedRegularIssuanceError {
  if (error instanceof RegularCertificateIssuanceError) {
    return errorForCode(error.code);
  }

  const rawCode =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '').toLowerCase()
      : '';
  const rawMessage = (error instanceof Error ? error.message : String(error ?? '')).toLowerCase();

  if (
    rawCode === 'unauthenticated' ||
    rawMessage.includes('unauthenticated') ||
    rawMessage.includes('auth/requires-recent-login') ||
    rawMessage.includes('not signed in')
  ) {
    return errorForCode('AUTH_REQUIRED');
  }

  if (
    rawCode === 'already-exists' ||
    rawMessage.includes('already exists') ||
    rawMessage.includes('duplicate')
  ) {
    return errorForCode('DUPLICATE_ISSUANCE');
  }

  if (
    rawCode === 'permission-denied' ||
    rawMessage.includes('missing or insufficient permissions') ||
    rawMessage.includes('permission-denied')
  ) {
    return errorForCode('PERMISSION_DENIED');
  }

  if (
    rawCode === 'unavailable' ||
    rawCode === 'deadline-exceeded' ||
    rawMessage.includes('offline') ||
    rawMessage.includes('network') ||
    rawMessage.includes('failed to fetch')
  ) {
    return errorForCode('NETWORK_ERROR');
  }

  if (
    rawMessage.includes('masterexamattempts') ||
    rawMessage.includes('not-found') ||
    rawCode === 'not-found'
  ) {
    return errorForCode('MISSING_ATTEMPT');
  }

  if (
    rawMessage.includes('passed') ||
    rawMessage.includes('उत्तीर्ण') ||
    rawMessage.includes('मिलेन')
  ) {
    return errorForCode('INCOMPLETE_EXAM');
  }

  if (
    rawMessage.includes('नाम') ||
    rawMessage.includes('मोबाइल') ||
    rawMessage.includes('invalid') ||
    rawCode === 'invalid-argument'
  ) {
    return errorForCode('INVALID_INPUT');
  }

  return errorForCode('UNKNOWN');
}

function errorForCode(code: RegularIssuanceErrorCode): MappedRegularIssuanceError {
  switch (code) {
    case 'REGULAR_CERT_DISABLED':
      return {
        code,
        messageNe:
          'प्रशासकद्वारा नयाँ नियमित LMS प्रमाणपत्र जारी हाल बन्द (OFF) गरिएको छ। पहिले जारी भएका प्रमाणपत्रहरू यथावत डाउनलोड र प्रमाणीकरण गर्न सकिन्छ।',
        messageEn:
          'New Regular LMS certificate issuance is currently turned OFF by the administrator. Previously issued certificates remain downloadable and verifiable.',
      };
    case 'SETTINGS_UNAVAILABLE':
      return {
        code,
        messageNe:
          'प्लेटफर्म सेटिङ हाल लोड हुन नसकेकाले नयाँ नियमित LMS प्रमाणपत्र जारी अस्थायी रूपमा रोकिएको छ। कृपया केही समयपछि पुनः प्रयास गर्नुहोस्।',
        messageEn:
          'Platform settings are currently unavailable, so new Regular LMS certificate issuance is temporarily paused. Please try again shortly.',
      };
    case 'MISSING_ATTEMPT':
      return {
        code,
        messageNe:
          'यस तहको अनलाइन परीक्षा अभिलेख भेटिएन। कृपया पहिले मूल्याङ्कन पुनः पूरा गरी सुरक्षित गर्नुहोस्।',
        messageEn:
          'No online exam record was found for this level. Please complete and save the assessment first.',
      };
    case 'INCOMPLETE_EXAM':
      return {
        code,
        messageNe:
          'नियमित LMS प्रमाणपत्रका लागि सम्बन्धित तहको मूल्याङ्कन कम्तीमा ६०% अङ्कसहित उत्तीर्ण भएको हुनुपर्छ।',
        messageEn:
          'You must pass the LMS assessment for this level with at least 60% before issuing this certificate.',
      };
    case 'AUTH_REQUIRED':
      return {
        code,
        messageNe:
          'कृपया पहिले आफ्नो प्रमाणित Google खाताबाट लग-इन गर्नुहोस् र पुनः प्रयास गर्नुहोस्।',
        messageEn: 'Please sign in with your verified account and try again.',
      };
    case 'PERMISSION_DENIED':
      return {
        code,
        messageNe:
          'प्रमाणपत्र जारी गर्ने अनुमति अस्वीकृत भयो। कृपया लग-आउट गरी पुनः लग-इन गर्नुहोस्; समस्या कायम रहेमा प्रशासकलाई सम्पर्क गर्नुहोस्।',
        messageEn:
          'Permission to issue this certificate was denied. Please sign out and back in, or contact the administrator if the issue persists.',
      };
    case 'NETWORK_ERROR':
      return {
        code,
        messageNe:
          'इन्टरनेट जडान वा सर्भर सम्पर्कमा समस्या आयो। कृपया जडान जाँच गरी केही समयपछि पुनः प्रयास गर्नुहोस्।',
        messageEn:
          'A network or service connection error occurred. Please check your connection and try again shortly.',
      };
    case 'DUPLICATE_ISSUANCE':
      return {
        code,
        messageNe:
          'यस तहको प्रमाणपत्र पहिले नै जारी भइसकेको छ। कृपया पृष्ठ ताजा पारेर हेर्नुहोस्।',
        messageEn:
          'A certificate for this level has already been issued. Please refresh the page to view it.',
      };
    case 'INVALID_INPUT':
      return {
        code,
        messageNe:
          'कृपया मान्य पूरा नाम र नेपाल मोबाइल नम्बर जाँच गरी पुनः प्रयास गर्नुहोस्।',
        messageEn:
          'Please verify your full name and Nepal mobile number, then try again.',
      };
    case 'UNKNOWN':
    default:
      return {
        code: 'UNKNOWN',
        messageNe:
          'नियमित LMS प्रमाणपत्र जारी गर्न सकिएन। कृपया केही समयपछि पुनः प्रयास गर्नुहोस्।',
        messageEn:
          'Could not issue your Regular LMS Certificate. Please try again in a moment.',
      };
  }
}

export function buildPiiFreeIssuanceDiagnostic(details: {
  code: RegularIssuanceErrorCode;
  certificateId: string;
  attemptId: string;
  certificateLevel: string;
  nameBytes: number;
  errorCode?: string;
}): Record<string, string | number> {
  return {
    code: details.code,
    certificateId: details.certificateId,
    attemptId: details.attemptId,
    certificateLevel: details.certificateLevel,
    nameBytes: details.nameBytes,
    ...(details.errorCode ? { firebaseCode: details.errorCode } : {}),
  };
}
