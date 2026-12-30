export type CertificateAssetScope = 'regular' | 'institution' | 'any';

export const STATIC_CERT_ASSETS_PREFIX = '/assets/certificate/';
export const REGULAR_STATIC_ASSETS_DIR = '/assets/certificate/regular/';
export const INSTITUTION_STATIC_ASSETS_DIR = '/assets/certificate/institutions/';

export const REGULAR_STATIC_ASSET_STORAGE_KEY = 'ai_sikau_regular_cert_static_asset_config';
export const REGULAR_STATIC_ASSET_EVENT = 'ai_sikau_regular_cert_asset_updated';

const RASTER_EXT_PATTERN = /\.(?:png|jpe?g|webp)$/i;
const ASSET_EXT_PATTERN = /\.(?:png|jpe?g|webp|svg)$/i;
const SAFE_PATH_CHARS_PATTERN = /^\/assets\/certificate\/[a-zA-Z0-9/_-]+\.[a-zA-Z0-9]+$/;

const MUNICIPAL_ONLY_PATTERNS = [
  /\/assets\/certificate\/institutions\//i,
  /nepal_emblem/i,
  /municipal_seal/i,
  /chairperson_sig/i,
  /pagoda_skyline/i,
];

const REGULAR_ONLY_DIR_PATTERN = /\/assets\/certificate\/regular\//i;

export interface StaticAssetPreset {
  label: string;
  path: string;
  existsInRepo: boolean;
  note?: string;
}

/**
 * Verified existing static assets bundled in public/assets/certificate/ for Regular LMS.
 * Zero duplicate binaries are created; existing files are reused directly.
 * No fabricated signature is enabled by default.
 */
export const REGULAR_SIGNATURE_ASSET_PRESETS: readonly StaticAssetPreset[] = [
  {
    label: 'None (Clean Placeholder)',
    path: '',
    existsInRepo: true,
    note: 'Leaves a clean Authorized Signature box on the certificate.',
  },
  {
    label: 'Bundled Coordinator Signature (coordinator_sig.png)',
    path: '/assets/certificate/coordinator_sig.png',
    existsInRepo: true,
    note: 'Existing bundled PNG (260x95 RGBA). Confirm authorization before using for Regular LMS.',
  },
  {
    label: 'Planned Regular Path (regular/sarbodaya-signature.png)',
    path: '/assets/certificate/regular/sarbodaya-signature.png',
    existsInRepo: false,
    note: 'Target path for a dedicated authorized signature PNG once added to public/assets/certificate/regular/.',
  },
];

export const REGULAR_BRAND_ASSETS = {
  logo: '/assets/certificate/sarbodaya_logo.png',
  mountainBackdrop: '/assets/certificate/himalayan_mountains_clean.svg',
  circuitWatermark: '/assets/certificate/circuit_trace_watermark.svg',
  plannedLogoPath: '/assets/certificate/regular/sarbodaya-logo.png',
  plannedSignaturePath: '/assets/certificate/regular/sarbodaya-signature.png',
} as const;

export const REGULAR_LOGO_ASSET_PRESETS: readonly StaticAssetPreset[] = [
  {
    label: 'Bundled Sarbodaya Logo (sarbodaya_logo.png)',
    path: '/assets/certificate/sarbodaya_logo.png',
    existsInRepo: true,
    note: 'Existing bundled PNG (420x150 RGBA). Reused directly with zero duplication.',
  },
  {
    label: 'Planned Regular Logo Path (regular/sarbodaya-logo.png)',
    path: '/assets/certificate/regular/sarbodaya-logo.png',
    existsInRepo: false,
    note: 'Target path if you add a dedicated logo PNG to public/assets/certificate/regular/.',
  },
];

export const DEFAULT_REGULAR_TEMPLATE_BRANDING = {
  logoImageUrl: REGULAR_BRAND_ASSETS.logo,
  mountainBackdropUrl: REGULAR_BRAND_ASSETS.mountainBackdrop,
  circuitWatermarkUrl: REGULAR_BRAND_ASSETS.circuitWatermark,
  credentialRibbonText: 'SARBODAYA TECH · AI SIKAU LMS CREDENTIAL',
  subtitleText: 'सफलताको प्रमाणपत्र · Ai Sikau Regular LMS Certificate',
  footerTagline: 'Learn AI. Understand AI. Apply AI. — www.sarbodaya.com.np',
} as const;

