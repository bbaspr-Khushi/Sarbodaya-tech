import QRCode from 'qrcode';
import { LevelId } from '../../data/platformContent';
import { getCertificateLevelDisplayInfo } from './masterExamEngine';
import {
  buildCertificateVerificationUrl,
  WorkshopCertificateRecord,
} from './workshopFirestore';
import { isSampleCertificateId } from './certificateEligibility';
import {
  normalizeCertificateType,
  RegularCertificateEligibilityResult,
} from './regularCertificateEligibility';
import {
  RegularLmsSignatureSettings,
  resolveDisplayableRegularSignature,
} from './regularSignatureConfig';

export const REGULAR_CERT_WIDTH = 1400;
export const REGULAR_CERT_HEIGHT = 990;
const REGULAR_CERT_SCALE = 2;

export const REGULAR_CERT_LOGO_ASSET = '/assets/certificate/sarbodaya_logo.png';
export const REGULAR_CERT_MOUNTAIN_ASSET = '/assets/certificate/himalayan_mountains_clean.svg';
export const REGULAR_CERT_CIRCUIT_ASSET = '/assets/certificate/circuit_trace_watermark.svg';
export const REGULAR_CERT_SIGNATURE_ASSET = '/assets/certificate/coordinator_sig.png';

const SANS_FONT = '"Manrope", "Noto Sans Devanagari", system-ui, -apple-system, sans-serif';
const SERIF_FONT = 'Georgia, "Times New Roman", "Noto Sans Devanagari", serif';

/**
 * Minimal non-PII data required to render or export an Ai Sikau Regular LMS Certificate.
 * Explicitly excludes phoneNumber, email, userId, and examination marks.
 */
export type RegularCertificateDisplayData = Pick<
  WorkshopCertificateRecord,
  'certificateId' | 'learnerName' | 'certificateLevel' | 'issuedAt' | 'certificateType'
>;

export function getRegularCourseProgramName(level: LevelId): string {
  if (level === 'intermediate') {
    return 'Intermediate Level — AI Productivity & Professional Skills';
  }
  if (level === 'advanced') {
    return 'Advanced Level — AI Reasoning, Automation & Innovation';
  }
  return 'Basic Level — AI Literacy & Practical Application';
}

export function buildRegularCertificateBodyText(level: LevelId): string {
  const courseName = getRegularCourseProgramName(level);
  return `has successfully completed the ${courseName} learning program of Ai Sikau.`;
}

export function buildRegularCertificateVerifyDisplayText(certificateId: string): string {
  return `www.sarbodaya.com.np/#verify/${certificateId.trim()}`;
}

export function buildRegularCertificatePngFilename(
  level: LevelId,
  certificateId: string
): string {
  const safeId = certificateId.trim().replace(/[^a-zA-Z0-9_-]/g, '_');
  return `Ai_Sikau_LMS_Certificate_${level.toUpperCase()}_${safeId}.png`;
}

export function buildRegularCertificatePdfFilename(certificateId: string): string {
  const safeId = certificateId.trim().replace(/[^a-zA-Z0-9_-]/g, '_');
  return `Ai-Sikau-LMS-Certificate-${safeId}.pdf`;
}

export function formatRegularCertificateIssueDate(issuedAt?: { toDate?: () => Date }): string {
  try {
    const date =
      issuedAt && typeof issuedAt.toDate === 'function' ? issuedAt.toDate() : new Date();
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  } catch {
    return new Date().toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  }
}

function isValidRegularExportTarget(
  certificate: RegularCertificateDisplayData | null | undefined,
  eligibility?: RegularCertificateEligibilityResult
): boolean {
  if (!eligibility || eligibility.allowed !== true) return false;
  if (!certificate || !certificate.certificateId || !certificate.certificateId.trim()) return false;
  if (isSampleCertificateId(certificate.certificateId)) return false;
  if (normalizeCertificateType(certificate.certificateType) !== 'AISIKAU_LMS') return false;
  return true;
}

/**
 * Generates a dynamic high-contrast QR code data URL with high error correction ('H')
 * for reliable scanning on printed A4 paper and exported PDF/PNG files.
 */
