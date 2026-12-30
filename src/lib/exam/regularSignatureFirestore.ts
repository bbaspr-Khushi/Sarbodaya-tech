import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import {
  DEFAULT_APPROVED_SIGNATURE_ORIGINS,
  DEFAULT_REGULAR_LMS_SIGNATURE_SETTINGS,
  RegularLmsSignatureSettings,
  RegularSignatureError,
  sanitizeRegularSignatureSettings,
} from './regularSignatureConfig';
import { getRegularStaticAssetConfig } from './staticCertificateAssets';

const CONFIG_COLLECTION = 'regularCertificateConfig';
const SIGNATURE_DOC_ID = 'signature';

export async function loadRegularSignatureConfig(): Promise<RegularLmsSignatureSettings> {
  let base: RegularLmsSignatureSettings = { ...DEFAULT_REGULAR_LMS_SIGNATURE_SETTINGS };
  try {
    const snap = await getDoc(doc(db, CONFIG_COLLECTION, SIGNATURE_DOC_ID));
    if (snap.exists()) {
      const raw = snap.data() as Partial<RegularLmsSignatureSettings>;
      base = sanitizeRegularSignatureSettings(raw, DEFAULT_APPROVED_SIGNATURE_ORIGINS);
    }
  } catch {
    // Fail softly to neutral placeholder defaults (never invent a signature or identity)
    base = { ...DEFAULT_REGULAR_LMS_SIGNATURE_SETTINGS };
  }

  // Spark-Free MVP: overlay validated Base64-free static asset path config if set locally
  const localStatic = getRegularStaticAssetConfig();
  if (localStatic) {
    return sanitizeRegularSignatureSettings(
      {
        ...base,
        signatureImageUrl: localStatic.signatureImageUrl,
        signerName: localStatic.signerName,
        signerDesignation: localStatic.signerDesignation,
        organizationLabel: localStatic.organizationLabel,
        authorizedConfirmed: localStatic.authorizedConfirmed,
        updatedBy: localStatic.updatedBy ?? base.updatedBy,
        updatedAt: localStatic.updatedAt ?? base.updatedAt,
      },
      DEFAULT_APPROVED_SIGNATURE_ORIGINS
    );
  }

  return base;
}

export async function saveRegularSignatureMetadata(params: {
  isAdmin: boolean;
  uid: string | null;
  settings: RegularLmsSignatureSettings;
  approvedOrigins?: readonly string[];
}): Promise<RegularLmsSignatureSettings> {
  if (!params.isAdmin || !params.uid || !params.uid.trim()) {
    throw new RegularSignatureError(
      'UNAUTHORIZED_ADMIN',
      'नियमित LMS हस्ताक्षर सेटिङ सुरक्षित गर्न प्रशासक अनुमति आवश्यक छ।',
      'Administrator authorization is required to save Regular LMS signature settings.'
    );
  }

  const sanitized = sanitizeRegularSignatureSettings(
    params.settings,
    params.approvedOrigins ?? DEFAULT_APPROVED_SIGNATURE_ORIGINS
  );

  // Never persist base64/data URLs in Firestore
  if (sanitized.signatureImageUrl.toLowerCase().startsWith('data:')) {
    throw new RegularSignatureError(
      'INVALID_URL',
      'Firestore मा base64 छवि डेटा सुरक्षित गर्न अनुमति छैन।',
      'Storing base64 image data in Firestore is not permitted.'
    );
  }

  const payload: Record<string, unknown> = {
    configId: SIGNATURE_DOC_ID,
    signatureImageUrl: sanitized.signatureImageUrl,
    signerName: sanitized.signerName,
    signerDesignation: sanitized.signerDesignation,
    organizationLabel: sanitized.organizationLabel,
    authorizedConfirmed: sanitized.authorizedConfirmed,
    updatedBy: params.uid.trim(),
    updatedAt: serverTimestamp(),
  };

  if (sanitized.signatureStoragePath) {
    payload.signatureStoragePath = sanitized.signatureStoragePath;
  }
  if (sanitized.signatureContentType) {
    payload.signatureContentType = sanitized.signatureContentType;
  }
  if (typeof sanitized.signatureFileSizeBytes === 'number') {
    payload.signatureFileSizeBytes = sanitized.signatureFileSizeBytes;
  }
  if (sanitized.signatureFileName) {
    payload.signatureFileName = sanitized.signatureFileName;
  }

  await setDoc(doc(db, CONFIG_COLLECTION, SIGNATURE_DOC_ID), payload);

  return {
    ...sanitized,
    updatedBy: params.uid.trim(),
    updatedAt: new Date().toISOString(),
  };
}