export interface RegularTemplateBrandingInput {
  logoImageUrl?: string;
  mountainBackdropUrl?: string;
  circuitWatermarkUrl?: string;
  credentialRibbonText?: string;
  subtitleText?: string;
  footerTagline?: string;
}

export interface ResolvedRegularTemplateConfig {
  logoImageUrl: string;
  mountainBackdropUrl: string;
  circuitWatermarkUrl: string;
  credentialRibbonText: string;
  subtitleText: string;
  footerTagline: string;
}

function sanitizeTemplateText(raw: unknown, fallback: string, maxLen: number): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(/\s+/g, ' ').trim().slice(0, maxLen);
  return cleaned || fallback;
}

/**
 * Resolves Regular LMS template branding and static asset paths safely.
 * Always restricts assets to the 'regular' scope (blocks Base64, blob:, external URLs,
 * path traversal, and institutional/municipal asset paths).
 */
export function resolveRegularTemplateConfig(
  input?: Partial<RegularTemplateBrandingInput> | null
): ResolvedRegularTemplateConfig {
  return {
    logoImageUrl: sanitizeStaticAssetPathOrFallback(
      input?.logoImageUrl,
      'regular',
      DEFAULT_REGULAR_TEMPLATE_BRANDING.logoImageUrl,
      { allowSvg: true }
    ),
    mountainBackdropUrl: sanitizeStaticAssetPathOrFallback(
      input?.mountainBackdropUrl,
      'regular',
      DEFAULT_REGULAR_TEMPLATE_BRANDING.mountainBackdropUrl,
      { allowSvg: true }
    ),
    circuitWatermarkUrl: sanitizeStaticAssetPathOrFallback(
      input?.circuitWatermarkUrl,
      'regular',
      DEFAULT_REGULAR_TEMPLATE_BRANDING.circuitWatermarkUrl,
      { allowSvg: true }
    ),
    credentialRibbonText: sanitizeTemplateText(
      input?.credentialRibbonText,
      DEFAULT_REGULAR_TEMPLATE_BRANDING.credentialRibbonText,
      80
    ),
    subtitleText: sanitizeTemplateText(
      input?.subtitleText,
      DEFAULT_REGULAR_TEMPLATE_BRANDING.subtitleText,
      100
    ),
    footerTagline: sanitizeTemplateText(
      input?.footerTagline,
      DEFAULT_REGULAR_TEMPLATE_BRANDING.footerTagline,
      100
    ),
  };
}

export const BAGLUNG_WARD_10_ASSET_DEFAULTS = {
  organizerLogoUrl: '/assets/certificate/nepal_emblem.png',
  partnerLogoUrl: '/assets/certificate/sarbodaya_logo.png',
  leftSignatureUrl: '/assets/certificate/chairperson_sig.png',
  rightSignatureUrl: '/assets/certificate/coordinator_sig.png',
  officialSealUrl: '/assets/certificate/municipal_seal.png',
  bottomPagodaSkylineUrl: '/assets/certificate/pagoda_skyline_clean.svg',
  circuitWatermarkUrl: '/assets/certificate/circuit_trace_watermark.svg',
  mountainBackdropUrl: '/assets/certificate/himalayan_mountains_clean.svg',
  plannedInstitutionDir: '/assets/certificate/institutions/baglung-ward-10/',
} as const;

export interface StaticAssetPathValidationResult {
  valid: boolean;
  sanitizedPath: string;
  reasonNe?: string;
  reasonEn?: string;
}

/**
 * Strictly validates a static certificate asset path bundled under public/assets/certificate/.
 * - Rejects Base64 data:, blob:, http:, https:, javascript:, file: URIs
 * - Rejects path traversal (..), backslashes, query strings, hashes, and double slashes
 * - Enforces strict separation between Regular LMS and Official Institution assets
 */