export async function generateCertificateVerificationQrDataUrl(
  certificateId: string,
  customVerificationUrl?: string,
  width: number = 380
): Promise<string> {
  if (!certificateId || isSampleCertificateId(certificateId)) {
    throw new Error('Cannot generate a verification QR code for a sample or empty certificate ID.');
  }
  const verifyUrl =
    customVerificationUrl || buildCertificateVerificationUrl(certificateId);
  return QRCode.toDataURL(verifyUrl, {
    width,
    margin: 2,
    errorCorrectionLevel: 'H',
    color: {
      dark: '#0D1B3E',
      light: '#FFFFFF',
    },
  });
}

async function ensureFontsReady(): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document) || !document.fonts?.ready) {
    return;
  }
  try {
    await Promise.race([
      Promise.all([
        document.fonts.load('700 48px "Manrope"'),
        document.fonts.load('600 20px "Manrope"'),
        document.fonts.load('700 24px "Noto Sans Devanagari"'),
        document.fonts.ready,
      ]),
      new Promise<void>((resolve) => setTimeout(resolve, 1800)),
    ]);
  } catch {
    // Continue with fallback fonts if font loading fails offline
  }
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
    img.onerror = () => resolve(null);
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
  alignY: 'center' | 'bottom' = 'center'
): void {
  const natW = img.naturalWidth || img.width || boxW;
  const natH = img.naturalHeight || img.height || boxH;
  if (natW <= 0 || natH <= 0) return;

  const scale = Math.min(boxW / natW, boxH / natH);
  const drawW = natW * scale;
  const drawH = natH * scale;
  const dx = boxX + (boxW - drawW) / 2;
  const dy = alignY === 'bottom' ? boxY + (boxH - drawH) : boxY + (boxH - drawH) / 2;
  ctx.drawImage(img, dx, dy, drawW, drawH);
}

function wrapCenteredText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * Draws the Sarbodaya Tech – Ai Sikau gold geometric rosette seal (no municipal emblem).
 */
