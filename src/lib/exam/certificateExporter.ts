import QRCode from 'qrcode';
import { getCertificateLevelDisplayInfo } from './masterExamEngine';
import { buildCertificateVerificationUrl, WorkshopCertificateRecord } from './workshopFirestore';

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

/**
 * Renders a high-resolution certificate card onto an HTML5 Canvas
 * and triggers an immediate client-side PNG file download.
 * Completely immune to iframe printing sandbox restrictions.
 */
export async function exportCertificateAsPng(
  certificate: WorkshopCertificateRecord,
  customVerificationUrl?: string
): Promise<boolean> {
  if (typeof document === 'undefined') return false;

  const width = 1400;
  const height = 950;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  const meta = getCertificateLevelDisplayInfo(certificate.certificateLevel);
  const verifyUrl =
    customVerificationUrl || buildCertificateVerificationUrl(certificate.certificateId);

  // Generate QR Code data URL
  let qrImage: HTMLImageElement | null = null;
  try {
    const qrDataUrl = await QRCode.toDataURL(verifyUrl, {
      width: 140,
      margin: 1,
      color: {
        dark: '#142B4A',
        light: '#FFFFFF',
      },
    });
    qrImage = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = qrDataUrl;
    });
  } catch {
    // QR code image will be skipped if generation fails
  }

  // Background Gradient
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, '#FFFDF8');
  bgGrad.addColorStop(0.5, '#FFFFFF');
  bgGrad.addColorStop(1, '#F3FBF8');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Outer Navy Border
  ctx.strokeStyle = '#142B4A';
  ctx.lineWidth = 18;
  ctx.strokeRect(9, 9, width - 18, height - 18);

  // Inner Gold Accent Border
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 28, width - 56, height - 56);

  // Corner Accent Flourishes
  const cornerSize = 40;
  ctx.strokeStyle = '#B45309';
  ctx.lineWidth = 2;
  // Top-Left
  ctx.strokeRect(34, 34, cornerSize, cornerSize);
  // Top-Right
  ctx.strokeRect(width - 34 - cornerSize, 34, cornerSize, cornerSize);
  // Bottom-Left
  ctx.strokeRect(34, height - 34 - cornerSize, cornerSize, cornerSize);
  // Bottom-Right
  ctx.strokeRect(width - 34 - cornerSize, height - 34 - cornerSize, cornerSize, cornerSize);

  // Flat geometric Ai brand mark (light surface: deep navy A + glowing sky i)
  ctx.save();
  const markScale = 1.18;
  const markCenterX = width / 2;
  // Geometric center of mark spans x: 3.2..33.0 (mid 18.1), y: 3.8..27.5
  const markOriginX = markCenterX - 18.1 * markScale;
  const markOriginY = 39 - 3.8 * markScale;
  ctx.translate(markOriginX, markOriginY);
  ctx.scale(markScale, markScale);

  // Subtle sky glow behind the spark dot
  const dotGlow = ctx.createRadialGradient(30.2, 6.6, 0.4, 30.2, 6.6, 7.2);
  dotGlow.addColorStop(0, 'rgba(56, 189, 248, 0.48)');
  dotGlow.addColorStop(0.55, 'rgba(14, 165, 233, 0.14)');
  dotGlow.addColorStop(1, 'rgba(14, 165, 233, 0)');
  ctx.fillStyle = dotGlow;
  ctx.beginPath();
  ctx.arc(30.2, 6.6, 7.2, 0, Math.PI * 2);
  ctx.fill();

  // Geometric "A" (deep navy with evenodd inner triangle cutout)
  const aGrad = ctx.createLinearGradient(3.2, 4.5, 23.8, 27.5);
  aGrad.addColorStop(0, '#0D1B3E');
  aGrad.addColorStop(1, '#1E3A5F');
  ctx.fillStyle = aGrad;
  ctx.beginPath();
  ctx.moveTo(3.2, 27.5);
  ctx.lineTo(11.2, 4.5);
  ctx.lineTo(15.8, 4.5);
  ctx.lineTo(23.8, 27.5);
  ctx.lineTo(18.9, 27.5);
  ctx.lineTo(17.3, 22.5);
  ctx.lineTo(9.7, 22.5);
  ctx.lineTo(8.1, 27.5);
  ctx.closePath();
  ctx.moveTo(10.8, 18.4);
  ctx.lineTo(16.2, 18.4);
  ctx.lineTo(13.5, 10.6);
  ctx.closePath();
  ctx.fill('evenodd');

  // Lowercase "i" stem (sky blue gradient)
  const iGrad = ctx.createLinearGradient(27.8, 11.8, 32.6, 27.5);
  iGrad.addColorStop(0, '#38BDF8');
  iGrad.addColorStop(0.5, '#0EA5E9');
  iGrad.addColorStop(1, '#0284C7');
  ctx.fillStyle = iGrad;
  ctx.beginPath();
  ctx.roundRect(27.8, 11.8, 4.8, 15.7, 1.2);
  ctx.fill();

  // Spark dot above "i"
  ctx.fillStyle = '#38BDF8';
  ctx.beginPath();
  ctx.arc(30.2, 6.6, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Organization Title
  ctx.textAlign = 'center';
  ctx.fillStyle = '#0D1B3E';
  ctx.font = 'bold 15px system-ui, -apple-system, sans-serif';
  ctx.letterSpacing = '3px';
  ctx.fillText('SARBODAYA TECH – AI SIKAU PLATFORM', width / 2, 91);
  ctx.letterSpacing = '0px';

  // Badge pill
  ctx.fillStyle = '#DCFCE7';
  const badgeWidth = 420;
  const badgeHeight = 28;
  const badgeX = (width - badgeWidth) / 2;
  const badgeY = 108;
  ctx.beginPath();
  ctx.roundRect(badgeX, badgeY, badgeWidth, badgeHeight, 14);
  ctx.fill();

  ctx.fillStyle = '#15803D';
  ctx.font = 'bold 13px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    `${meta.badgeText} · स्थिति: मान्य (VALID)`,
    width / 2,
    badgeY + 19
  );

  // Certificate Heading (Nepali)
  ctx.fillStyle = '#142B4A';
  ctx.font = 'bold 36px system-ui, -apple-system, sans-serif';
  ctx.fillText(meta.certificateHeadingNepali, width / 2, 185);

  // Certificate Subheading (English)
  ctx.fillStyle = '#475569';
  ctx.font = '500 17px system-ui, -apple-system, sans-serif';
  ctx.fillText(meta.certificateSubheadingEnglish, width / 2, 220);

  // Divider Line
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 250, 245);
  ctx.lineTo(width / 2 + 250, 245);
  ctx.stroke();

  // "This is to certify that"
  ctx.fillStyle = '#64748B';
  ctx.font = 'italic 16px system-ui, -apple-system, sans-serif';
  ctx.fillText('यो प्रमाणित गरिन्छ कि / This is to certify that', width / 2, 285);

  // Learner Full Name
  ctx.fillStyle = '#0F766E';
  ctx.font = 'bold 42px system-ui, -apple-system, sans-serif';
  const nameY = 350;
  ctx.fillText(certificate.learnerName, width / 2, nameY);

  // Name underline
  const nameWidth = ctx.measureText(certificate.learnerName).width;
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(width / 2 - Math.max(nameWidth / 2 + 20, 160), nameY + 12);
  ctx.lineTo(width / 2 + Math.max(nameWidth / 2 + 20, 160), nameY + 12);
  ctx.stroke();
  ctx.setLineDash([]);

  // Description / Achievement Paragraph
  ctx.fillStyle = '#334155';
  ctx.font = '16px system-ui, -apple-system, sans-serif';
  const descLines = wrapText(ctx, meta.completionDescriptionNepali, 950);
  let descY = 410;
  for (const line of descLines) {
    ctx.fillText(line, width / 2, descY);
    descY += 28;
  }

  // Second Divider
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(80, 500);
  ctx.lineTo(width - 80, 500);
  ctx.stroke();

  // Bottom Columns
  const bottomY = 540;

  // Left Column: Dates & ID
  ctx.textAlign = 'left';
  ctx.fillStyle = '#64748B';
  ctx.font = '12px system-ui, -apple-system, sans-serif';
  ctx.fillText('जारी गरिएको मिति (ISSUE DATE):', 90, bottomY);

  ctx.fillStyle = '#142B4A';
  ctx.font = 'bold 15px system-ui, -apple-system, sans-serif';
  ctx.fillText(formatDateNepali(certificate.issuedAt), 90, bottomY + 24);

  ctx.fillStyle = '#64748B';
  ctx.font = '12px system-ui, -apple-system, sans-serif';
  ctx.fillText('प्रमाणपत्र ID (CERTIFICATE ID):', 90, bottomY + 60);

  ctx.fillStyle = '#0F766E';
  ctx.font = 'bold 15px monospace';
  ctx.fillText(certificate.certificateId, 90, bottomY + 84);

  ctx.fillStyle = '#64748B';
  ctx.font = '11px system-ui, -apple-system, sans-serif';
  ctx.fillText('अङ्क-रहित आधिकारिक कार्यशाला अभिलेख', 90, bottomY + 110);

  // Center Column: Official Stamp / Seal
  const sealCenterX = width / 2;
  const sealCenterY = bottomY + 45;
  ctx.beginPath();
  ctx.arc(sealCenterX, sealCenterY, 52, 0, Math.PI * 2);
  ctx.fillStyle = '#FEF3C7';
  ctx.fill();
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(sealCenterX, sealCenterY, 46, 0, Math.PI * 2);
  ctx.strokeStyle = '#B45309';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#92400E';
  ctx.font = 'bold 10px system-ui, -apple-system, sans-serif';
  ctx.fillText('SARBODAYA TECH', sealCenterX, sealCenterY - 18);
  ctx.font = 'bold 14px system-ui, -apple-system, sans-serif';
  ctx.fillText('★ AI SIKAU ★', sealCenterX, sealCenterY + 2);
  ctx.font = 'bold 9px system-ui, -apple-system, sans-serif';
  ctx.fillText('OFFICIAL CERTIFIED', sealCenterX, sealCenterY + 20);

  // Right Column: QR Code & Verification info
  if (qrImage) {
    const qrSize = 100;
    const qrX = width - 90 - qrSize;
    const qrY = bottomY - 5;
    ctx.drawImage(qrImage, qrX, qrY, qrSize, qrSize);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#64748B';
    ctx.font = '11px system-ui, -apple-system, sans-serif';
    ctx.fillText('QR कोड स्क्यान गरी प्रमाणीकरण गर्नुहोस्', width - 90, bottomY + 115);
  }

  // Footer Note
  ctx.textAlign = 'center';
  ctx.fillStyle = '#94A3B8';
  ctx.font = '11px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    'Sarbodaya Tech – Ai Sikau Education Portal · https://sarbodayatech.com · Certificate Verification & Lifelong Learning',
    width / 2,
    height - 42
  );

  // Convert to Blob & Download
  try {
    const dataUrl = canvas.toDataURL('image/png');
    const safeId = certificate.certificateId.replace(/[^a-zA-Z0-9_-]/g, '_');
    const filename = `Ai_Sikau_Certificate_${certificate.certificateLevel.toUpperCase()}_${safeId}.png`;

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
 * Executes a safe, iframe-resilient print trigger.
 * If window.print() is blocked by sandbox, informs the caller to invoke download fallback.
 */
export function safePrintCertificate(): { success: boolean; fallbackNeeded: boolean } {
  if (typeof window === 'undefined') {
    return { success: false, fallbackNeeded: false };
  }

  // Check if we are inside an iframe
  const isIframe = window.self !== window.top;

  try {
    window.print();
    // In iframes, window.print() can succeed or fail silently depending on sandbox permissions
    return { success: true, fallbackNeeded: isIframe };
  } catch (err) {
    console.warn('window.print() prevented by browser security or iframe sandbox:', err);
    return { success: false, fallbackNeeded: true };
  }
}