export function validateStaticCertificateAssetPath(
  rawPath: unknown,
  scope: CertificateAssetScope,
  options?: { allowEmpty?: boolean; allowSvg?: boolean }
): StaticAssetPathValidationResult {
  const allowEmpty = options?.allowEmpty ?? true;
  const allowSvg = options?.allowSvg ?? true;

  if (typeof rawPath !== 'string') {
    return allowEmpty
      ? { valid: true, sanitizedPath: '' }
      : {
          valid: false,
          sanitizedPath: '',
          reasonNe: 'सही स्थिर छवि पथ (Asset Path) आवश्यक छ।',
          reasonEn: 'A valid static asset path is required.',
        };
  }

  const trimmed = rawPath.trim();
  if (!trimmed) {
    return allowEmpty
      ? { valid: true, sanitizedPath: '' }
      : {
          valid: false,
          sanitizedPath: '',
          reasonNe: 'सही स्थिर छवि पथ (Asset Path) आवश्यक छ।',
          reasonEn: 'A valid static asset path is required.',
        };
  }

  const lower = trimmed.toLowerCase();
  if (lower.startsWith('data:')) {
    return {
      valid: false,
      sanitizedPath: '',
      reasonNe: 'Base64 छवि डेटा अनुमति छैन। कृपया /assets/certificate/... पथ प्रयोग गर्नुहोस्।',
      reasonEn: 'Base64 image data is not allowed. Use a static /assets/certificate/... path.',
    };
  }

  if (
    lower.startsWith('http:') ||
    lower.startsWith('https:') ||
    lower.startsWith('blob:') ||
    lower.startsWith('javascript:') ||
    lower.startsWith('file:')
  ) {
    return {
      valid: false,
      sanitizedPath: '',
      reasonNe: 'बाह्य URL वा unsafe URI अनुमति छैन। कृपया स्थिर /assets/certificate/... पथ प्रयोग गर्नुहोस्।',
      reasonEn: 'External or unsafe URIs are not allowed here. Use a static /assets/certificate/... path.',
    };
  }

  if (
    trimmed.length > 200 ||
    !trimmed.startsWith(STATIC_CERT_ASSETS_PREFIX) ||
    trimmed.includes('..') ||
    trimmed.includes('//') ||
    trimmed.includes('\\') ||
    trimmed.includes('?') ||
    trimmed.includes('#') ||
    !SAFE_PATH_CHARS_PATTERN.test(trimmed)
  ) {
    return {
      valid: false,
      sanitizedPath: '',
      reasonNe: 'अमान्य पथ ढाँचा। पथ /assets/certificate/ बाट सुरु हुनुपर्छ र सुरक्षित अक्षर मात्र हुनुपर्छ।',
      reasonEn: 'Invalid path format. Path must start with /assets/certificate/ with safe characters only.',
    };
  }

  const extOk = allowSvg ? ASSET_EXT_PATTERN.test(trimmed) : RASTER_EXT_PATTERN.test(trimmed);
  if (!extOk) {
    return {
      valid: false,
      sanitizedPath: '',
      reasonNe: allowSvg
        ? 'केवल .png, .jpg, .jpeg, .webp वा .svg फाइल मात्र मान्य छन्।'
        : 'हस्ताक्षरका लागि केवल .png, .jpg, .jpeg वा .webp फाइल मात्र मान्य छन्।',
      reasonEn: allowSvg
        ? 'Only .png, .jpg, .jpeg, .webp, or .svg files are supported.'
        : 'Only raster .png, .jpg, .jpeg, or .webp files are allowed for signatures.',
    };
  }

  if (scope === 'regular' && MUNICIPAL_ONLY_PATTERNS.some((p) => p.test(trimmed))) {
    return {
      valid: false,
      sanitizedPath: '',
      reasonNe: 'Regular LMS प्रमाणपत्रमा वडा वा संस्थागत छाप/हस्ताक्षर/लोगो प्रयोग गर्न पाइँदैन।',
      reasonEn: 'Institutional seals, emblems, or ward signatures cannot be used on Regular LMS certificates.',
    };
  }

  if (scope === 'institution' && REGULAR_ONLY_DIR_PATTERN.test(trimmed)) {
    return {
      valid: false,
      sanitizedPath: '',
      reasonNe: 'Official Institution प्रमाणपत्रमा Regular LMS को dedicated asset पथ प्रयोग गर्न पाइँदैन।',
      reasonEn: 'Regular LMS-only assets cannot be used in Official Institution fields.',
    };
  }

  return {
    valid: true,
    sanitizedPath: trimmed,
  };
}

