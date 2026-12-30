import { useState, useEffect } from 'react';
import {
  BAGLUNG_WARD_10_ASSET_DEFAULTS,
  sanitizeStaticAssetPathOrFallback,
  validateStaticCertificateAssetPath,
} from './staticCertificateAssets';

export interface CertificateTemplateConfig {
  organizerBadgeText: string;
  organizerOffice: string;
  organizerWard: string;
  technicalPartnerText: string;
  leftSignatoryTitle: string;
  leftSignatoryOffice: string;
  rightSignatoryTitle: string;
  rightSignatoryOffice: string;
  organizerLogoUrl: string;
  partnerLogoUrl: string;
  leftSignatureUrl: string;
  rightSignatureUrl: string;
  officialSealUrl: string;
  bottomPagodaSkylineUrl: string;
  circuitWatermarkUrl?: string;
  mountainBackdropUrl?: string;
  lastUpdated?: string;
}

export const DEFAULT_CERTIFICATE_TEMPLATE_CONFIG: CertificateTemplateConfig = {
  organizerBadgeText: 'आयोजक',
  organizerOffice: 'बागलुङ नगरपालिका',
  organizerWard: 'वडा नं. १० को कार्यालय',
  technicalPartnerText: 'प्राविधिक तथा शैक्षिक सहयोग : Sarbodaya Tech – Ai Sikau',
  leftSignatoryTitle: 'वडा अध्यक्ष',
  leftSignatoryOffice: 'बागलुङ नगरपालिका, वडा नं. १०',
  rightSignatoryTitle: 'कार्यक्रम संयोजक',
  rightSignatoryOffice: 'Sarbodaya Tech – Ai Sikau',
  organizerLogoUrl: BAGLUNG_WARD_10_ASSET_DEFAULTS.organizerLogoUrl,
  partnerLogoUrl: BAGLUNG_WARD_10_ASSET_DEFAULTS.partnerLogoUrl,
  leftSignatureUrl: BAGLUNG_WARD_10_ASSET_DEFAULTS.leftSignatureUrl,
  rightSignatureUrl: BAGLUNG_WARD_10_ASSET_DEFAULTS.rightSignatureUrl,
  officialSealUrl: BAGLUNG_WARD_10_ASSET_DEFAULTS.officialSealUrl,
  bottomPagodaSkylineUrl: BAGLUNG_WARD_10_ASSET_DEFAULTS.bottomPagodaSkylineUrl,
  circuitWatermarkUrl: BAGLUNG_WARD_10_ASSET_DEFAULTS.circuitWatermarkUrl,
  mountainBackdropUrl: BAGLUNG_WARD_10_ASSET_DEFAULTS.mountainBackdropUrl,
};

const INSTITUTION_ASSET_FIELDS = [
  'organizerLogoUrl',
  'partnerLogoUrl',
  'leftSignatureUrl',
  'rightSignatureUrl',
  'officialSealUrl',
  'bottomPagodaSkylineUrl',
  'circuitWatermarkUrl',
  'mountainBackdropUrl',
] as const;

type InstitutionAssetField = (typeof INSTITUTION_ASSET_FIELDS)[number];

const SIGNATURE_FIELDS = new Set<InstitutionAssetField>([
  'leftSignatureUrl',
  'rightSignatureUrl',
]);

const STORAGE_KEY = 'ai_sikau_certificate_template_config';
const EVENT_NAME = 'ai_sikau_cert_template_updated';