function drawSarbodayaGoldSeal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number
): void {
  ctx.save();
  // Outer scalloped ring
  const spikes = 28;
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? radius : radius * 0.91;
    const angle = (i * Math.PI) / spikes - Math.PI / 2;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  const sealGrad = ctx.createRadialGradient(cx - 12, cy - 12, radius * 0.1, cx, cy, radius);
  sealGrad.addColorStop(0, '#FDE68A');
  sealGrad.addColorStop(0.55, '#D97706');
  sealGrad.addColorStop(1, '#92400E');
  ctx.fillStyle = sealGrad;
  ctx.fill();

  // Inner navy disc
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.76, 0, Math.PI * 2);
  ctx.fillStyle = '#0D1B3E';
  ctx.fill();
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Inner subtle ring
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.64, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Seal text
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FDE68A';
  ctx.font = `700 10px ${SANS_FONT}`;
  ctx.fillText('SARBODAYA TECH', cx, cy - 22);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 17px ${SANS_FONT}`;
  ctx.fillText('Ai Sikau', cx, cy + 4);

  ctx.fillStyle = '#F59E0B';
  ctx.font = `700 9.5px ${SANS_FONT}`;
  ctx.fillText('VERIFIED LMS', cx, cy + 24);
  ctx.restore();
}

/**
 * Renders the A4 Landscape (1400 x 990 @ 2x) Ai Sikau Regular LMS Certificate canvas.
 * Fail-closed: returns null if eligibility is missing or denied, or if certificate is not 'AISIKAU_LMS' (or legacy 'lms_regular').
 */
export async function renderRegularCertificateCanvas(
  certificate: RegularCertificateDisplayData,
  customVerificationUrl?: string,
  eligibility?: RegularCertificateEligibilityResult,
  signatureConfig?: Partial<RegularLmsSignatureSettings> | null,
  approvedSignatureOrigins?: readonly string[]
): Promise<HTMLCanvasElement | null> {
  if (!isValidRegularExportTarget(certificate, eligibility)) {
    return null;
  }
  if (typeof document === 'undefined') return null;

  await ensureFontsReady();

  const width = REGULAR_CERT_WIDTH;
  const height = REGULAR_CERT_HEIGHT;
  const canvas = document.createElement('canvas');
  canvas.width = width * REGULAR_CERT_SCALE;
  canvas.height = height * REGULAR_CERT_SCALE;

  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.scale(REGULAR_CERT_SCALE, REGULAR_CERT_SCALE);

  const meta = getCertificateLevelDisplayInfo(certificate.certificateLevel);
  const verifyUrl =
    customVerificationUrl || buildCertificateVerificationUrl(certificate.certificateId);
  const resolvedSig = resolveDisplayableRegularSignature(signatureConfig, approvedSignatureOrigins);

  const [qrImage, logoImg, mountainImg, circuitImg, sigImg] = await Promise.all([
    generateCertificateVerificationQrDataUrl(certificate.certificateId, verifyUrl, 380)
      .then((dataUrl) => loadImageSafe(dataUrl))
      .catch(() => null),
    loadImageSafe(REGULAR_CERT_LOGO_ASSET),
    loadImageSafe(REGULAR_CERT_MOUNTAIN_ASSET),
    loadImageSafe(REGULAR_CERT_CIRCUIT_ASSET),
    resolvedSig.imageUrl ? loadImageSafe(resolvedSig.imageUrl) : Promise.resolve(null),
  ]);

  // Refuse to export an issued certificate without its dynamic QR code
  if (!qrImage) {
    return null;
  }

  // Premium Ivory/White to soft Mist Blue Background
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#FFFFFF');
  bg.addColorStop(0.55, '#FCFDFE');
  bg.addColorStop(1, '#F2F6FC');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Deep Navy Outer Border
  ctx.strokeStyle = '#0D1B3E';
  ctx.lineWidth = 18;
  ctx.strokeRect(9, 9, width - 18, height - 18);

  // Elegant Gold Double Inner Frame
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 28, width - 56, height - 56);

  ctx.strokeStyle = '#1E3A8A';
  ctx.lineWidth = 1;
  ctx.strokeRect(36, 36, width - 72, height - 72);

  // Refined Geometric Corner Accents (Navy & Gold)
  ctx.save();
  // Top-left
  ctx.beginPath();
  ctx.moveTo(18, 18);
  ctx.lineTo(136, 18);
  ctx.lineTo(18, 136);
  ctx.closePath();
  ctx.fillStyle = '#0D1B3E';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(18, 18);
  ctx.lineTo(94, 18);
  ctx.lineTo(18, 94);
  ctx.closePath();
  ctx.fillStyle = '#D97706';
  ctx.fill();
  // Top-right
  ctx.beginPath();
  ctx.moveTo(width - 18, 18);
  ctx.lineTo(width - 136, 18);
  ctx.lineTo(width - 18, 136);
  ctx.closePath();
  ctx.fillStyle = '#0D1B3E';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(width - 18, 18);
  ctx.lineTo(width - 94, 18);
  ctx.lineTo(width - 18, 94);
  ctx.closePath();
  ctx.fillStyle = '#D97706';
  ctx.fill();
  // Bottom-left
  ctx.beginPath();
  ctx.moveTo(18, height - 18);
  ctx.lineTo(136, height - 18);
  ctx.lineTo(18, height - 136);
  ctx.closePath();
  ctx.fillStyle = '#0D1B3E';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(18, height - 18);
  ctx.lineTo(94, height - 18);
  ctx.lineTo(18, height - 94);
  ctx.closePath();
  ctx.fillStyle = '#D97706';
  ctx.fill();
  // Bottom-right
  ctx.beginPath();
  ctx.moveTo(width - 18, height - 18);
  ctx.lineTo(width - 136, height - 18);
  ctx.lineTo(width - 18, height - 136);
  ctx.closePath();
  ctx.fillStyle = '#0D1B3E';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(width - 18, height - 18);
  ctx.lineTo(width - 94, height - 18);
  ctx.lineTo(width - 18, height - 94);
  ctx.closePath();
  ctx.fillStyle = '#D97706';
  ctx.fill();
  ctx.restore();

  // Subtle Circuit Margin Traces
  if (circuitImg) {
    ctx.save();
    ctx.globalAlpha = 0.13;
    ctx.drawImage(circuitImg, 40, 210, 108, 460);
    ctx.translate(width - 40, 210);
    ctx.scale(-1, 1);
    ctx.drawImage(circuitImg, 0, 0, 108, 460);
    ctx.restore();
  }

  // Subtle Himalayan Mountain Panorama Backdrop
  if (mountainImg) {
    ctx.save();
    ctx.globalAlpha = 0.24;
    ctx.drawImage(mountainImg, 36, 480, width - 72, 370);
    ctx.restore();
  }

  // ==================== HEADER: OFFICIAL AI SIKAU LOGO ====================
  if (logoImg) {
    drawImageContain(ctx, logoImg, width / 2 - 210, 56, 420, 122, 'center');
  }

  // Gold ribbon pill under logo
  const ribbonW = 460;
  const ribbonH = 34;
  const ribbonX = (width - ribbonW) / 2;
  const ribbonY = 192;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(ribbonX, ribbonY, ribbonW, ribbonH, 17);
  ctx.fillStyle = '#0D1B3E';
  ctx.fill();
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#FDE68A';
  ctx.font = `700 13.5px ${SANS_FONT}`;
  ctx.fillText('SARBODAYA TECH  ·  AI SIKAU LMS CREDENTIAL', width / 2, ribbonY + 22);
  ctx.restore();

  // ==================== TITLE ZONE ====================
  ctx.textAlign = 'center';
  ctx.fillStyle = '#0D1B3E';
  ctx.font = `700 50px ${SERIF_FONT}`;
  ctx.fillText('CERTIFICATE OF COMPLETION', width / 2, 290);

  // Flanking gold lines + Nepali subtitle
  const subTitle = 'सफलताको प्रमाणपत्र  ·  Ai Sikau Regular LMS Certificate';
  ctx.fillStyle = '#475569';
  ctx.font = `600 17px ${SANS_FONT}`;
  ctx.fillText(subTitle, width / 2, 328);

  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(260, 322);
  ctx.lineTo(445, 322);
  ctx.moveTo(width - 445, 322);
  ctx.lineTo(width - 260, 322);
  ctx.stroke();

  // ==================== LEARNER RECIPIENT ZONE ====================
  ctx.fillStyle = '#64748B';
  ctx.font = `500 18.5px ${SERIF_FONT}`;
  ctx.fillText('This is to certify that', width / 2, 386);

  let nameSize = 52;
  ctx.font = `800 ${nameSize}px ${SANS_FONT}`;
  while (ctx.measureText(certificate.learnerName).width > 1040 && nameSize > 30) {
    nameSize -= 2;
    ctx.font = `800 ${nameSize}px ${SANS_FONT}`;
  }
  ctx.fillStyle = '#1E3A8A';
  const nameY = 448;
  ctx.fillText(certificate.learnerName, width / 2, nameY);

  const nameW = ctx.measureText(certificate.learnerName).width;
  const lineHalf = Math.max(nameW / 2 + 48, 250);
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(width / 2 - lineHalf, nameY + 22);
  ctx.lineTo(width / 2 - 22, nameY + 22);
  ctx.moveTo(width / 2 + 22, nameY + 22);
  ctx.lineTo(width / 2 + lineHalf, nameY + 22);
  ctx.stroke();
  ctx.fillStyle = '#D97706';
  ctx.font = `18px ${SANS_FONT}`;
  ctx.fillText('★', width / 2, nameY + 28);

  // Body Text
  const bodyText = buildRegularCertificateBodyText(certificate.certificateLevel);
  ctx.fillStyle = '#1E293B';
  ctx.font = `500 20px ${SANS_FONT}`;
  const bodyLines = wrapCenteredText(ctx, bodyText, 980);
  let bodyY = 514;
  for (const line of bodyLines) {
    ctx.fillText(line, width / 2, bodyY);
    bodyY += 34;
  }

  // Subtle horizontal divider above footer
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(118, 594);
  ctx.lineTo(width - 118, 594);
  ctx.stroke();

  // ==================== 3-COLUMN FOOTER: SIGNATORY · GOLD SEAL · DYNAMIC QR ====================
  // Left Column: Sarbodaya Tech Authorized Signatory (never invents a signature)
  const leftX = 280;
  if (sigImg) {
    drawImageContain(ctx, sigImg, leftX - 114, 616, 228, 84, 'bottom');
  } else {
    ctx.save();
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([5, 4]);
    ctx.strokeRect(leftX - 114, 644, 228, 54);
    ctx.setLineDash([]);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#94A3B8';
    ctx.font = `600 11px ${SANS_FONT}`;
    ctx.fillText('AUTHORIZED SIGNATURE', leftX, 675);
    ctx.restore();
  }
  ctx.strokeStyle = '#0D1B3E';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(leftX - 122, 708);
  ctx.lineTo(leftX + 122, 708);
  ctx.stroke();

  ctx.textAlign = 'center';
  if (resolvedSig.signerName) {
    ctx.fillStyle = '#0D1B3E';
    ctx.font = `800 17px ${SANS_FONT}`;
    ctx.fillText(resolvedSig.signerName, leftX, 736, 268);
    ctx.fillStyle = '#0D1B3E';
    ctx.font = `700 15px ${SANS_FONT}`;
    ctx.fillText(resolvedSig.signerDesignation, leftX, 758, 268);
    ctx.fillStyle = '#475569';
    ctx.font = `500 14.5px ${SANS_FONT}`;
    ctx.fillText(resolvedSig.organizationLabel, leftX, 780, 268);
  } else {
    ctx.fillStyle = '#0D1B3E';
    ctx.font = `700 18px ${SANS_FONT}`;
    ctx.fillText(resolvedSig.signerDesignation, leftX, 738, 268);
    ctx.fillStyle = '#475569';
    ctx.font = `500 14.5px ${SANS_FONT}`;
    ctx.fillText(resolvedSig.organizationLabel, leftX, 762, 268);
  }

  // Center Column: Sarbodaya Tech Gold Seal + Issue Date
  drawSarbodayaGoldSeal(ctx, width / 2, 686, 70);

  // Right Column: Dynamic QR Code for Public Verification
  const qrSize = 132;
  const qrCenterX = width - 270;
  const qrBoxX = qrCenterX - qrSize / 2;
  const qrBoxY = 610;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(qrBoxX - 7, qrBoxY - 7, qrSize + 14, qrSize + 14);
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 2;
  ctx.strokeRect(qrBoxX - 7, qrBoxY - 7, qrSize + 14, qrSize + 14);
  ctx.drawImage(qrImage, qrBoxX, qrBoxY, qrSize, qrSize);

  ctx.fillStyle = '#0D1B3E';
  ctx.font = `700 12.5px ${SANS_FONT}`;
  ctx.fillText('SCAN TO VERIFY', qrCenterX, qrBoxY + qrSize + 24);
  ctx.fillStyle = '#475569';
  ctx.font = `500 11.5px monospace`;
  ctx.fillText(buildRegularCertificateVerifyDisplayText(certificate.certificateId), qrCenterX, qrBoxY + qrSize + 44);

  // ==================== BOTTOM METADATA BAR ====================
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(118, 838);
  ctx.lineTo(width - 118, 838);
  ctx.stroke();

  const issueDate = formatRegularCertificateIssueDate(certificate.issuedAt);
  ctx.fillStyle = '#334155';
  ctx.font = `600 15px ${SANS_FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(`Issue Date: ${issueDate}`, 118, 870);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#0D1B3E';
  ctx.font = `700 15px monospace`;
  ctx.fillText(`Certificate ID: ${certificate.certificateId}`, width / 2, 870);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#334155';
  ctx.font = `600 15px ${SANS_FONT}`;
  ctx.fillText(`Level: ${meta.englishLabel}`, width - 118, 870);

  // Base Ribbon Footer
  ctx.save();
  const baseW = 580;
  const baseH = 34;
  const baseX = (width - baseW) / 2;
  const baseY = 898;
  ctx.beginPath();
  ctx.roundRect(baseX, baseY, baseW, baseH, 17);
  ctx.fillStyle = '#0D1B3E';
  ctx.fill();
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `italic 600 15px ${SERIF_FONT}`;
  ctx.fillText('Learn AI. Understand AI. Apply AI.  —  www.sarbodaya.com.np', width / 2, baseY + 22);
  ctx.restore();

  return canvas;
}

