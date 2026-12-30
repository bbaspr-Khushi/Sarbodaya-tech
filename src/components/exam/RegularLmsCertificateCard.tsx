import { useEffect, useRef, useState } from 'react';
import { getCertificateLevelDisplayInfo } from '../../lib/exam/masterExamEngine';
import { buildCertificateVerificationUrl } from '../../lib/exam/workshopFirestore';
import {
  buildRegularCertificateBodyText,
  buildRegularCertificateVerifyDisplayText,
  formatRegularCertificateIssueDate,
  REGULAR_CERT_HEIGHT,
  REGULAR_CERT_WIDTH,
  RegularCertificateDisplayData,
} from '../../lib/exam/regularCertificateExporter';
import {
  RegularLmsSignatureSettings,
  resolveDisplayableRegularSignature,
} from '../../lib/exam/regularSignatureConfig';
import {
  RegularTemplateBrandingInput,
  resolveRegularTemplateConfig,
} from '../../lib/exam/staticCertificateAssets';
import { CertificateQrCode } from '../CertificateQrCode';

interface RegularLmsCertificateCardProps {
  id?: string;
  certificate: RegularCertificateDisplayData;
  signatureConfig?: Partial<RegularLmsSignatureSettings> | null;
  templateConfig?: Partial<RegularTemplateBrandingInput> | null;
  approvedSignatureOrigins?: readonly string[];
  verificationUrl?: string;
  className?: string;
  isSamplePreview?: boolean;
}

/**
 * Dedicated A4 Landscape (1400 x 990) Ai Sikau Regular LMS Certificate card.
 * Uses only official Sarbodaya Tech – Ai Sikau branding.
 * Mirrors renderRegularCertificateCanvas() for pixel-consistent preview, PDF, PNG, and Print.
 */
