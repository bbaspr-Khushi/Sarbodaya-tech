import { useEffect, useRef, useState } from 'react';
import { Calendar } from 'lucide-react';
import { getCertificateLevelDisplayInfo } from '../../lib/exam/masterExamEngine';
import { CertificateTemplateConfig } from '../../lib/exam/certificateConfig';
import { buildCertificateVerificationUrl } from '../../lib/exam/workshopFirestore';
import {
  buildCertificateDisplayVerificationText,
  buildCertificateNarrativeText,
  CERTIFICATE_CANVAS_HEIGHT,
  CERTIFICATE_CANVAS_WIDTH,
  CertificateDisplayData,
  formatCertificateIssueDate,
} from '../../lib/exam/certificateExporter';
import { CertificateQrCode } from '../CertificateQrCode';

interface MunicipalCertificateCardProps {
  id?: string;
  certificate: CertificateDisplayData;
  template: CertificateTemplateConfig;
  verificationUrl?: string;
  className?: string;
  isSamplePreview?: boolean;
}

/**
 * Single shared A4 Landscape (1400 x 990) certificate template used across:
 * - Learner certificate preview (WorkshopMVP)
 * - Admin Certificate Studio live preview (AdminCertificateStudio)
 * - Browser Print view (#printable-certificate)
 *
 * Visually mirrors renderCertificateCanvas() in certificateExporter.ts so
 * preview, print, PNG export, and PDF export share the exact same layout,
 * assets, Himalayan mountain backdrop, dynamic level descriptions, and QR code.
 */
