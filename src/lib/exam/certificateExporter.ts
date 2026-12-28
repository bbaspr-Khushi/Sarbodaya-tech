import QRCode from 'qrcode';
import { LevelId } from '../../data/platformContent';
import { getCertificateLevelDisplayInfo } from './masterExamEngine';
import { buildCertificateVerificationUrl, WorkshopCertificateRecord } from './workshopFirestore';
import {
  CertificateTemplateConfig,
  getCertificateTemplateConfig,
} from './certificateConfig';
import {
  CertificateEligibilityResult,
  isSampleCertificateId,
} from './certificateEligibility';

export const CERTIFICATE_CANVAS_WIDTH = 1400;
export const CERTIFICATE_CANVAS_HEIGHT = 990;
const CERTIFICATE_RENDER_SCALE = 2;

export const CERTIFICATE_SANS_FONT =
  '"Noto Sans Devanagari", "Manrope", system-ui, -apple-system, sans-serif';
export const CERTIFICATE_SERIF_FONT =
  'Georgia, "Noto Sans Devanagari", serif, system-ui';

/**
 * Minimal non-PII data required to render the certificate preview or export.
 * Explicitly excludes phoneNumber, email, userId, and exam marks.
 */
export type CertificateDisplayData = Pick<
  WorkshopCertificateRecord,
  'certificateId' | 'learnerName' | 'certificateLevel' | 'issuedAt'
>;

export function buildCertificateNarrativeText(
  level: LevelId,
  template: CertificateTemplateConfig
): string {
  const organizer = `${template.organizerOffice}, ${template.organizerWard}`.trim();
  const partner = template.rightSignatoryOffice.trim();
  if (level === 'intermediate') {
    return `${organizer} द्वारा आयोजित AI मध्यम तह (Intermediate Level — AI उत्पादकत्व र व्यावसायिक सीप) संचयी कार्यक्रम ${partner} को प्राविधिक तथा शैक्षिक सहयोगमा सफलतापूर्वक सम्पन्न गर्नुभएको छ ।`;
  }
  if (level === 'advanced') {
    return `${organizer} द्वारा आयोजित AI उच्च तह (Advanced / Master Level — AI तर्क, शैक्षिक Automation तथा नवप्रवर्तन) विशेष कार्यक्रम ${partner} को प्राविधिक तथा शैक्षिक सहयोगमा सफलतापूर्वक सम्पन्न गर्नुभएको छ ।`;
  }
  return `${organizer} द्वारा आयोजित AI आधारभूत तह (Basic Level — AI साक्षरता तथा व्यावहारिक प्रयोग) कार्यक्रम ${partner} को प्राविधिक तथा शैक्षिक सहयोगमा सफलतापूर्वक सम्पन्न गर्नुभएको छ ।`;
}

export function buildCertificateDisplayVerificationText(certificateId: string): string {
  return `www.sarbodaya.com.np/#verify/${certificateId.trim()}`;
}

export function buildCertificatePdfFilename(certificateId: string): string {
  const safeId = certificateId.trim().replace(/[^a-zA-Z0-9_-]/g, '_');
  return `Ai-Sikau-Certificate-${safeId}.pdf`;
}

export function buildCertificatePngFilename(
  certificateLevel: LevelId,
  certificateId: string
): string {
  const safeId = certificateId.trim().replace(/[^a-zA-Z0-9_-]/g, '_');
  return `Ai_Sikau_Municipal_Certificate_${certificateLevel.toUpperCase()}_${safeId}.png`;
}

