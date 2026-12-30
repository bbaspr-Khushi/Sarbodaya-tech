import { isValidStaticCertificateAssetPath } from './staticCertificateAssets';

export const MAX_SIGNATURE_FILE_BYTES = 2 * 1024 * 1024; // 2 MB
export const ALLOWED_SIGNATURE_MIME_TYPES = ['image/png', 'image/jpeg'] as const;
export const ALLOWED_SIGNATURE_EXTENSIONS = ['.png', '.jpg', '.jpeg'] as const;
export const DEFAULT_REGULAR_SIGNATURE_DESIGNATION = 'Authorized Signatory';
export const DEFAULT_REGULAR_SIGNATURE_ORGANIZATION = 'Sarbodaya Tech – Ai Sikau';

/**
 * Approved external storage origins allowed for Regular LMS signature URLs.
 * Empty by default because no approved persistent cloud storage provider
 * (non-Blaze) is currently configured in this project.
 * Populated only when the owner approves and configures a secure provider.
 */
export const DEFAULT_APPROVED_SIGNATURE_ORIGINS: readonly string[] = [];

export type SignatureMimeType = (typeof ALLOWED_SIGNATURE_MIME_TYPES)[number];

export interface RegularLmsSignatureSettings {
  signatureImageUrl: string;
  signatureStoragePath?: string;
  signatureContentType?: SignatureMimeType;
  signatureFileSizeBytes?: number;
  signatureFileName?: string;
  signerName: string;
  signerDesignation: string;
  organizationLabel: string;
  authorizedConfirmed: boolean;
  updatedBy?: string;
  updatedAt?: string;
}

export const DEFAULT_REGULAR_LMS_SIGNATURE_SETTINGS: RegularLmsSignatureSettings = {
  signatureImageUrl: '',
  signerName: '',
  signerDesignation: DEFAULT_REGULAR_SIGNATURE_DESIGNATION,
  organizationLabel: DEFAULT_REGULAR_SIGNATURE_ORGANIZATION,
  authorizedConfirmed: false,
};

export interface SignatureFileCandidate {
  name: string;
  type: string;
  size: number;
  bytes?: Uint8Array;
}

export type SignatureValidationErrorCode =
  | 'MISSING_FILE'
  | 'INVALID_MIME'
  | 'INVALID_EXTENSION'
  | 'INVALID_MAGIC_BYTES'
  | 'FILE_EMPTY'
  | 'FILE_TOO_LARGE'
  | 'UNAUTHORIZED_ADMIN'
  | 'STORAGE_NOT_CONFIGURED'
  | 'INVALID_URL'
  | 'AUTHORIZATION_UNCONFIRMED'
  | 'UPLOAD_FAILED';

export interface SignatureValidationResult {
  valid: boolean;
  code?: SignatureValidationErrorCode;
  mimeType?: SignatureMimeType;
  messageNe?: string;
  messageEn?: string;
}

export interface RegularSignatureUploadResult {
  imageUrl: string;
  storagePath: string;
  contentType: SignatureMimeType;
  sizeBytes: number;
  fileName: string;
}

export interface RegularSignatureAuthContext {
  isAdmin: boolean;
  uid: string | null;
}

export interface RegularSignatureStorageProvider {
  readonly providerName: string;
  readonly isConfigured: boolean;
  uploadSignature(params: {
    file: File | SignatureFileCandidate;
    uid: string;
    onProgress?: (percent: number) => void;
  }): Promise<RegularSignatureUploadResult>;
  deleteSignature(params: { storagePath: string; uid: string }): Promise<void>;
}

export class RegularSignatureError extends Error {
  readonly code: SignatureValidationErrorCode;
  readonly messageNe: string;
  readonly messageEn: string;

  constructor(code: SignatureValidationErrorCode, messageNe: string, messageEn: string) {
    super(messageEn);
    this.name = 'RegularSignatureError';
    this.code = code;
    this.messageNe = messageNe;
    this.messageEn = messageEn;
  }
}

export function hasPngSignature(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  );
}