export function validateCertificateTemplateAssets(
  config: Partial<CertificateTemplateConfig>
): { valid: boolean; errors: Partial<Record<InstitutionAssetField, { ne: string; en: string }>> } {
  const errors: Partial<Record<InstitutionAssetField, { ne: string; en: string }>> = {};
  for (const field of INSTITUTION_ASSET_FIELDS) {
    const val = config[field];
    if (val === undefined) continue;
    const check = validateStaticCertificateAssetPath(val, 'institution', {
      allowEmpty: true,
      allowSvg: !SIGNATURE_FIELDS.has(field),
    });
    if (!check.valid) {
      errors[field] = {
        ne: check.reasonNe ?? 'अमान्य स्थिर छवि पथ।',
        en: check.reasonEn ?? 'Invalid static asset path.',
      };
    }
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Strips any Base64 data: URLs, unsafe URIs, path traversal, or Regular-only paths
 * from a certificate template configuration. Falls back to safe default static paths
 * when an invalid legacy value is encountered in localStorage.
 */
export function sanitizeCertificateTemplateConfig(
  raw: Partial<CertificateTemplateConfig> | null | undefined
): CertificateTemplateConfig {
  if (!raw) return DEFAULT_CERTIFICATE_TEMPLATE_CONFIG;
  return {
    ...DEFAULT_CERTIFICATE_TEMPLATE_CONFIG,
    ...raw,
    organizerLogoUrl: sanitizeStaticAssetPathOrFallback(
      raw.organizerLogoUrl,
      'institution',
      DEFAULT_CERTIFICATE_TEMPLATE_CONFIG.organizerLogoUrl
    ),
    partnerLogoUrl: sanitizeStaticAssetPathOrFallback(
      raw.partnerLogoUrl,
      'institution',
      DEFAULT_CERTIFICATE_TEMPLATE_CONFIG.partnerLogoUrl
    ),
    leftSignatureUrl: sanitizeStaticAssetPathOrFallback(
      raw.leftSignatureUrl,
      'institution',
      DEFAULT_CERTIFICATE_TEMPLATE_CONFIG.leftSignatureUrl,
      { allowSvg: false }
    ),
    rightSignatureUrl: sanitizeStaticAssetPathOrFallback(
      raw.rightSignatureUrl,
      'institution',
      DEFAULT_CERTIFICATE_TEMPLATE_CONFIG.rightSignatureUrl,
      { allowSvg: false }
    ),
    officialSealUrl: sanitizeStaticAssetPathOrFallback(
      raw.officialSealUrl,
      'institution',
      DEFAULT_CERTIFICATE_TEMPLATE_CONFIG.officialSealUrl
    ),
    bottomPagodaSkylineUrl: sanitizeStaticAssetPathOrFallback(
      raw.bottomPagodaSkylineUrl,
      'institution',
      DEFAULT_CERTIFICATE_TEMPLATE_CONFIG.bottomPagodaSkylineUrl
    ),
    circuitWatermarkUrl: sanitizeStaticAssetPathOrFallback(
      raw.circuitWatermarkUrl,
      'institution',
      DEFAULT_CERTIFICATE_TEMPLATE_CONFIG.circuitWatermarkUrl ?? ''
    ),
    mountainBackdropUrl: sanitizeStaticAssetPathOrFallback(
      raw.mountainBackdropUrl,
      'institution',
      DEFAULT_CERTIFICATE_TEMPLATE_CONFIG.mountainBackdropUrl ?? ''
    ),
  };
}

export function getCertificateTemplateConfig(): CertificateTemplateConfig {
  if (typeof window === 'undefined') {
    return DEFAULT_CERTIFICATE_TEMPLATE_CONFIG;
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CERTIFICATE_TEMPLATE_CONFIG;
    const parsed = JSON.parse(raw) as Partial<CertificateTemplateConfig>;
    return sanitizeCertificateTemplateConfig(parsed);
  } catch (err) {
    console.warn('Failed to parse certificate template config from localStorage:', err);
    return DEFAULT_CERTIFICATE_TEMPLATE_CONFIG;
  }
}

export function saveCertificateTemplateConfig(
  config: Partial<CertificateTemplateConfig>
): CertificateTemplateConfig {
  if (typeof window === 'undefined') {
    return DEFAULT_CERTIFICATE_TEMPLATE_CONFIG;
  }
  try {
    const current = getCertificateTemplateConfig();
    const merged: CertificateTemplateConfig = sanitizeCertificateTemplateConfig({
      ...current,
      ...config,
      lastUpdated: new Date().toISOString(),
    });
    localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
    window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: merged }));
    return merged;
  } catch (err) {
    console.error('Failed to save certificate template config to localStorage:', err);
    return DEFAULT_CERTIFICATE_TEMPLATE_CONFIG;
  }
}

export function resetCertificateTemplateConfig(): CertificateTemplateConfig {
  if (typeof window === 'undefined') {
    return DEFAULT_CERTIFICATE_TEMPLATE_CONFIG;
  }
  try {
    localStorage.removeItem(STORAGE_KEY);
    window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: DEFAULT_CERTIFICATE_TEMPLATE_CONFIG }));
  } catch (err) {
    console.error('Failed to reset certificate template config:', err);
  }
  return DEFAULT_CERTIFICATE_TEMPLATE_CONFIG;
}

export function useCertificateTemplateConfig(): CertificateTemplateConfig {
  const [config, setConfig] = useState<CertificateTemplateConfig>(() => getCertificateTemplateConfig());

  useEffect(() => {
    const handleUpdate = () => {
      setConfig(getCertificateTemplateConfig());
    };
    window.addEventListener(EVENT_NAME, handleUpdate);
    window.addEventListener('storage', handleUpdate);
    return () => {
      window.removeEventListener(EVENT_NAME, handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, []);

  return config;
}