export function formatCertificateIssueDate(issuedAt?: { toDate?: () => Date }): string {
  try {
    const date = issuedAt && typeof issuedAt.toDate === 'function' ? issuedAt.toDate() : new Date();
    return date.toLocaleDateString('ne-NP', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  } catch {
    return new Date().toLocaleDateString('ne-NP');
  }
}

async function ensureCertificateFontsLoaded(): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document) || !document.fonts?.ready) {
    return;
  }
  try {
    await Promise.race([
      Promise.all([
        document.fonts.load('700 38px "Noto Sans Devanagari"'),
        document.fonts.load('500 18px "Noto Sans Devanagari"'),
        document.fonts.load('700 18px "Manrope"'),
        document.fonts.ready,
      ]),
      new Promise<void>((resolve) => setTimeout(resolve, 1800)),
    ]);
  } catch {
    // Proceed with available system fonts if font loading fails offline
  }
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let currentLine = '';

  for (const word of words) {
    const testLine = currentLine ? `${currentLine} ${word}` : word;
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && currentLine) {
      lines.push(currentLine);
      currentLine = word;
    } else {
      currentLine = testLine;
    }
  }
  if (currentLine) {
    lines.push(currentLine);
  }
  return lines;
}

function formatDateNepali(issuedAt?: { toDate?: () => Date }): string {
  return formatCertificateIssueDate(issuedAt);
}

function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => {
      console.warn('Failed to load image for certificate export:', src);
      resolve(null);
    };
    img.src = src;
  });
}

function drawImageContain(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number,
  alignX: 'left' | 'center' | 'right' = 'center',
  alignY: 'top' | 'center' | 'bottom' = 'center'
): void {
  const natW = img.naturalWidth || img.width || boxW;
  const natH = img.naturalHeight || img.height || boxH;
  if (natW <= 0 || natH <= 0) return;

  const scale = Math.min(boxW / natW, boxH / natH);
  const drawW = natW * scale;
  const drawH = natH * scale;

  let dx = boxX;
  if (alignX === 'center') dx = boxX + (boxW - drawW) / 2;
  else if (alignX === 'right') dx = boxX + (boxW - drawW);

  let dy = boxY;
  if (alignY === 'center') dy = boxY + (boxH - drawH) / 2;
  else if (alignY === 'bottom') dy = boxY + (boxH - drawH);

  ctx.drawImage(img, dx, dy, drawW, drawH);
}

function drawCalendarIcon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(x, y + size * 0.16, size, size * 0.84, 2.5);
  ctx.stroke();
  ctx.fillRect(x, y + size * 0.16, size, size * 0.28);
  ctx.fillRect(x + size * 0.22, y, 2.2, size * 0.26);
  ctx.fillRect(x + size * 0.78 - 2.2, y, 2.2, size * 0.26);
  ctx.restore();
}

/**
 * Builds the HTML5 Canvas representing the authentic A4 Landscape municipal workshop certificate.
 * Used as the single source of truth for high-DPI image and PDF exports.
 */