export function isValidStaticCertificateAssetPath(
  rawPath: unknown,
  scope: CertificateAssetScope,
  options?: { allowEmpty?: boolean; allowSvg?: boolean }
): rawPath is string {
  return validateStaticCertificateAssetPath(rawPath, scope, options).valid;
}

export function sanitizeStaticAssetPathOrFallback(
  rawPath: unknown,
  scope: CertificateAssetScope,
  fallback: string,
  options?: { allowSvg?: boolean }
): string {
  if (typeof rawPath !== 'string') return fallback;
  const trimmed = rawPath.trim();
  if (trimmed === '') return '';
  const check = validateStaticCertificateAssetPath(trimmed, scope, {
    allowEmpty: true,
    allowSvg: options?.allowSvg ?? true,
  });
  return check.valid ? check.sanitizedPath : fallback;
}

export interface RegularStaticAssetConfig extends RegularTemplateBrandingInput {
  signatureImageUrl: string;
  signerName: string;
  signerDesignation: string;
  organizationLabel: string;
  authorizedConfirmed: boolean;
  updatedBy?: string;
  updatedAt?: string;
}

/**
 * Reads the browser-local, Base64-free Regular LMS static asset path config.
 * Strictly strips any Base64/data:, external URL, or municipal/ward asset path.
 */
export function getRegularStaticAssetConfig(): RegularStaticAssetConfig | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(REGULAR_STATIC_ASSET_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<RegularStaticAssetConfig>;
    const rawPath = typeof parsed.signatureImageUrl === 'string' ? parsed.signatureImageUrl.trim() : '';
    const pathCheck = validateStaticCertificateAssetPath(rawPath, 'regular', {
      allowEmpty: true,
      allowSvg: false,
    });
    const safePath = pathCheck.valid ? pathCheck.sanitizedPath : '';
    const resolvedTemplate = resolveRegularTemplateConfig(parsed);

    return {
      signatureImageUrl: safePath,
      signerName: typeof parsed.signerName === 'string' ? parsed.signerName.trim().slice(0, 80) : '',
      signerDesignation:
        typeof parsed.signerDesignation === 'string' && parsed.signerDesignation.trim()
          ? parsed.signerDesignation.trim().slice(0, 80)
          : 'Authorized Signatory',
      organizationLabel:
        typeof parsed.organizationLabel === 'string' && parsed.organizationLabel.trim()
          ? parsed.organizationLabel.trim().slice(0, 100)
          : 'Sarbodaya Tech – Ai Sikau',
      authorizedConfirmed: parsed.authorizedConfirmed === true && Boolean(safePath),
      logoImageUrl: resolvedTemplate.logoImageUrl,
      mountainBackdropUrl: resolvedTemplate.mountainBackdropUrl,
      circuitWatermarkUrl: resolvedTemplate.circuitWatermarkUrl,
      credentialRibbonText: resolvedTemplate.credentialRibbonText,
      subtitleText: resolvedTemplate.subtitleText,
      footerTagline: resolvedTemplate.footerTagline,
      ...(typeof parsed.updatedBy === 'string' ? { updatedBy: parsed.updatedBy.trim().slice(0, 128) } : {}),
      ...(typeof parsed.updatedAt === 'string' ? { updatedAt: parsed.updatedAt } : {}),
    };
  } catch {
    return null;
  }
}

/**
 * Saves ONLY a validated non-Base64 static asset path, template branding, and signer metadata locally.
 * Zero Firestore writes and zero Base64 image payloads.
 */
