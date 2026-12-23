import { useState, useEffect } from 'react';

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
  organizerLogoUrl: '/assets/certificate/nepal_emblem.png',
  partnerLogoUrl: '/assets/certificate/sarbodaya_logo.png',
  leftSignatureUrl: '/assets/certificate/chairperson_sig.png',
  rightSignatureUrl: '/assets/certificate/coordinator_sig.png',
  officialSealUrl: '/assets/certificate/municipal_seal.png',
  bottomPagodaSkylineUrl: '/assets/certificate/pagoda_skyline_clean.svg',
  circuitWatermarkUrl: '/assets/certificate/circuit_trace_watermark.svg',
  mountainBackdropUrl: '/assets/certificate/himalayan_mountains_clean.svg',
};

const STORAGE_KEY = 'ai_sikau_certificate_template_config';
const EVENT_NAME = 'ai_sikau_cert_template_updated';

export function getCertificateTemplateConfig(): CertificateTemplateConfig {
  if (typeof window === 'undefined') {
    return DEFAULT_CERTIFICATE_TEMPLATE_CONFIG;
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CERTIFICATE_TEMPLATE_CONFIG;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_CERTIFICATE_TEMPLATE_CONFIG,
      ...parsed,
    };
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
    const updated: CertificateTemplateConfig = {
      ...current,
      ...config,
      lastUpdated: new Date().toISOString(),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: updated }));
    return updated;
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