export async function renderCertificateCanvas(
  certificate: CertificateDisplayData,
  customVerificationUrl?: string,
  customConfig?: CertificateTemplateConfig,
  eligibility?: CertificateEligibilityResult
): Promise<HTMLCanvasElement | null> {
  if (!eligibility || eligibility.allowed !== true) {
    return null;
  }
  if (!certificate || isSampleCertificateId(certificate.certificateId)) {
    return null;
  }
  if (typeof document === 'undefined') return null;

  await ensureCertificateFontsLoaded();

  // A4 Landscape logical proportions: 1400 x 990 (rendered at 2x = 2800 x 1980 for crisp PDF/print)
  const width = CERTIFICATE_CANVAS_WIDTH;
  const height = CERTIFICATE_CANVAS_HEIGHT;
  const canvas = document.createElement('canvas');
  canvas.width = width * CERTIFICATE_RENDER_SCALE;
  canvas.height = height * CERTIFICATE_RENDER_SCALE;

  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.scale(CERTIFICATE_RENDER_SCALE, CERTIFICATE_RENDER_SCALE);

  const meta = getCertificateLevelDisplayInfo(certificate.certificateLevel);
  const verifyUrl =
    customVerificationUrl || buildCertificateVerificationUrl(certificate.certificateId);
  const template = customConfig || getCertificateTemplateConfig();

  // Load images in parallel
  const [
    qrImage,
    organizerLogoImg,
    partnerLogoImg,
    leftSigImg,
    rightSigImg,
    sealImg,
    mountainImg,
    circuitImg,
  ] = await Promise.all([
    (async () => {
      try {
        const qrDataUrl = await QRCode.toDataURL(verifyUrl, {
          width: 360,
          margin: 1,
          errorCorrectionLevel: 'H',
          color: {
            dark: '#0D1B3E',
            light: '#FFFFFF',
          },
        });
        return await loadImageSafe(qrDataUrl);
      } catch {
        return null;
      }
    })(),
    loadImageSafe(template.organizerLogoUrl),
    loadImageSafe(template.partnerLogoUrl),
    loadImageSafe(template.leftSignatureUrl),
    loadImageSafe(template.rightSignatureUrl),
    loadImageSafe(template.officialSealUrl),
    loadImageSafe(template.mountainBackdropUrl || '/assets/certificate/himalayan_mountains_clean.svg'),
    loadImageSafe(template.circuitWatermarkUrl || '/assets/certificate/circuit_trace_watermark.svg'),
  ]);

  // Background Parchment Gradient
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, '#FFFFFF');
  bgGrad.addColorStop(0.5, '#FDFEFE');
  bgGrad.addColorStop(1, '#F1F7FD');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Outer Navy Border
  ctx.strokeStyle = '#1E3A8A';
  ctx.lineWidth = 16;
  ctx.strokeRect(8, 8, width - 16, height - 16);

  // Inner Gold Accent Border
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(26, 26, width - 52, height - 52);

  // Corner Geometric Ribbons
  ctx.save();
  // Top-Left Fold (Royal Blue & Cyan)
  ctx.beginPath();
  ctx.moveTo(8, 8);
  ctx.lineTo(140, 8);
  ctx.lineTo(8, 140);
  ctx.closePath();
  ctx.fillStyle = '#1E3A8A';
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(8, 8);
  ctx.lineTo(108, 8);
  ctx.lineTo(8, 108);
  ctx.closePath();
  ctx.fillStyle = '#2563EB';
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(8, 8);
  ctx.lineTo(72, 8);
  ctx.lineTo(8, 72);
  ctx.closePath();
  ctx.fillStyle = '#38BDF8';
  ctx.fill();

  // Top-Right Fold (Gold & Amber)
  ctx.beginPath();
  ctx.moveTo(width - 8, 8);
  ctx.lineTo(width - 130, 8);
  ctx.lineTo(width - 8, 130);
  ctx.closePath();
  ctx.fillStyle = '#B45309';
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(width - 8, 8);
  ctx.lineTo(width - 92, 8);
  ctx.lineTo(width - 8, 92);
  ctx.closePath();
  ctx.fillStyle = '#F59E0B';
  ctx.fill();

  // Bottom-Right Fold (Deep Navy)
  ctx.beginPath();
  ctx.moveTo(width - 8, height - 8);
  ctx.lineTo(width - 135, height - 8);
  ctx.lineTo(width - 8, height - 135);
  ctx.closePath();
  ctx.fillStyle = '#1E3A8A';
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(width - 8, height - 8);
  ctx.lineTo(width - 95, height - 8);
  ctx.lineTo(width - 8, height - 95);
  ctx.closePath();
  ctx.fillStyle = '#2563EB';
  ctx.fill();

  // Bottom-Left Fold (Gold accent)
  ctx.beginPath();
  ctx.moveTo(8, height - 8);
  ctx.lineTo(110, height - 8);
  ctx.lineTo(8, height - 110);
  ctx.closePath();
  ctx.fillStyle = '#D97706';
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(8, height - 8);
  ctx.lineTo(72, height - 8);
  ctx.lineTo(8, height - 72);
  ctx.closePath();
  ctx.fillStyle = '#FBBF24';
  ctx.fill();
  ctx.restore();

  // Circuit Board Watermarks (Left & Right Margins)
  if (circuitImg) {
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.drawImage(circuitImg, 32, 185, 118, 490);
    ctx.translate(width - 32, 185);
    ctx.scale(-1, 1);
    ctx.drawImage(circuitImg, 0, 0, 118, 490);
    ctx.restore();
  }

  // Himalayan Mountain Panorama (Only Mountains, clean vector backdrop)
  if (mountainImg) {
    ctx.save();
    ctx.globalAlpha = 0.34;
    ctx.drawImage(mountainImg, 28, 470, width - 56, 360);
    ctx.restore();
  }

  // ==================== HEADER ZONE (REFERENCE MATCH: 3 ZONES + TWO GOLD DIVIDERS) ====================
  // Left: Government of Nepal Emblem (natural ratio 220x190 preserved)
  if (organizerLogoImg) {
    drawImageContain(ctx, organizerLogoImg, 130, 48, 132, 108, 'center', 'center');
  }

  // Vertical Gold Divider 1
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(292, 54);
  ctx.lineTo(292, 150);
  ctx.stroke();

  // Center: Municipal Organizer Text
  ctx.textAlign = 'center';
  const headerCenterX = 562;
  ctx.fillStyle = '#1E3A8A';
  ctx.font = `900 34px ${CERTIFICATE_SANS_FONT}`;
  ctx.fillText(template.organizerOffice, headerCenterX, 94);

  ctx.fillStyle = '#172033';
  ctx.font = `bold 21px ${CERTIFICATE_SANS_FONT}`;
  ctx.fillText(template.organizerWard, headerCenterX, 130);

  // Vertical Gold Divider 2
  ctx.beginPath();
  ctx.moveTo(832, 54);
  ctx.lineTo(832, 150);
  ctx.stroke();

  // Right: Sarbodaya Tech – Ai Sikau Official Logo (full image already contains text, drawn at natural 2.8:1 ratio)
  if (partnerLogoImg) {
    drawImageContain(ctx, partnerLogoImg, 864, 48, 390, 108, 'center', 'center');
  }

  // Dark Blue Partner Ribbon Banner with Notched Tails
  ctx.textAlign = 'center';
  const ribbonW = 700;
  const ribbonH = 40;
  const ribbonX = (width - ribbonW) / 2;
  const ribbonY = 178;

  ctx.save();
  // Left Notch Tail
  ctx.beginPath();
  ctx.moveTo(ribbonX - 20, ribbonY);
  ctx.lineTo(ribbonX, ribbonY);
  ctx.lineTo(ribbonX, ribbonY + ribbonH);
  ctx.lineTo(ribbonX - 20, ribbonY + ribbonH);
  ctx.lineTo(ribbonX - 8, ribbonY + ribbonH / 2);
  ctx.closePath();
  ctx.fillStyle = '#172554';
  ctx.fill();

  // Right Notch Tail
  ctx.beginPath();
  ctx.moveTo(ribbonX + ribbonW + 20, ribbonY);
  ctx.lineTo(ribbonX + ribbonW, ribbonY);
  ctx.lineTo(ribbonX + ribbonW, ribbonY + ribbonH);
  ctx.lineTo(ribbonX + ribbonW + 20, ribbonY + ribbonH);
  ctx.lineTo(ribbonX + ribbonW + 8, ribbonY + ribbonH / 2);
  ctx.closePath();
  ctx.fillStyle = '#172554';
  ctx.fill();

  // Ribbon Body
  ctx.fillStyle = '#1E3A8A';
  ctx.fillRect(ribbonX, ribbonY, ribbonW, ribbonH);

  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(ribbonX, ribbonY, ribbonW, ribbonH);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `bold 16.5px ${CERTIFICATE_SANS_FONT}`;
  ctx.fillText(template.technicalPartnerText, width / 2, ribbonY + 26);
  ctx.restore();

  // ==================== CERTIFICATE TITLE ZONE ====================
  ctx.fillStyle = '#1E3A8A';
  ctx.font = `900 38px ${CERTIFICATE_SANS_FONT}`;
  ctx.fillText(meta.certificateHeadingNepali, width / 2, 276);

  // English Subheading + Gold Flanking Rules
  ctx.fillStyle = '#334155';
  ctx.font = `italic 18px ${CERTIFICATE_SERIF_FONT}`;
  const subText = meta.certificateSubheadingEnglish;
  const subW = ctx.measureText(subText).width;
  ctx.fillText(subText, width / 2, 314);

  const subFlankStart = Math.min(subW / 2 + 22, 380);
  const subFlankEnd = Math.min(subFlankStart + 145, width / 2 - 120);
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(width / 2 - subFlankEnd, 308);
  ctx.lineTo(width / 2 - subFlankStart, 308);
  ctx.moveTo(width / 2 + subFlankStart, 308);
  ctx.lineTo(width / 2 + subFlankEnd, 308);
  ctx.stroke();

  // ==================== LEARNER CERTIFICATION ====================
  ctx.fillStyle = '#475569';
  ctx.font = `600 17px ${CERTIFICATE_SANS_FONT}`;
  ctx.fillText('यो प्रमाणित गरिन्छ कि', width / 2, 368);

  // Learner Full Name (auto-shrink safely for very long names)
  let nameFontSize = 50;
  ctx.font = `900 ${nameFontSize}px ${CERTIFICATE_SANS_FONT}`;
  while (ctx.measureText(certificate.learnerName).width > 1060 && nameFontSize > 30) {
    nameFontSize -= 2;
    ctx.font = `900 ${nameFontSize}px ${CERTIFICATE_SANS_FONT}`;
  }
  ctx.fillStyle = '#1D4ED8';
  const nameY = 428;
  ctx.fillText(certificate.learnerName, width / 2, nameY);

  // Centered Gold Star Ornament flanked by gold hairline rules
  const nameMeasure = ctx.measureText(certificate.learnerName).width;
  const ruleSpan = Math.max(nameMeasure / 2 + 45, 250);
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(width / 2 - ruleSpan, nameY + 24);
  ctx.lineTo(width / 2 - 20, nameY + 24);
  ctx.moveTo(width / 2 + 20, nameY + 24);
  ctx.lineTo(width / 2 + ruleSpan, nameY + 24);
  ctx.stroke();

  ctx.fillStyle = '#D97706';
  ctx.font = `18px ${CERTIFICATE_SANS_FONT}`;
  ctx.fillText('★', width / 2, nameY + 30);

  // Completion Narrative Paragraph (dynamic per level, 18.5px, generous line height)
  ctx.fillStyle = '#1E293B';
  ctx.font = `500 18.5px ${CERTIFICATE_SANS_FONT}`;
  const narrative = buildCertificateNarrativeText(certificate.certificateLevel, template);
  const descLines = wrapText(ctx, narrative, 1080);
  let descY = 496;
  for (const line of descLines) {
    ctx.fillText(line, width / 2, descY);
    descY += 34;
  }

  // Subtle horizontal divider above footer
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(110, 578);
  ctx.lineTo(width - 110, 578);
  ctx.stroke();

  // ==================== 3-COLUMN FOOTER ZONE ====================
  // Left Column: Ward Chairperson
  const leftCenterX = 250;
  if (leftSigImg) {
    drawImageContain(ctx, leftSigImg, leftCenterX - 115, 600, 230, 88, 'center', 'bottom');
  }
  ctx.strokeStyle = '#1E3A8A';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(leftCenterX - 118, 696);
  ctx.lineTo(leftCenterX + 118, 696);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#172033';
  ctx.font = `bold 18.5px ${CERTIFICATE_SANS_FONT}`;
  ctx.fillText(template.leftSignatoryTitle, leftCenterX, 726);

  ctx.fillStyle = '#334155';
  ctx.font = `500 15.5px ${CERTIFICATE_SANS_FONT}`;
  ctx.fillText(template.leftSignatoryOffice, leftCenterX, 752);

  // Center Column: Enlarged Municipal Seal (148px) & QR Code (110px) side-by-side
  const sealSize = 148;
  const qrSize = 110;
  const centerGap = 30;
  const totalCenterW = sealSize + centerGap + qrSize;
  const sealLeft = width / 2 - totalCenterW / 2;
  const qrLeft = sealLeft + sealSize + centerGap;

  if (sealImg) {
    drawImageContain(ctx, sealImg, sealLeft, 594, sealSize, sealSize, 'center', 'center');
  }

  if (qrImage) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(qrLeft - 5, 613 - 5, qrSize + 10, qrSize + 10);
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(qrLeft - 5, 613 - 5, qrSize + 10, qrSize + 10);
    ctx.drawImage(qrImage, qrLeft, 613, qrSize, qrSize);
  }

  // Certificate ID & URL (Large readable typography)
  ctx.fillStyle = '#1E3A8A';
  ctx.font = 'bold 16.5px monospace';
  ctx.fillText(`Certificate ID: ${certificate.certificateId}`, width / 2, 772);

  ctx.fillStyle = '#334155';
  ctx.font = `500 14.5px ${CERTIFICATE_SANS_FONT}`;
  ctx.fillText(
    `Verify at: ${buildCertificateDisplayVerificationText(certificate.certificateId)}`,
    width / 2,
    798
  );

  // Right Column: Program Coordinator
  const rightCenterX = width - 250;
  if (rightSigImg) {
    drawImageContain(ctx, rightSigImg, rightCenterX - 115, 600, 230, 88, 'center', 'bottom');
  }
  ctx.strokeStyle = '#1E3A8A';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(rightCenterX - 118, 696);
  ctx.lineTo(rightCenterX + 118, 696);
  ctx.stroke();

  ctx.fillStyle = '#172033';
  ctx.font = `bold 18.5px ${CERTIFICATE_SANS_FONT}`;
  ctx.fillText(template.rightSignatoryTitle, rightCenterX, 726);

  ctx.fillStyle = '#334155';
  ctx.font = `500 15.5px ${CERTIFICATE_SANS_FONT}`;
  ctx.fillText(template.rightSignatoryOffice, rightCenterX, 752);

  // ==================== BASE RIBBON & METADATA BAR ====================
  // Left: Vector Calendar Icon + Issue Date
  drawCalendarIcon(ctx, 110, 840, 17, '#1E3A8A');
  ctx.textAlign = 'left';
  ctx.fillStyle = '#334155';
  ctx.font = `bold 15px ${CERTIFICATE_SANS_FONT}`;
  ctx.fillText(`जारी मिति (Issue Date): ${formatDateNepali(certificate.issuedAt)}`, 136, 855);

  // Right: Assessment Level
  ctx.textAlign = 'right';
  ctx.fillText(`तह: ${meta.nepaliLabel}`, width - 110, 855);

  // Base Ribbon: "— Smart Learning... Brighter Future... —"
  ctx.save();
  const baseRibbonW = 580;
  const baseRibbonH = 38;
  const baseRibbonX = (width - baseRibbonW) / 2;
  const baseRibbonY = 890;

  ctx.beginPath();
  ctx.roundRect(baseRibbonX, baseRibbonY, baseRibbonW, baseRibbonH, 19);
  ctx.fillStyle = '#1E3A8A';
  ctx.fill();

  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `italic bold 16px ${CERTIFICATE_SERIF_FONT}`;
  ctx.fillText('— Smart Learning... Brighter Future... —', width / 2, baseRibbonY + 25);
  ctx.restore();

  return canvas;
}