export function hasJpegSignature(bytes: Uint8Array): boolean {
  return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

function getFileExtension(name: string): string {
  const idx = name.lastIndexOf('.');
  if (idx < 0) return '';
  return name.slice(idx).toLowerCase();
}

export function validateSignatureFile(file: SignatureFileCandidate | null | undefined): SignatureValidationResult {
  if (!file) {
    return {
      valid: false,
      code: 'MISSING_FILE',
      messageNe: 'कृपया अपलोड गर्न हस्ताक्षर छवि छान्नुहोस्।',
      messageEn: 'Please select a signature image file to upload.',
    };
  }

  const ext = getFileExtension(file.name);
  if (!ALLOWED_SIGNATURE_EXTENSIONS.includes(ext as (typeof ALLOWED_SIGNATURE_EXTENSIONS)[number])) {
    return {
      valid: false,
      code: 'INVALID_EXTENSION',
      messageNe: 'केवल .png, .jpg वा .jpeg हस्ताक्षर फाइल मात्र स्वीकार्य छन्।',
      messageEn: 'Only .png, .jpg, or .jpeg signature files are supported.',
    };
  }

  if (!ALLOWED_SIGNATURE_MIME_TYPES.includes(file.type as SignatureMimeType)) {
    return {
      valid: false,
      code: 'INVALID_MIME',
      messageNe: 'अमान्य फाइल प्रकार। कृपया PNG वा JPG/JPEG छवि मात्र अपलोड गर्नुहोस्।',
      messageEn: 'Invalid file type. Please upload only a PNG or JPG/JPEG image.',
    };
  }

  if (file.size <= 0) {
    return {
      valid: false,
      code: 'FILE_EMPTY',
      messageNe: 'छानिएको फाइल खाली छ। कृपया मान्य हस्ताक्षर छवि छान्नुहोस्।',
      messageEn: 'The selected file is empty. Please choose a valid signature image.',
    };
  }

  if (file.size > MAX_SIGNATURE_FILE_BYTES) {
    return {
      valid: false,
      code: 'FILE_TOO_LARGE',
      messageNe: 'हस्ताक्षर फाइल २ MB भन्दा सानो हुनुपर्छ।',
      messageEn: 'Signature image must be 2 MB or smaller.',
    };
  }

  if (file.bytes) {
    const isPng = file.type === 'image/png';
    const matchesMagic = isPng ? hasPngSignature(file.bytes) : hasJpegSignature(file.bytes);
    if (!matchesMagic) {
      return {
        valid: false,
        code: 'INVALID_MAGIC_BYTES',
        messageNe: 'फाइल सामग्री मान्य PNG/JPG छविसँग मेल खाँदैन।',
        messageEn: 'File contents do not match a valid PNG or JPEG image header.',
      };
    }
  }

  return {
    valid: true,
    mimeType: file.type as SignatureMimeType,
  };
}

/**
 * Strictly validates that a stored Regular LMS signature URL:
 * - Is HTTPS (never data:, blob:, javascript:, http:)
 * - Never embeds base64 payloads
 * - Matches an explicitly approved storage origin
 */
export function isApprovedSignatureImageUrl(
  url: unknown,
  approvedOrigins: readonly string[] = DEFAULT_APPROVED_SIGNATURE_ORIGINS
): url is string {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 500) return false;
  if (trimmed.toLowerCase().startsWith('data:')) return false;
  if (trimmed.toLowerCase().startsWith('javascript:')) return false;
  if (trimmed.toLowerCase().startsWith('blob:')) return false;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }

  if (parsed.protocol !== 'https:') return false;
  if (approvedOrigins.length === 0) return false;
  return approvedOrigins.includes(parsed.origin);
}

/**
 * Validates either:
 * - A safe static raster asset path under /assets/certificate/ scoped strictly to 'regular'
 *   (no municipal/ward assets, no SVG, no Base64, no traversal)
 * - OR an approved external HTTPS signature image URL
 */
export function isValidRegularSignatureSource(
  url: unknown,
  approvedOrigins: readonly string[] = DEFAULT_APPROVED_SIGNATURE_ORIGINS
): url is string {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/assets/certificate/')) {
    return isValidStaticCertificateAssetPath(trimmed, 'regular', {
      allowEmpty: false,
      allowSvg: false,
    });
  }
  return isApprovedSignatureImageUrl(trimmed, approvedOrigins);
}