export async function exportRegularCertificateAsPng(
  certificate: RegularCertificateDisplayData,
  customVerificationUrl?: string,
  eligibility?: RegularCertificateEligibilityResult,
  signatureConfig?: Partial<RegularLmsSignatureSettings> | null,
  approvedSignatureOrigins?: readonly string[]
): Promise<boolean> {
  if (!isValidRegularExportTarget(certificate, eligibility)) {
    return false;
  }
  if (typeof document === 'undefined') return false;

  try {
    const canvas = await renderRegularCertificateCanvas(
      certificate,
      customVerificationUrl,
      eligibility,
      signatureConfig,
      approvedSignatureOrigins
    );
    if (!canvas) return false;

    const dataUrl = canvas.toDataURL('image/png');
    const filename = buildRegularCertificatePngFilename(
      certificate.certificateLevel,
      certificate.certificateId
    );
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return true;
  } catch (error) {
    console.error('Regular LMS certificate PNG export error:', error);
    return false;
  }
}

export async function exportRegularCertificateAsPdf(
  certificate: RegularCertificateDisplayData,
  customVerificationUrl?: string,
  eligibility?: RegularCertificateEligibilityResult,
  signatureConfig?: Partial<RegularLmsSignatureSettings> | null,
  approvedSignatureOrigins?: readonly string[]
): Promise<boolean> {
  if (!isValidRegularExportTarget(certificate, eligibility)) {
    return false;
  }
  if (typeof document === 'undefined') return false;

  try {
    const canvas = await renderRegularCertificateCanvas(
      certificate,
      customVerificationUrl,
      eligibility,
      signatureConfig,
      approvedSignatureOrigins
    );
    if (!canvas) return false;

    const dataUrl = canvas.toDataURL('image/png');
    const filename = buildRegularCertificatePdfFilename(certificate.certificateId);
    const { default: jsPDF } = await import('jspdf');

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
    console.error('Regular LMS certificate PDF export error:', error);
    return false;
  }
}