/**
 * Triggers a client-side high-resolution PNG file download.
 */
export async function exportCertificateAsPng(
  certificate: CertificateDisplayData,
  customVerificationUrl?: string,
  customConfig?: CertificateTemplateConfig,
  eligibility?: CertificateEligibilityResult
): Promise<boolean> {
  if (!eligibility || eligibility.allowed !== true) {
    return false;
  }
  if (!certificate || isSampleCertificateId(certificate.certificateId)) {
    return false;
  }
  if (typeof document === 'undefined') return false;

  try {
    const canvas = await renderCertificateCanvas(
      certificate,
      customVerificationUrl,
      customConfig,
      eligibility
    );
    if (!canvas) return false;

    const dataUrl = canvas.toDataURL('image/png');
    const filename = buildCertificatePngFilename(
      certificate.certificateLevel,
      certificate.certificateId
    );

    const downloadLink = document.createElement('a');
    downloadLink.href = dataUrl;
    downloadLink.download = filename;
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);
    return true;
  } catch (error) {
    console.error('Certificate PNG export error:', error);
    return false;
  }
}

/**
 * Triggers a client-side high-resolution A4 Landscape PDF download using jsPDF.
 * Uses the exact same 2x rendered certificate canvas as PNG export and preview so
 * Nepali Unicode text, conjuncts, QR code, logos, seals, and signatures stay identical.
 */