export function sanitizeRegularSignatureSettings(
  input: Partial<RegularLmsSignatureSettings> | null | undefined,
  approvedOrigins: readonly string[] = DEFAULT_APPROVED_SIGNATURE_ORIGINS
): RegularLmsSignatureSettings {
  if (!input) return { ...DEFAULT_REGULAR_LMS_SIGNATURE_SETTINGS };

  const rawUrl = typeof input.signatureImageUrl === 'string' ? input.signatureImageUrl.trim() : '';
  const safeUrl = isValidRegularSignatureSource(rawUrl, approvedOrigins) ? rawUrl : '';

  const signerName =
    typeof input.signerName === 'string' ? input.signerName.trim().slice(0, 80) : '';
  const signerDesignation =
    typeof input.signerDesignation === 'string' && input.signerDesignation.trim()
      ? input.signerDesignation.trim().slice(0, 80)
      : DEFAULT_REGULAR_SIGNATURE_DESIGNATION;
  const organizationLabel =
    typeof input.organizationLabel === 'string' && input.organizationLabel.trim()
      ? input.organizationLabel.trim().slice(0, 100)
      : DEFAULT_REGULAR_SIGNATURE_ORGANIZATION;

  return {
    signatureImageUrl: safeUrl,
    ...(safeUrl && typeof input.signatureStoragePath === 'string'
      ? { signatureStoragePath: input.signatureStoragePath.trim().slice(0, 200) }
      : {}),
    ...(safeUrl &&
    (input.signatureContentType === 'image/png' || input.signatureContentType === 'image/jpeg')
      ? { signatureContentType: input.signatureContentType }
      : {}),
    ...(safeUrl &&
    typeof input.signatureFileSizeBytes === 'number' &&
    input.signatureFileSizeBytes > 0 &&
    input.signatureFileSizeBytes <= MAX_SIGNATURE_FILE_BYTES
      ? { signatureFileSizeBytes: input.signatureFileSizeBytes }
      : {}),
    ...(safeUrl && typeof input.signatureFileName === 'string'
      ? { signatureFileName: input.signatureFileName.trim().slice(0, 120) }
      : {}),
    signerName,
    signerDesignation,
    organizationLabel,
    authorizedConfirmed: input.authorizedConfirmed === true,
    ...(typeof input.updatedBy === 'string' ? { updatedBy: input.updatedBy.trim().slice(0, 128) } : {}),
    ...(typeof input.updatedAt === 'string' ? { updatedAt: input.updatedAt } : {}),
  };
}

export function resolveDisplayableRegularSignature(
  config: Partial<RegularLmsSignatureSettings> | null | undefined,
  approvedOrigins: readonly string[] = DEFAULT_APPROVED_SIGNATURE_ORIGINS
): {
  imageUrl: string | null;
  signerName: string;
  signerDesignation: string;
  organizationLabel: string;
} {
  const sanitized = sanitizeRegularSignatureSettings(config, approvedOrigins);
  return {
    imageUrl: sanitized.signatureImageUrl || null,
    signerName: sanitized.signerName,
    signerDesignation: sanitized.signerDesignation,
    organizationLabel: sanitized.organizationLabel,
  };
}

/**
 * Default safe storage provider used when no approved cloud image storage
 * provider is configured on the project (Spark plan / no Blaze billing enabled).
 * Never fakes an upload and never stores base64 image data in Firestore.
 */
export const unconfiguredRegularSignatureStorageProvider: RegularSignatureStorageProvider = {
  providerName: 'unconfigured',
  isConfigured: false,
  async uploadSignature() {
    throw new RegularSignatureError(
      'STORAGE_NOT_CONFIGURED',
      'सुरक्षित छवि भण्डारण (Storage Provider) हाल कन्फिगर गरिएको छैन। फाइल अपलोड सुरक्षित रूपमा रोकिएको छ।',
      'No approved secure image storage provider is currently configured. Upload was safely blocked.'
    );
  },
  async deleteSignature() {
    throw new RegularSignatureError(
      'STORAGE_NOT_CONFIGURED',
      'सुरक्षित छवि भण्डारण (Storage Provider) हाल कन्फिगर गरिएको छैन।',
      'No approved secure image storage provider is currently configured.'
    );
  },
};

function assertAdminContext(auth: RegularSignatureAuthContext): string {
  if (!auth.isAdmin || !auth.uid || !auth.uid.trim()) {
    throw new RegularSignatureError(
      'UNAUTHORIZED_ADMIN',
      'नियमित LMS हस्ताक्षर व्यवस्थापनका लागि प्रशासक अनुमति आवश्यक छ।',
      'Administrator authorization is required to manage the Regular LMS signature.'
    );
  }
  return auth.uid.trim();
}