export function saveRegularStaticAssetConfig(
  input: RegularStaticAssetConfig
): { ok: true; config: RegularStaticAssetConfig } | { ok: false; reasonNe: string; reasonEn: string } {
  const pathCheck = validateStaticCertificateAssetPath(input.signatureImageUrl, 'regular', {
    allowEmpty: true,
    allowSvg: false,
  });
  if (!pathCheck.valid) {
    return {
      ok: false,
      reasonNe: pathCheck.reasonNe ?? 'अमान्य स्थिर छवि पथ।',
      reasonEn: pathCheck.reasonEn ?? 'Invalid static asset path.',
    };
  }

  if (pathCheck.sanitizedPath && input.authorizedConfirmed !== true) {
    return {
      ok: false,
      reasonNe: 'कृपया यो हस्ताक्षर छवि Regular LMS प्रमाणपत्रका लागि अधिकृत भएको पुष्टि गर्नुहोस्।',
      reasonEn: 'Please confirm that this signature asset is authorized for Regular LMS certificates.',
    };
  }

  // Validate optional template asset paths if explicitly provided
  const templateAssetFields: Array<{ key: keyof RegularTemplateBrandingInput; label: string }> = [
    { key: 'logoImageUrl', label: 'Logo' },
    { key: 'mountainBackdropUrl', label: 'Mountain backdrop' },
    { key: 'circuitWatermarkUrl', label: 'Circuit watermark' },
  ];

  const existing = getRegularStaticAssetConfig();
  const validatedTemplatePaths: Partial<RegularTemplateBrandingInput> = {};
  for (const field of templateAssetFields) {
    const rawVal = input[field.key];
    if (rawVal === undefined) {
      validatedTemplatePaths[field.key] =
        existing?.[field.key] ?? DEFAULT_REGULAR_TEMPLATE_BRANDING[field.key];
      continue;
    }
    const check = validateStaticCertificateAssetPath(rawVal, 'regular', {
      allowEmpty: true,
      allowSvg: true,
    });
    if (!check.valid) {
      return {
        ok: false,
        reasonNe: `${field.label}: ${check.reasonNe ?? 'अमान्य स्थिर छवि पथ।'}`,
        reasonEn: `${field.label}: ${check.reasonEn ?? 'Invalid static asset path.'}`,
      };
    }
    validatedTemplatePaths[field.key] = check.sanitizedPath;
  }

  const saved: RegularStaticAssetConfig = {
    signatureImageUrl: pathCheck.sanitizedPath,
    signerName: input.signerName.trim().slice(0, 80),
    signerDesignation: input.signerDesignation.trim().slice(0, 80) || 'Authorized Signatory',
    organizationLabel: input.organizationLabel.trim().slice(0, 100) || 'Sarbodaya Tech – Ai Sikau',
    authorizedConfirmed: Boolean(pathCheck.sanitizedPath) && input.authorizedConfirmed === true,
    logoImageUrl: validatedTemplatePaths.logoImageUrl,
    mountainBackdropUrl: validatedTemplatePaths.mountainBackdropUrl,
    circuitWatermarkUrl: validatedTemplatePaths.circuitWatermarkUrl,
    credentialRibbonText: sanitizeTemplateText(
      input.credentialRibbonText ?? existing?.credentialRibbonText,
      DEFAULT_REGULAR_TEMPLATE_BRANDING.credentialRibbonText,
      80
    ),
    subtitleText: sanitizeTemplateText(
      input.subtitleText ?? existing?.subtitleText,
      DEFAULT_REGULAR_TEMPLATE_BRANDING.subtitleText,
      100
    ),
    footerTagline: sanitizeTemplateText(
      input.footerTagline ?? existing?.footerTagline,
      DEFAULT_REGULAR_TEMPLATE_BRANDING.footerTagline,
      100
    ),
    ...(input.updatedBy ? { updatedBy: input.updatedBy.trim().slice(0, 128) } : {}),
    updatedAt: new Date().toISOString(),
  };

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(REGULAR_STATIC_ASSET_STORAGE_KEY, JSON.stringify(saved));
      window.dispatchEvent(new CustomEvent(REGULAR_STATIC_ASSET_EVENT, { detail: saved }));
    } catch {
      return {
        ok: false,
        reasonNe: 'ब्राउजरमा सेटिङ सुरक्षित गर्न सकिएन।',
        reasonEn: 'Failed to save static asset path in browser storage.',
      };
    }
  }

  return { ok: true, config: saved };
}

export function clearRegularStaticAssetConfig(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(REGULAR_STATIC_ASSET_STORAGE_KEY);
    window.dispatchEvent(new CustomEvent(REGULAR_STATIC_ASSET_EVENT, { detail: null }));
  } catch {
    // Ignore storage removal errors
  }
}