export async function exportCertificateAsPdf(
  certificate: CertificateDisplayData,
  customVerificationUrl?: string,
  customConfig?: CertificateTemplateConfig,
  eligibility?: CertificateEligibilityResult
): Promise<boolean> {
  if (!eligibility || eligibility.allowed !== true) {
    return false;
  }
  if (!certificate || isSampleCertificateId(certificate.certificateId)) {
    return false;
  }
  if (typeof document === 'undefined') return false;

  try {
    const canvas = await renderCertificateCanvas(
      certificate,
      customVerificationUrl,
      customConfig,
      eligibility
    );
    if (!canvas) return false;

    const dataUrl = canvas.toDataURL('image/png');
    const filename = buildCertificatePdfFilename(certificate.certificateId);

    // Dynamically import jsPDF so the main app shell stays small and PWA-cacheable
    const { default: jsPDF } = await import('jspdf');

    // Standard A4 Landscape: 297mm x 210mm (matches 1400:990 canvas aspect ratio)
    const pdf = new jsPDF({
      orientation: 'landscape',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    pdf.addImage(dataUrl, 'PNG', 0, 0, 297, 210, undefined, 'FAST');
    pdf.save(filename);
    return true;
  } catch (error) {
    console.error('Certificate PDF export error:', error);
    return false;
  }
}

/**
 * Executes a safe, iframe-resilient print trigger.
 * Fail-closed: refuses to call window.print() unless explicitly eligible.
 * If window.print() is blocked by sandbox, informs the caller to invoke download fallback.
 */
export function safePrintCertificate(
  eligibility?: CertificateEligibilityResult
): { success: boolean; fallbackNeeded: boolean; blocked?: boolean; reason?: string } {
  if (!eligibility || eligibility.allowed !== true) {
    return {
      success: false,
      fallbackNeeded: false,
      blocked: true,
      reason:
        eligibility?.reasonNe ||
        'अफलाइन कार्यशाला सुरु नभईसकेको कारणले प्रमाणपत्र प्रिन्ट गर्न सकिँदैन।',
    };
  }

  if (typeof window === 'undefined') {
    return { success: false, fallbackNeeded: false };
  }

  const isIframe = window.self !== window.top;

  try {
    window.print();
    return { success: true, fallbackNeeded: isIframe };
  } catch (err) {
    console.warn('window.print() prevented by browser security or iframe sandbox:', err);
    return { success: false, fallbackNeeded: true };
  }
}
