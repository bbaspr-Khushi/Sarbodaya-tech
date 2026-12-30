import { useEffect, useRef, useState } from 'react';
import { Calendar } from 'lucide-react';
import { InstitutionalCertificateSnapshot } from '../../lib/exam/institutionalTypes';
import { formatNepalDate } from '../../lib/exam/nepalDateFormat';
import { CertificateQrCode } from '../CertificateQrCode';

interface InstitutionalCertificateCardProps {
  id?: string;
  certificate: InstitutionalCertificateSnapshot;
  verificationUrl?: string;
  className?: string;
  isSamplePreview?: boolean;
}

const CERTIFICATE_CANVAS_WIDTH = 1400;
const CERTIFICATE_CANVAS_HEIGHT = 990;

export function InstitutionalCertificateCard({
  id,
  certificate,
  verificationUrl,
  className = '',
  isSamplePreview = false,
}: InstitutionalCertificateCardProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [failedAssets, setFailedAssets] = useState<Record<string, true>>({});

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

  const markAssetFailed = (key: string) => {
    setFailedAssets((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  };

  const appOrigin = typeof window !== 'undefined' ? window.location.origin : 'https://sarbodaya.vercel.app';
  const appHost = typeof window !== 'undefined' ? window.location.host : 'sarbodaya.vercel.app';
  const qrValue = verificationUrl || `${appOrigin}/#verify/${certificate.certificateId}`;
  const scaledHeight = Math.round(CERTIFICATE_CANVAS_HEIGHT * scale);

  const nameLength = certificate.learnerName.trim().length;
  const learnerNameSizeClass =
    nameLength > 40 ? 'text-[32px]' : nameLength > 28 ? 'text-[40px]' : 'text-[50px]';

  const issueDateFormatted = formatNepalDate(
    certificate.issuedAt ?? new Date(),
    'en-US'
  );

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
      data-certificate-id={certificate.certificateId}
      data-certificate-mode={isSamplePreview ? 'sample' : 'official'}
    >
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
        {/* Outer Navy Frame */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 border-[16px] border-[#1E3A8A]"
        />
        {/* Inner Gold Accent Frame */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[26px] border-[2.5px] border-[#D97706]"
        />

        {/* 4 Corner Geometric Ribbon Folds */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1400 990"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          <polygon points="8,8 140,8 8,140" fill="#1E3A8A" />
          <polygon points="8,8 108,8 8,108" fill="#2563EB" />
          <polygon points="8,8 72,8 8,72" fill="#38BDF8" />
          <polygon points="1392,8 1270,8 1392,130" fill="#B45309" />
          <polygon points="1392,8 1308,8 1392,92" fill="#F59E0B" />
          <polygon points="1392,982 1265,982 1392,855" fill="#1E3A8A" />
          <polygon points="1392,982 1305,982 1392,895" fill="#2563EB" />
          <polygon points="8,982 110,982 8,880" fill="#D97706" />
          <polygon points="8,982 72,982 8,918" fill="#FBBF24" />
        </svg>

        {/* Circuit Board Watermarks */}
        <img
          src="/assets/certificate/circuit_trace_watermark.svg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute opacity-[0.22]"
          style={{ left: '32px', top: '185px', width: '118px', height: '490px', objectFit: 'fill' }}
        />
        <img
          src="/assets/certificate/circuit_trace_watermark.svg"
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

        {/* Himalayan Backdrop */}
        <img
          src="/assets/certificate/himalayan_mountains_clean.svg"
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

        {/* HEADER ZONE */}
        <div
          className="absolute flex items-center justify-center"
          style={{ left: '130px', top: '48px', width: '132px', height: '108px' }}
        >
          {certificate.logoUrl && !failedAssets.institutionLogo ? (
            <img
              src={certificate.logoUrl}
              alt="Institution Logo"
              onError={() => markAssetFailed('institutionLogo')}
              className="max-h-full max-w-full object-contain"
            />
          ) : (
            <div className="flex h-[72px] w-[112px] items-center justify-center rounded-md border border-dashed border-[#CBD5E1] bg-white/80 text-[10px] font-semibold uppercase tracking-wide text-[#94A3B8]">
              {certificate.institutionType}
            </div>
          )}
        </div>

        <div
          aria-hidden="true"
          className="absolute bg-[#D97706]"
          style={{ left: '291px', top: '54px', width: '2px', height: '96px' }}
        />

        <div
          className="absolute flex flex-col items-center justify-center text-center"
          style={{ left: '296px', top: '50px', width: '532px', height: '104px' }}
        >
          <h3 className="text-[32px] font-black leading-[1.2] text-[#1E3A8A]">
            {certificate.institutionName}
          </h3>
          <p className="mt-1 text-[18px] font-bold leading-[1.25] text-[#172033]">
            {certificate.institutionType} Partnership Program
          </p>
        </div>

        <div
          aria-hidden="true"
          className="absolute bg-[#D97706]"
          style={{ left: '831px', top: '54px', width: '2px', height: '96px' }}
        />

        <div
          className="absolute flex items-center justify-center"
          style={{ left: '864px', top: '48px', width: '390px', height: '108px' }}
        >
          <img
            src="/assets/certificate/sarbodaya_logo.png"
            alt="Sarbodaya Tech – Ai Sikau Logo"
            className="max-h-full max-w-full object-contain"
          />
        </div>

        {/* Partner Ribbon Banner */}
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
            सार्बोदय टेक – एआई सिकाइ सहकार्य कार्यक्रम प्रमाणपत्र
          </span>
        </div>

        {/* CERTIFICATE TITLE ZONE */}
        <div
          className="absolute left-0 right-0 flex flex-col items-center text-center"
          style={{ top: '240px' }}
        >
          <h4 className="text-[38px] font-black leading-[1.2] text-[#1E3A8A]">
            सहभागिताको प्रमाणपत्र
          </h4>
          <div className="mt-2.5 flex items-center justify-center gap-5">
            <div className="h-[1.5px] w-[145px] bg-[#D97706]" />
            <p
              className="text-[18px] italic text-[#334155]"
              style={{ fontFamily: 'Georgia, "Noto Sans Devanagari", serif, system-ui' }}
            >
              Certificate of Institutional Program Participation
            </p>
            <div className="h-[1.5px] w-[145px] bg-[#D97706]" />
          </div>
        </div>

        {/* LEARNER CERTIFICATION ZONE */}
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

          <div className="mt-1.5 flex items-center justify-center gap-3">
            <div className="h-[1.5px] w-[260px] bg-[#D97706]" />
            <span className="text-[18px] leading-none text-[#D97706]">★</span>
            <div className="h-[1.5px] w-[260px] bg-[#D97706]" />
          </div>

          <p className="mt-5 max-w-[1080px] px-4 text-[18.5px] font-medium leading-[34px] text-[#1E293B]">
            ले {certificate.institutionName} को सहकार्यमा सञ्चालित <strong className="text-[#1E3A8A]">{certificate.programTitle}</strong> कार्यक्रममा सक्रियतापूर्वक सहभागी भई सफलतापूर्वक सम्पन्न गर्नुभएकोले यो प्रमाणपत्र प्रदान गरिएको छ।
          </p>
        </div>

        <div
          aria-hidden="true"
          className="absolute bg-[#CBD5E1]"
          style={{ left: '110px', top: '578px', width: '1180px', height: '1.2px' }}
        />

        {/* FOOTER ZONE */}
        <div
          className="absolute flex flex-col items-center text-center"
          style={{ left: '120px', top: '600px', width: '260px' }}
        >
          <div className="flex h-[88px] w-[230px] items-end justify-center">
            {certificate.signatureUrl && !failedAssets.institutionSignature ? (
              <img
                src={certificate.signatureUrl}
                alt={certificate.signatoryName}
                onError={() => markAssetFailed('institutionSignature')}
                className="max-h-full max-w-full object-contain object-bottom"
              />
            ) : (
              <div className="flex h-[54px] w-full items-center justify-center rounded-md border border-dashed border-[#CBD5E1] bg-white/80 text-[11px] font-semibold uppercase tracking-wide text-[#94A3B8]">
                Authorized Signature
              </div>
            )}
          </div>
          <div className="mt-[8px] h-[1.8px] w-[236px] bg-[#1E3A8A]" />
          <p className="mt-[12px] text-[18.5px] font-bold leading-[1.25] text-[#172033]">
            {certificate.signatoryName}
          </p>
          <p className="mt-[4px] text-[15.5px] font-medium leading-[1.3] text-[#334155]">
            {certificate.signatoryDesignation}
          </p>
        </div>

        {/* Center Column: Seal & QR */}
        <div
          className="absolute left-1/2 flex -translate-x-1/2 flex-col items-center text-center"
          style={{ top: '594px', width: '480px' }}
        >
          <div className="flex items-center justify-center gap-[30px]">
            <div className="flex h-[148px] w-[148px] shrink-0 items-center justify-center">
              {certificate.officialSealUrl && !failedAssets.officialSeal ? (
                <img
                  src={certificate.officialSealUrl}
                  alt="Official Seal"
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
                <div className="flex h-full w-full flex-col items-center justify-center bg-[#F8FAFC] px-2 text-center text-[11px] font-bold leading-tight text-[#64748B]">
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
            {isSamplePreview ? 'SAMPLE PREVIEW — NOT VERIFIABLE' : `Verify at: ${appHost}/#verify/${certificate.certificateId}`}
          </p>
        </div>

        {/* Right Column: Sarbodaya Tech Coordinator */}
        <div
          className="absolute flex flex-col items-center text-center"
          style={{ right: '120px', top: '600px', width: '260px' }}
        >
          <div className="flex h-[88px] w-[230px] items-end justify-center">
            {certificate.secondSignatureUrl && !failedAssets.secondSignature ? (
              <img
                src={certificate.secondSignatureUrl}
                alt={certificate.secondSignatoryName || 'Program Coordinator'}
                onError={() => markAssetFailed('secondSignature')}
                className="max-h-full max-w-full object-contain object-bottom"
              />
            ) : (
              <img
                src="/assets/certificate/coordinator_sig.png"
                alt="Coordinator Signature"
                className="max-h-full max-w-full object-contain object-bottom"
                onError={() => markAssetFailed('secondSignature')}
              />
            )}
          </div>
          <div className="mt-[8px] h-[1.8px] w-[236px] bg-[#1E3A8A]" />
          <p className="mt-[12px] text-[18.5px] font-bold leading-[1.25] text-[#172033]">
            {certificate.secondSignatoryName || 'कार्यक्रम संयोजक'}
          </p>
          <p className="mt-[4px] text-[15.5px] font-medium leading-[1.3] text-[#334155]">
            {certificate.secondSignatoryDesignation || 'Sarbodaya Tech – Ai Sikau'}
          </p>
        </div>

        {/* BOTTOM METADATA BAR */}
        <div
          className="absolute flex items-center justify-between text-[15px] font-bold text-[#334155]"
          style={{ left: '110px', right: '110px', top: '838px' }}
        >
          <div className="flex items-center gap-2">
            <Calendar className="h-[18px] w-[18px] text-[#1E3A8A]" aria-hidden="true" />
            <span>जारी मिति (Issue Date): {issueDateFormatted}</span>
          </div>
          <span>संस्था: {certificate.institutionName}</span>
        </div>

        {/* BASE CURVED RIBBON */}
        <div
          className="absolute left-1/2 flex -translate-x-1/2 items-center justify-center rounded-full border-[1.5px] border-[#D97706] bg-[#1E3A8A] text-[16px] font-bold italic text-white"
          style={{
            top: '890px',
            width: '580px',
            height: '38px',
            fontFamily: 'Georgia, "Noto Sans Devanagari", serif, system-ui',
          }}
        >
          — Institutional Partnership & Capacity Building —
        </div>

        {isSamplePreview && (
          <div
            aria-hidden="true"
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