export function MunicipalCertificateCard({
  id,
  certificate,
  template,
  verificationUrl,
  className = '',
  isSamplePreview = true,
}: MunicipalCertificateCardProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateScale = () => {
      const w = el.clientWidth;
      if (w > 0) {
        setScale(Math.min(w / CERTIFICATE_CANVAS_WIDTH, 1));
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
  const [failedAssets, setFailedAssets] = useState<Record<string, true>>({});

  useEffect(() => {
    setFailedAssets({});
  }, [
    template.organizerLogoUrl,
    template.partnerLogoUrl,
    template.leftSignatureUrl,
    template.rightSignatureUrl,
    template.officialSealUrl,
  ]);

  const markAssetFailed = (key: string) => {
    setFailedAssets((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  };
  const displayVerifyText = buildCertificateDisplayVerificationText(certificate.certificateId);
  const narrative = buildCertificateNarrativeText(certificate.certificateLevel, template);
  const issueDateText = formatCertificateIssueDate(certificate.issuedAt);
  const mountainUrl =
    template.mountainBackdropUrl || '/assets/certificate/himalayan_mountains_clean.svg';
  const circuitUrl =
    template.circuitWatermarkUrl || '/assets/certificate/circuit_trace_watermark.svg';

  const scaledHeight = Math.round(CERTIFICATE_CANVAS_HEIGHT * scale);

  // Auto-fit very long learner names smoothly to mirror the canvas exporter
  const nameLength = certificate.learnerName.trim().length;
  const learnerNameSizeClass =
    nameLength > 40 ? 'text-[32px]' : nameLength > 28 ? 'text-[40px]' : 'text-[50px]';

  return (
    <div
      id={id}
      ref={containerRef}
      className={`certificate-print-shell relative w-full overflow-hidden rounded-xl shadow-2xl bg-white ${
        isSamplePreview ? 'certificate-sample-only' : ''
      } ${className}`}
      style={{
        height: scaledHeight > 0 ? `${scaledHeight}px` : undefined,
      }}
      data-certificate-level={certificate.certificateLevel}
      data-certificate-id={certificate.certificateId}
      data-certificate-mode={isSamplePreview ? 'sample' : 'official'}
    >
      {/* Fixed 1400 x 990 A4 Landscape Artboard scaled responsively */}
      <div
        className="certificate-print-artboard relative select-none overflow-hidden text-center"
        style={{
          width: `${CERTIFICATE_CANVAS_WIDTH}px`,
          height: `${CERTIFICATE_CANVAS_HEIGHT}px`,
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
          background: 'linear-gradient(135deg, #FFFFFF 0%, #FDFEFE 50%, #F1F7FD 100%)',
          fontFamily: '"Noto Sans Devanagari", "Manrope", system-ui, -apple-system, sans-serif',
        }}
      >
        {/* Outer Navy Frame (16px border matching canvas stroke) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 border-[16px] border-[#1E3A8A]"
        />
        {/* Inner Gold Accent Frame */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[26px] border-[2.5px] border-[#D97706]"
        />

        {/* 4 Corner Geometric Ribbon Folds (exact SVG polygons matching canvas) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1400 990"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          {/* Top-Left Fold (Royal Blue & Cyan) */}
          <polygon points="8,8 140,8 8,140" fill="#1E3A8A" />
          <polygon points="8,8 108,8 8,108" fill="#2563EB" />
          <polygon points="8,8 72,8 8,72" fill="#38BDF8" />
          {/* Top-Right Fold (Gold & Amber) */}
          <polygon points="1392,8 1270,8 1392,130" fill="#B45309" />
          <polygon points="1392,8 1308,8 1392,92" fill="#F59E0B" />
          {/* Bottom-Right Fold (Deep Navy) */}
          <polygon points="1392,982 1265,982 1392,855" fill="#1E3A8A" />
          <polygon points="1392,982 1305,982 1392,895" fill="#2563EB" />
          {/* Bottom-Left Fold (Gold accent) */}
          <polygon points="8,982 110,982 8,880" fill="#D97706" />
          <polygon points="8,982 72,982 8,918" fill="#FBBF24" />
        </svg>

        {/* Circuit Board Trace Watermarks (Left & Right Margins) */}
        <img
          src={circuitUrl}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute opacity-[0.22]"
          style={{ left: '32px', top: '185px', width: '118px', height: '490px', objectFit: 'fill' }}
        />
        <img
          src={circuitUrl}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute opacity-[0.22]"
          style={{
            right: '32px',
            top: '185px',
            width: '118px',
            height: '490px',
            objectFit: 'fill',
            transform: 'scaleX(-1)',
          }}
        />

        {/* Himalayan Mountain Panorama Backdrop (Only Mountains, clean vector) */}
        <img
          src={mountainUrl}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute opacity-[0.34]"
          style={{
            left: '28px',
            top: '470px',
            width: '1344px',
            height: '360px',
            objectFit: 'fill',
          }}
        />

        {/* ==================== HEADER ZONE (3 ZONES + TWO GOLD DIVIDERS) ==================== */}
        <div
          className="absolute flex items-center justify-center"
          style={{ left: '130px', top: '48px', width: '132px', height: '108px' }}
        >
          {template.organizerLogoUrl && !failedAssets.organizerLogo ? (
            <img
              src={template.organizerLogoUrl}
              alt="Government of Nepal Emblem"
              onError={() => markAssetFailed('organizerLogo')}
              className="max-h-full max-w-full object-contain"
            />
          ) : (
            <div className="flex h-[72px] w-[112px] items-center justify-center rounded-md border border-dashed border-[#CBD5E1] bg-white/80 text-[10px] font-semibold uppercase tracking-wide text-[#94A3B8]">
              Logo Missing
            </div>
          )}
        </div>

        {/* Vertical Gold Divider 1 */}
        <div
          aria-hidden="true"
          className="absolute bg-[#D97706]"
          style={{ left: '291px', top: '54px', width: '2px', height: '96px' }}
        />

        {/* Center Municipal Organizer Header */}
        <div
          className="absolute flex flex-col items-center justify-center text-center"
          style={{ left: '296px', top: '50px', width: '532px', height: '104px' }}
        >
          <h3 className="text-[34px] font-black leading-[1.2] text-[#1E3A8A]">
            {template.organizerOffice}
          </h3>
          <p className="mt-1 text-[21px] font-bold leading-[1.25] text-[#172033]">
            {template.organizerWard}
          </p>
        </div>

        {/* Vertical Gold Divider 2 */}
        <div
          aria-hidden="true"
          className="absolute bg-[#D97706]"
          style={{ left: '831px', top: '54px', width: '2px', height: '96px' }}
        />

        {/* Right: Sarbodaya Tech – Ai Sikau Official Logo */}
        <div
          className="absolute flex items-center justify-center"
          style={{ left: '864px', top: '48px', width: '390px', height: '108px' }}
        >
          {template.partnerLogoUrl && !failedAssets.partnerLogo ? (
            <img
              src={template.partnerLogoUrl}
              alt="Sarbodaya Tech – Ai Sikau Logo"
              onError={() => markAssetFailed('partnerLogo')}
              className="max-h-full max-w-full object-contain"
            />
          ) : (
            <div className="flex h-[68px] w-[220px] items-center justify-center rounded-md border border-dashed border-[#CBD5E1] bg-white/80 text-[11px] font-semibold uppercase tracking-wide text-[#94A3B8]">
              Partner Logo Missing
            </div>
          )}
        </div>

        {/* Dark Blue Notched Partner Ribbon Banner */}
        <div
          className="absolute flex items-center justify-center"
          style={{ left: '330px', top: '178px', width: '740px', height: '40px' }}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 740 40"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            <polygon points="0,0 20,0 20,40 0,40 12,20" fill="#172554" />
            <polygon points="740,0 720,0 720,40 740,40 728,20" fill="#172554" />
            <rect
              x="20"
              y="0.75"
              width="700"
              height="38.5"
              fill="#1E3A8A"
              stroke="#D97706"
              strokeWidth="1.5"
            />
          </svg>
          <span className="relative z-10 px-6 text-[16.5px] font-bold tracking-wide text-white leading-none">
            {template.technicalPartnerText}
          </span>
        </div>

        {/* ==================== CERTIFICATE TITLE ZONE ==================== */}
        <div
          className="absolute left-0 right-0 flex flex-col items-center text-center"
          style={{ top: '240px' }}
        >
          <h4 className="text-[38px] font-black leading-[1.2] text-[#1E3A8A]">
            {meta.certificateHeadingNepali}
          </h4>
          <div className="mt-2.5 flex items-center justify-center gap-5">
            <div className="h-[1.5px] w-[145px] bg-[#D97706]" />
            <p
              className="text-[18px] italic text-[#334155]"
              style={{ fontFamily: 'Georgia, "Noto Sans Devanagari", serif, system-ui' }}
            >
              {meta.certificateSubheadingEnglish}
            </p>
            <div className="h-[1.5px] w-[145px] bg-[#D97706]" />
          </div>
        </div>

        {/* ==================== LEARNER CERTIFICATION ZONE ==================== */}
        <div
          className="absolute left-0 right-0 flex flex-col items-center text-center"
          style={{ top: '344px' }}
        >
          <p className="text-[17px] font-semibold text-[#475569]">यो प्रमाणित गरिन्छ कि</p>
          <div className="mt-2 flex min-h-[68px] max-w-[1080px] items-center justify-center px-6">
            <span className={`${learnerNameSizeClass} font-black leading-[1.18] tracking-tight text-[#1D4ED8] break-words`}>
              {certificate.learnerName}
            </span>
          </div>

          {/* Centered Gold Star Ornament flanked by gold rules */}
          <div className="mt-1.5 flex items-center justify-center gap-3">
            <div className="h-[1.5px] w-[260px] bg-[#D97706]" />
            <span className="text-[18px] leading-none text-[#D97706]">★</span>
            <div className="h-[1.5px] w-[260px] bg-[#D97706]" />
          </div>

          {/* Dynamic Level Completion Narrative */}
          <p className="mt-5 max-w-[1080px] px-4 text-[18.5px] font-medium leading-[34px] text-[#1E293B]">
            {narrative}
          </p>
        </div>

        {/* Subtle Horizontal Divider Above Footer */}
        <div
          aria-hidden="true"
          className="absolute bg-[#CBD5E1]"
          style={{ left: '110px', top: '578px', width: '1180px', height: '1.2px' }}
        />

        {/* ==================== 3-COLUMN FOOTER ZONE ==================== */}
        {/* Left Column: Ward Chairperson Signature */}
        <div
          className="absolute flex flex-col items-center text-center"
          style={{ left: '120px', top: '600px', width: '260px' }}
        >
          <div className="flex h-[88px] w-[230px] items-end justify-center">
            {template.leftSignatureUrl && !failedAssets.leftSignature ? (
              <img
                src={template.leftSignatureUrl}
                alt={template.leftSignatoryTitle}
                onError={() => markAssetFailed('leftSignature')}
                className="max-h-full max-w-full object-contain object-bottom"
              />
            ) : (
              <div className="flex h-[54px] w-full items-center justify-center rounded-md border border-dashed border-[#CBD5E1] bg-white/80 text-[11px] font-semibold uppercase tracking-wide text-[#94A3B8]">
                Signature
              </div>
            )}
          </div>
          <div className="mt-[8px] h-[1.8px] w-[236px] bg-[#1E3A8A]" />
          <p className="mt-[12px] text-[18.5px] font-bold leading-[1.25] text-[#172033]">
            {template.leftSignatoryTitle}
          </p>
          <p className="mt-[4px] text-[15.5px] font-medium leading-[1.3] text-[#334155]">
            {template.leftSignatoryOffice}
          </p>
        </div>

        {/* Center Column: Official Municipal Seal & Actual QR Code */}
        <div
          className="absolute left-1/2 flex -translate-x-1/2 flex-col items-center text-center"
          style={{ top: '594px', width: '480px' }}
        >
          <div className="flex items-center justify-center gap-[30px]">
            <div className="flex h-[148px] w-[148px] shrink-0 items-center justify-center">
              {template.officialSealUrl && !failedAssets.officialSeal ? (
                <img
                  src={template.officialSealUrl}
                  alt="Official Municipal Seal"
                  onError={() => markAssetFailed('officialSeal')}
                  className="max-h-full max-w-full object-contain"
                />
              ) : (
                <div className="flex h-[112px] w-[112px] items-center justify-center rounded-full border border-dashed border-[#CBD5E1] bg-white/80 text-[10px] font-semibold uppercase tracking-wide text-[#94A3B8] text-center px-2">
                  Official Seal
                </div>
              )}
            </div>
            <div className="flex h-[120px] w-[120px] shrink-0 items-center justify-center bg-white p-[5px] border border-[#CBD5E1]">
              {isSamplePreview ? (
                <div
                  data-testid="ward-certificate-sample-no-qr"
                  className="flex h-full w-full flex-col items-center justify-center bg-[#F8FAFC] px-2 text-center text-[11px] font-bold leading-tight text-[#64748B]"
                >
                  <span>SAMPLE — NO QR</span>
                </div>
              ) : (
                <CertificateQrCode value={qrValue} size={110} />
              )}
            </div>
          </div>
          <p className="mt-[14px] font-mono text-[16.5px] font-bold leading-[1.2] text-[#1E3A8A] tabular-nums">
            Certificate ID: {certificate.certificateId}
          </p>
          <p className="mt-[6px] text-[14.5px] font-medium leading-[1.25] text-[#334155]">
            {isSamplePreview ? 'SAMPLE PREVIEW — NOT VERIFIABLE' : `Verify at: ${displayVerifyText}`}
          </p>
        </div>

        {/* Right Column: Program Coordinator Signature */}
        <div
          className="absolute flex flex-col items-center text-center"
          style={{ right: '120px', top: '600px', width: '260px' }}
        >
          <div className="flex h-[88px] w-[230px] items-end justify-center">
            {template.rightSignatureUrl && !failedAssets.rightSignature ? (
              <img
                src={template.rightSignatureUrl}
                alt={template.rightSignatoryTitle}
                onError={() => markAssetFailed('rightSignature')}
                className="max-h-full max-w-full object-contain object-bottom"
              />
            ) : (
              <div className="flex h-[54px] w-full items-center justify-center rounded-md border border-dashed border-[#CBD5E1] bg-white/80 text-[11px] font-semibold uppercase tracking-wide text-[#94A3B8]">
                Signature
              </div>
            )}
          </div>
          <div className="mt-[8px] h-[1.8px] w-[236px] bg-[#1E3A8A]" />
          <p className="mt-[12px] text-[18.5px] font-bold leading-[1.25] text-[#172033]">
            {template.rightSignatoryTitle}
          </p>
          <p className="mt-[4px] text-[15.5px] font-medium leading-[1.3] text-[#334155]">
            {template.rightSignatoryOffice}
          </p>
        </div>

        {/* ==================== BOTTOM METADATA BAR ==================== */}
        <div
          className="absolute flex items-center justify-between text-[15px] font-bold text-[#334155]"
          style={{ left: '110px', right: '110px', top: '838px' }}
        >
          <div className="flex items-center gap-2">
            <Calendar className="h-[18px] w-[18px] text-[#1E3A8A]" aria-hidden="true" />
            <span>जारी मिति (Issue Date): {issueDateText}</span>
          </div>
          <span>तह: {meta.nepaliLabel}</span>
        </div>

        {/* ==================== BASE CURVED RIBBON ==================== */}
        <div
          className="absolute left-1/2 flex -translate-x-1/2 items-center justify-center rounded-full border-[1.5px] border-[#D97706] bg-[#1E3A8A] text-[16px] font-bold italic text-white"
          style={{
            top: '890px',
            width: '580px',
            height: '38px',
            fontFamily: 'Georgia, "Noto Sans Devanagari", serif, system-ui',
          }}
        >
          — Smart Learning... Brighter Future... —
        </div>

        {/* Diagonal Sample Watermark Overlay when certificate is preview-only */}
        {isSamplePreview && (
          <div
            aria-hidden="true"
            data-testid="certificate-sample-watermark"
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