export function RegularLmsCertificateCard({
  id = 'printable-regular-certificate',
  certificate,
  signatureConfig,
  templateConfig,
  approvedSignatureOrigins,
  verificationUrl,
  className = '',
  isSamplePreview = true,
}: RegularLmsCertificateCardProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateScale = () => {
      const w = el.clientWidth;
      if (w > 0) {
        setScale(Math.min(w / REGULAR_CERT_WIDTH, 1));
      }
    };

    updateScale();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', updateScale);
      return () => window.removeEventListener('resize', updateScale);
    }

    const observer = new ResizeObserver(() => updateScale());
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const meta = getCertificateLevelDisplayInfo(certificate.certificateLevel);
  const qrValue = verificationUrl || buildCertificateVerificationUrl(certificate.certificateId);
  const verifyDisplayText = buildRegularCertificateVerifyDisplayText(certificate.certificateId);
  const bodyText = buildRegularCertificateBodyText(certificate.certificateLevel);
  const issueDate = formatRegularCertificateIssueDate(certificate.issuedAt);
  const scaledHeight = Math.round(REGULAR_CERT_HEIGHT * scale);
  const resolvedSig = resolveDisplayableRegularSignature(signatureConfig, approvedSignatureOrigins);
  const resolvedTemplate = resolveRegularTemplateConfig(templateConfig);
  const [sigLoadFailed, setSigLoadFailed] = useState(false);
  const [logoLoadFailed, setLogoLoadFailed] = useState(false);
  const [mountainLoadFailed, setMountainLoadFailed] = useState(false);
  const [circuitLoadFailed, setCircuitLoadFailed] = useState(false);

  useEffect(() => {
    setSigLoadFailed(false);
  }, [resolvedSig.imageUrl]);

  useEffect(() => {
    setLogoLoadFailed(false);
  }, [resolvedTemplate.logoImageUrl]);

  useEffect(() => {
    setMountainLoadFailed(false);
  }, [resolvedTemplate.mountainBackdropUrl]);

  useEffect(() => {
    setCircuitLoadFailed(false);
  }, [resolvedTemplate.circuitWatermarkUrl]);

  const nameLen = certificate.learnerName.trim().length;
  const learnerNameSizeClass =
    nameLen > 40 ? 'text-[32px]' : nameLen > 28 ? 'text-[42px]' : 'text-[52px]';

  return (
    <div
      id={id}
      ref={containerRef}
      className={`regular-cert-print-shell relative w-full overflow-hidden rounded-xl shadow-2xl bg-white ${
        isSamplePreview ? 'certificate-sample-only' : ''
      } ${className}`}
      style={{
        height: scaledHeight > 0 ? `${scaledHeight}px` : undefined,
      }}
      data-certificate-type="AISIKAU_LMS"
      data-certificate-level={certificate.certificateLevel}
      data-certificate-id={certificate.certificateId}
      data-certificate-mode={isSamplePreview ? 'sample' : 'official'}
    >
      <div
        className="regular-cert-print-artboard relative select-none overflow-hidden text-center"
        style={{
          width: `${REGULAR_CERT_WIDTH}px`,
          height: `${REGULAR_CERT_HEIGHT}px`,
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
          background: 'linear-gradient(135deg, #FFFFFF 0%, #FCFDFE 55%, #F2F6FC 100%)',
          fontFamily: '"Manrope", "Noto Sans Devanagari", system-ui, -apple-system, sans-serif',
        }}
      >
        {/* Outer Deep Navy Frame */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 border-[18px] border-[#0D1B3E]"
        />
        {/* Inner Gold Accent Frame */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[28px] border-[3px] border-[#D97706]"
        />
        {/* Fine Navy Rule */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[36px] border border-[#1E3A8A]"
        />

        {/* Geometric Corner Accents (Navy & Gold) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1400 990"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          <polygon points="18,18 136,18 18,136" fill="#0D1B3E" />
          <polygon points="18,18 94,18 18,94" fill="#D97706" />
          <polygon points="1382,18 1264,18 1382,136" fill="#0D1B3E" />
          <polygon points="1382,18 1306,18 1382,94" fill="#D97706" />
          <polygon points="18,972 136,972 18,854" fill="#0D1B3E" />
          <polygon points="18,972 94,972 18,896" fill="#D97706" />
          <polygon points="1382,972 1264,972 1382,854" fill="#0D1B3E" />
          <polygon points="1382,972 1306,972 1382,896" fill="#D97706" />
        </svg>

        {/* Subtle Circuit Margin Traces */}
        {resolvedTemplate.circuitWatermarkUrl && !circuitLoadFailed && (
          <>
            <img
              src={resolvedTemplate.circuitWatermarkUrl}
              alt=""
              aria-hidden="true"
              onError={() => setCircuitLoadFailed(true)}
              className="pointer-events-none absolute opacity-[0.13]"
              style={{ left: '40px', top: '210px', width: '108px', height: '460px', objectFit: 'fill' }}
            />
            <img
              src={resolvedTemplate.circuitWatermarkUrl}
              alt=""
              aria-hidden="true"
              onError={() => setCircuitLoadFailed(true)}
              className="pointer-events-none absolute opacity-[0.13]"
              style={{
                right: '40px',
                top: '210px',
                width: '108px',
                height: '460px',
                objectFit: 'fill',
                transform: 'scaleX(-1)',
              }}
            />
          </>
        )}

        {/* Subtle Himalayan Mountain Backdrop */}
        {resolvedTemplate.mountainBackdropUrl && !mountainLoadFailed && (
          <img
            src={resolvedTemplate.mountainBackdropUrl}
            alt=""
            aria-hidden="true"
            onError={() => setMountainLoadFailed(true)}
            className="pointer-events-none absolute opacity-[0.24]"
            style={{
              left: '36px',
              top: '480px',
              width: '1328px',
              height: '370px',
              objectFit: 'fill',
            }}
          />
        )}

        {/* Official Sarbodaya Tech – Ai Sikau Logo */}
        <div
          className="absolute left-1/2 flex -translate-x-1/2 items-center justify-center"
          style={{ top: '56px', width: '420px', height: '122px' }}
        >
          {resolvedTemplate.logoImageUrl && !logoLoadFailed ? (
            <img
              src={resolvedTemplate.logoImageUrl}
              alt="Sarbodaya Tech – Ai Sikau Official Logo"
              onError={() => setLogoLoadFailed(true)}
              className="max-h-full max-w-full object-contain"
            />
          ) : (
            <div
              data-testid="regular-logo-fallback"
              className="flex h-[82px] w-[300px] flex-col items-center justify-center rounded-lg border-2 border-dashed border-[#CBD5E1] bg-white/80 text-center"
            >
              <span className="text-[22px] font-extrabold tracking-[0.04em] text-[#0D1B3E]">
                SARBODAYA TECH
              </span>
              <span className="text-[12px] font-semibold text-[#64748B]">
                Ai Sikau LMS · Logo Unavailable
              </span>
            </div>
          )}
        </div>

        {/* Brand Credential Ribbon */}
        <div
          className="absolute left-1/2 flex -translate-x-1/2 items-center justify-center rounded-full border-[1.6px] border-[#D97706] bg-[#0D1B3E] text-[13.5px] font-bold tracking-[0.08em] text-[#FDE68A] px-4 truncate"
          style={{ top: '192px', width: '460px', height: '34px' }}
        >
          {resolvedTemplate.credentialRibbonText}
        </div>

        {/* Title Zone */}
        <div
          className="absolute left-0 right-0 flex flex-col items-center text-center"
          style={{ top: '246px' }}
        >
          <h3
            className="text-[50px] font-bold tracking-[0.03em] text-[#0D1B3E] leading-[1.12]"
            style={{ fontFamily: 'Georgia, "Times New Roman", "Noto Sans Devanagari", serif' }}
          >
            CERTIFICATE OF COMPLETION
          </h3>
          <div className="mt-2.5 flex items-center justify-center gap-5">
            <div className="h-[1.6px] w-[185px] bg-[#D97706]" />
            <p className="text-[17px] font-semibold text-[#475569]">
              {resolvedTemplate.subtitleText}
            </p>
            <div className="h-[1.6px] w-[185px] bg-[#D97706]" />
          </div>
        </div>

        {/* Learner Recipient Zone */}
        <div
          className="absolute left-0 right-0 flex flex-col items-center text-center"
          style={{ top: '362px' }}
        >
          <p
            className="text-[18.5px] font-medium text-[#64748B]"
            style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
          >
            This is to certify that
          </p>
          <div className="mt-2 flex min-h-[70px] max-w-[1060px] items-center justify-center px-6">
            <span
              className={`${learnerNameSizeClass} font-extrabold leading-[1.18] tracking-tight text-[#1E3A8A] break-words`}
            >
              {certificate.learnerName}
            </span>
          </div>

          <div className="mt-1.5 flex items-center justify-center gap-3">
            <div className="h-[1.8px] w-[260px] bg-[#D97706]" />
            <span className="text-[18px] leading-none text-[#D97706]">★</span>
            <div className="h-[1.8px] w-[260px] bg-[#D97706]" />
          </div>

          <p className="mt-5 max-w-[980px] px-4 text-[20px] font-medium leading-[34px] text-[#1E293B]">
            {bodyText}
          </p>
        </div>

        {/* Divider Above Footer */}
        <div
          aria-hidden="true"
          className="absolute bg-[#CBD5E1]"
          style={{ left: '118px', top: '594px', width: '1164px', height: '1.2px' }}
        />

        {/* Left Column: Authorized Sarbodaya Tech Signatory (never invents a signature) */}
        <div
          className="absolute flex flex-col items-center text-center"
          style={{ left: '140px', top: '616px', width: '280px' }}
        >
          <div className="flex h-[84px] w-[228px] items-end justify-center">
            {resolvedSig.imageUrl && !sigLoadFailed ? (
              <img
                src={resolvedSig.imageUrl}
                alt={resolvedSig.signerName || resolvedSig.signerDesignation}
                onError={() => setSigLoadFailed(true)}
                className="max-h-full max-w-full object-contain object-bottom"
              />
            ) : (
              <div
                data-testid="regular-signature-placeholder"
                className="flex h-[54px] w-full items-center justify-center rounded-md border border-dashed border-[#CBD5E1] bg-white/70 px-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#94A3B8]"
              >
                Authorized Signature
              </div>
            )}
          </div>
          <div className="mt-[8px] h-[1.8px] w-[244px] bg-[#0D1B3E]" />
          {resolvedSig.signerName && (
            <p className="mt-[10px] text-[17px] font-extrabold leading-[1.2] text-[#0D1B3E] truncate max-w-[270px]">
              {resolvedSig.signerName}
            </p>
          )}
          <p
            className={`${resolvedSig.signerName ? 'mt-[3px] text-[15px]' : 'mt-[12px] text-[18px]'} font-bold leading-[1.2] text-[#0D1B3E] truncate max-w-[270px]`}
          >
            {resolvedSig.signerDesignation}
          </p>
          <p className="mt-[4px] text-[14.5px] font-medium text-[#475569] truncate max-w-[270px]">
            {resolvedSig.organizationLabel}
          </p>
        </div>

        {/* Center Column: Sarbodaya Tech Gold Emblem Seal (No Municipal Seal) */}
        <div
          className="absolute left-1/2 -translate-x-1/2 flex items-center justify-center"
          style={{ top: '616px', width: '144px', height: '144px' }}
        >
          <svg viewBox="0 0 144 144" className="h-full w-full" aria-hidden="true">
            <defs>
              <radialGradient id="aiSikauGoldSealGrad" cx="40%" cy="35%" r="65%">
                <stop offset="0%" stopColor="#FDE68A" />
                <stop offset="55%" stopColor="#D97706" />
                <stop offset="100%" stopColor="#92400E" />
              </radialGradient>
            </defs>
            <circle cx="72" cy="72" r="68" fill="url(#aiSikauGoldSealGrad)" />
            <circle cx="72" cy="72" r="59" fill="none" stroke="#FEF3C7" strokeWidth="1.5" strokeDasharray="4 3" />
            <circle cx="72" cy="72" r="53" fill="#0D1B3E" stroke="#F59E0B" strokeWidth="2.2" />
            <circle cx="72" cy="72" r="45" fill="none" stroke="rgba(245,158,11,0.55)" strokeWidth="1.2" />
            <text
              x="72"
              y="52"
              textAnchor="middle"
              fill="#FDE68A"
              fontSize="9.5"
              fontWeight="700"
              letterSpacing="0.5"
            >
              SARBODAYA TECH
            </text>
            <text
              x="72"
              y="76"
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="17"
              fontWeight="800"
            >
              Ai Sikau
            </text>
            <text
              x="72"
              y="96"
              textAnchor="middle"
              fill="#F59E0B"
              fontSize="9.5"
              fontWeight="700"
              letterSpacing="0.6"
            >
              VERIFIED LMS
            </text>
          </svg>
        </div>

        {/* Right Column: Dynamic QR Code for Public Verification (omitted on sample previews) */}
        <div
          className="absolute flex flex-col items-center text-center"
          style={{ right: '130px', top: '603px', width: '280px' }}
        >
          <div className="flex h-[146px] w-[146px] items-center justify-center bg-white border-2 border-[#D97706] p-[5px]">
            {isSamplePreview ? (
              <div
                data-testid="regular-certificate-sample-no-qr"
                className="flex h-full w-full items-center justify-center bg-[#F8FAFC] text-[12px] font-bold text-[#64748B] px-2 leading-tight"
              >
                SAMPLE — NO QR
              </div>
            ) : (
              <CertificateQrCode value={qrValue} size={132} />
            )}
          </div>
          <p className="mt-2.5 text-[12.5px] font-bold tracking-[0.08em] text-[#0D1B3E]">
            {isSamplePreview ? 'SAMPLE PREVIEW' : 'SCAN TO VERIFY'}
          </p>
          <p className="mt-0.5 font-mono text-[11px] font-medium text-[#475569] truncate max-w-[270px]">
            {verifyDisplayText}
          </p>
        </div>

        {/* Divider Above Metadata Bar */}
        <div
          aria-hidden="true"
          className="absolute bg-[#CBD5E1]"
          style={{ left: '118px', top: '838px', width: '1164px', height: '1px' }}
        />

        {/* Bottom Metadata Bar */}
        <div
          className="absolute flex items-center justify-between text-[15px] font-semibold text-[#334155]"
          style={{ left: '118px', right: '118px', top: '852px' }}
        >
          <span>Issue Date: {issueDate}</span>
          <span className="font-mono font-bold text-[#0D1B3E] tabular-nums">
            Certificate ID: {certificate.certificateId}
          </span>
          <span>Level: {meta.englishLabel}</span>
        </div>

        {/* Base Ribbon */}
        <div
          className="absolute left-1/2 flex -translate-x-1/2 items-center justify-center rounded-full border-[1.4px] border-[#D97706] bg-[#0D1B3E] text-[15px] font-semibold italic text-white px-5 truncate"
          style={{
            top: '898px',
            width: '580px',
            height: '34px',
            fontFamily: 'Georgia, "Times New Roman", serif',
          }}
        >
          {resolvedTemplate.footerTagline}
        </div>

        {/* Sample Watermark when preview-only */}
        {isSamplePreview && (
          <div
            aria-hidden="true"
            data-testid="regular-certificate-sample-watermark"
            className="pointer-events-none absolute inset-0 z-40 flex flex-col items-center justify-center overflow-hidden"
          >
            <div className="flex flex-col items-center justify-center gap-24 -rotate-[22deg] select-none">
              {[0, 1, 2].map((row) => (
                <div key={row} className="flex items-center justify-center gap-20 whitespace-nowrap">
                  {[0, 1].map((col) => (
                    <span
                      key={col}
                      className="text-[48px] font-black tracking-[0.14em] text-[#B91C1C]/20 uppercase border-4 border-[#B91C1C]/20 px-8 py-2 rounded-xl"
                    >
                      SAMPLE · नमुना · NOT OFFICIAL
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