export async function uploadRegularSignatureWithAuth(params: {
  auth: RegularSignatureAuthContext;
  file: File | SignatureFileCandidate;
  authorizedConfirmed: boolean;
  previousSettings: RegularLmsSignatureSettings;
  storageProvider: RegularSignatureStorageProvider;
  approvedOrigins?: readonly string[];
  onProgress?: (percent: number) => void;
}): Promise<RegularLmsSignatureSettings> {
  const uid = assertAdminContext(params.auth);

  if (!params.authorizedConfirmed) {
    throw new RegularSignatureError(
      'AUTHORIZATION_UNCONFIRMED',
      'कृपया अपलोड गरिएको हस्ताक्षर प्रमाणपत्र जारी गर्न अधिकृत भएको पुष्टि गर्नुहोस्।',
      'Please confirm that this signature is authorized for certificate issuance.'
    );
  }

  let candidate: SignatureFileCandidate;
  if (typeof File !== 'undefined' && params.file instanceof File) {
    const headerSlice = await params.file.slice(0, 12).arrayBuffer();
    candidate = {
      name: params.file.name,
      type: params.file.type,
      size: params.file.size,
      bytes: new Uint8Array(headerSlice),
    };
  } else {
    candidate = params.file as SignatureFileCandidate;
  }

  const validation = validateSignatureFile(candidate);
  if (!validation.valid) {
    throw new RegularSignatureError(
      validation.code ?? 'INVALID_MIME',
      validation.messageNe ?? 'अमान्य हस्ताक्षर फाइल।',
      validation.messageEn ?? 'Invalid signature file.'
    );
  }

  if (!params.storageProvider.isConfigured) {
    throw new RegularSignatureError(
      'STORAGE_NOT_CONFIGURED',
      'सुरक्षित छवि भण्डारण (Storage Provider) हाल कन्फिगर गरिएको छैन। अघिल्लो सेटिङ सुरक्षित राखिएको छ।',
      'No approved secure image storage provider is currently configured. Previous settings were preserved.'
    );
  }

  let uploaded: RegularSignatureUploadResult;
  try {
    uploaded = await params.storageProvider.uploadSignature({
      file: params.file,
      uid,
      onProgress: params.onProgress,
    });
  } catch (err) {
    if (err instanceof RegularSignatureError) throw err;
    throw new RegularSignatureError(
      'UPLOAD_FAILED',
      'हस्ताक्षर अपलोड असफल भयो। अघिल्लो सेटिङ सुरक्षित राखिएको छ।',
      'Signature upload failed. Previous settings were preserved.'
    );
  }

  const approvedOrigins = params.approvedOrigins ?? DEFAULT_APPROVED_SIGNATURE_ORIGINS;
  if (!isApprovedSignatureImageUrl(uploaded.imageUrl, approvedOrigins)) {
    throw new RegularSignatureError(
      'INVALID_URL',
      'भण्डारणबाट प्राप्त हस्ताक्षर URL मान्य/अधिकृत छैन। अघिल्लो सेटिङ सुरक्षित राखिएको छ।',
      'Uploaded signature URL did not pass origin validation. Previous settings were preserved.'
    );
  }

  return {
    ...params.previousSettings,
    signatureImageUrl: uploaded.imageUrl,
    signatureStoragePath: uploaded.storagePath,
    signatureContentType: uploaded.contentType,
    signatureFileSizeBytes: uploaded.sizeBytes,
    signatureFileName: uploaded.fileName,
    authorizedConfirmed: true,
    updatedBy: uid,
    updatedAt: new Date().toISOString(),
  };
}

export async function removeRegularSignatureWithAuth(params: {
  auth: RegularSignatureAuthContext;
  previousSettings: RegularLmsSignatureSettings;
  storageProvider: RegularSignatureStorageProvider;
}): Promise<RegularLmsSignatureSettings> {
  const uid = assertAdminContext(params.auth);

  if (params.previousSettings.signatureStoragePath) {
    if (!params.storageProvider.isConfigured) {
      throw new RegularSignatureError(
        'STORAGE_NOT_CONFIGURED',
        'भण्डारण प्रदायक कन्फिगर नभएकाले रिमोट हस्ताक्षर फाइल हटाउन सकिएन।',
        'Cannot remove remote signature file because no storage provider is configured.'
      );
    }
    await params.storageProvider.deleteSignature({
      storagePath: params.previousSettings.signatureStoragePath,
      uid,
    });
  }

  return {
    signerName: params.previousSettings.signerName,
    signerDesignation: params.previousSettings.signerDesignation,
    organizationLabel: params.previousSettings.organizationLabel,
    signatureImageUrl: '',
    authorizedConfirmed: false,
    updatedBy: uid,
    updatedAt: new Date().toISOString(),
  };
}