export function safePrintRegularCertificate(
  eligibility?: RegularCertificateEligibilityResult
): { success: boolean; fallbackNeeded: boolean; blocked?: boolean; reason?: string } {
  if (!eligibility || eligibility.allowed !== true) {
    return {
      success: false,
      fallbackNeeded: false,
      blocked: true,
      reason:
        eligibility?.reasonNe ||
        'नियमित LMS प्रमाणपत्र प्रिन्ट गर्न हाल अनुमति छैन।',
    };
  }
  if (typeof window === 'undefined') {
    return { success: false, fallbackNeeded: false };
  }

  const prevTarget = document.body.dataset.certPrintTarget;
  const prevAllowed = document.body.dataset.certPrintAllowed;
  document.body.dataset.certPrintTarget = 'regular';
  document.body.dataset.certPrintAllowed = 'true';

  const restore = () => {
    if (prevTarget === undefined) delete document.body.dataset.certPrintTarget;
    else document.body.dataset.certPrintTarget = prevTarget;
    if (prevAllowed === undefined) delete document.body.dataset.certPrintAllowed;
    else document.body.dataset.certPrintAllowed = prevAllowed;
  };

  const isIframe = window.self !== window.top;
  try {
    window.addEventListener('afterprint', restore, { once: true });
    window.print();
    setTimeout(restore, 1500);
    return { success: true, fallbackNeeded: isIframe };
  } catch (err) {
    restore();
    console.warn('window.print() prevented by browser security or iframe sandbox:', err);
    return { success: false, fallbackNeeded: true };
  }
}
