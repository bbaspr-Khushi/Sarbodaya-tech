import { LevelId } from '../data/platformContent';
import { CANONICAL_HOME_URL } from '../data/seoData';

export interface LessonShareInput {
  levelId: LevelId;
  levelLabel: string;
  moduleIndex: number;
  lessonIndexInModule: number;
  lessonId: string;
  lessonTitle: string;
  moduleTitle: string;
  summary?: string;
  isModuleCompleted?: boolean;
}

export interface LessonSocialLinks {
  whatsapp: string;
  facebook: string;
  linkedin: string;
  x: string;
}

export interface LessonSharePayload {
  levelId: LevelId;
  kicker: string;
  lessonTitle: string;
  moduleTitle: string;
  summaryExcerpt: string;
  statusLine: string;
  shareUrl: string;
  shareTitle: string;
  shareText: string;
  filename: string;
  isModuleCompleted: boolean;
  socialLinks: LessonSocialLinks;
}

function sanitizeText(raw: string | undefined, maxLen: number): string {
  const cleaned = (raw ?? '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 1).trimEnd()}…`;
}

export function buildLessonShareUrl(levelId: LevelId, lessonId: string): string {
  const cleanLessonId = /^[a-zA-Z0-9_-]+$/.test(lessonId) ? lessonId : 'm0_l0';
  return `${CANONICAL_HOME_URL}#course/${levelId}/${cleanLessonId}`;
}

export function buildLessonShareFilename(
  levelId: LevelId,
  moduleIndex: number,
  lessonIndexInModule: number
): string {
  const modNum = Math.max(1, Math.floor(moduleIndex) + 1);
  const lesNum = Math.max(1, Math.floor(lessonIndexInModule) + 1);
  return `Ai_Sikau_${levelId}_M${modNum}_L${lesNum}.png`;
}

export function buildSocialShareLinks(shareUrl: string, shareText: string): LessonSocialLinks {
  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedFullText = encodeURIComponent(`${shareText} ${shareUrl}`);
  const encodedTextOnly = encodeURIComponent(shareText);

  return {
    whatsapp: `https://wa.me/?text=${encodedFullText}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
    x: `https://twitter.com/intent/tweet?text=${encodedTextOnly}&url=${encodedUrl}`,
  };
}

/**
 * Builds public-only lesson share metadata, canonical URL, filename, and social links.
 * Explicitly excludes learner PII, emails, UIDs, study notes, quiz scores, or Apply drafts.
 */
export function buildLessonSharePayload(input: LessonShareInput): LessonSharePayload {
  const modNum = String(Math.max(1, Math.floor(input.moduleIndex) + 1)).padStart(2, '0');
  const lesNum = String(Math.max(1, Math.floor(input.lessonIndexInModule) + 1)).padStart(2, '0');
  const levelTag = sanitizeText(input.levelLabel, 24).toUpperCase() || input.levelId.toUpperCase();
  const lessonTitle = sanitizeText(input.lessonTitle, 110) || 'Ai Sikau Lesson';
  const moduleTitle = sanitizeText(input.moduleTitle, 90);
  const summaryExcerpt = sanitizeText(input.summary, 155) || moduleTitle;
  const isModuleCompleted = Boolean(input.isModuleCompleted);

  const kicker = `${levelTag} · MODULE ${modNum} · LESSON ${lesNum}`;
  const statusLine = isModuleCompleted
    ? 'Completed · Learn · Watch · Practice · Test · Apply'
    : 'Learn AI. Understand AI. Apply AI.';

  const shareUrl = buildLessonShareUrl(input.levelId, input.lessonId);
  const shareTitle = `${lessonTitle} — Ai Sikau`;
  const shareText = isModuleCompleted
    ? `मैले Ai Sikau मा "${lessonTitle}" पूरा गरेँ! (${levelTag} · Module ${modNum}) — Learn AI. Understand AI. Apply AI.`
    : `Ai Sikau मा "${lessonTitle}" पाठ सिक्दैछु — Learn AI. Understand AI. Apply AI.`;

  return {
    levelId: input.levelId,
    kicker,
    lessonTitle,
    moduleTitle,
    summaryExcerpt,
    statusLine,
    shareUrl,
    shareTitle,
    shareText,
    filename: buildLessonShareFilename(input.levelId, input.moduleIndex, input.lessonIndexInModule),
    isModuleCompleted,
    socialLinks: buildSocialShareLinks(shareUrl, shareText),
  };
}

function wrapCanvasLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
      }
      current = word;
      if (lines.length === maxLines - 1) {
        // Fit remaining words into final line with ellipsis if needed
        const rest = [current, ...words.slice(i + 1)].join(' ');
        if (ctx.measureText(rest).width <= maxWidth) {
          lines.push(rest);
        } else {
          let trimmed = rest;
          while (trimmed.length > 4 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
            trimmed = trimmed.slice(0, -1).trimEnd();
          }
          lines.push(`${trimmed}…`);
        }
        return lines;
      }
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

/**
 * Generates a crisp 1200x630 PNG social sharing card tailored to the current lesson
 * using the official flat geometric Ai brand mark and Ai Sikau visual identity.
 */
export async function renderLessonShareCardPng(
  payload: LessonSharePayload
): Promise<{ dataUrl: string; blob: Blob | null } | null> {
  if (typeof document === 'undefined') return null;

  const width = 1200;
  const height = 630;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // 1. Deep navy editorial background gradient (#060C19 -> #0B1734 -> #0D1B3E)
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, '#060C19');
  bgGrad.addColorStop(0.55, '#0B1734');
  bgGrad.addColorStop(1, '#0D1B3E');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle radial ambient glows
  const addGlow = (cx: number, cy: number, r: number, color0: string, color1: string) => {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, color0);
    g.addColorStop(1, color1);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  };
  addGlow(150, 90, 420, 'rgba(37, 99, 235, 0.22)', 'rgba(37, 99, 235, 0)');
  addGlow(985, 315, 400, 'rgba(14, 165, 233, 0.24)', 'rgba(14, 165, 233, 0)');
  addGlow(900, 520, 280, 'rgba(139, 92, 246, 0.16)', 'rgba(139, 92, 246, 0)');

  // 2. Right-side subtle geometric AI constellation
  const hubX = 995;
  const hubY = 305;
  const drawRing = (r: number, stroke: string) => {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(hubX, hubY, r, 0, Math.PI * 2);
    ctx.stroke();
  };
  drawRing(86, 'rgba(56, 189, 248, 0.24)');
  drawRing(140, 'rgba(96, 165, 250, 0.15)');
  drawRing(196, 'rgba(129, 140, 248, 0.1)');

  const nodes: Array<[number, number, number]> = [
    [hubX, hubY - 140, 4.5],
    [hubX + 118, hubY - 76, 5],
    [hubX + 140, hubY + 18, 4],
    [hubX + 94, hubY + 118, 5],
    [hubX - 18, hubY + 142, 4.5],
    [hubX - 116, hubY + 92, 5],
    [hubX - 138, hubY - 22, 4],
    [hubX - 92, hubY - 112, 4.5],
  ];
  ctx.strokeStyle = 'rgba(96, 185, 250, 0.24)';
  ctx.lineWidth = 1;
  for (let i = 0; i < nodes.length; i++) {
    const [nx, ny] = nodes[i];
    const [mx, my] = nodes[(i + 1) % nodes.length];
    ctx.beginPath();
    ctx.moveTo(hubX, hubY);
    ctx.lineTo(nx, ny);
    ctx.lineTo(mx, my);
    ctx.stroke();
  }
  for (const [nx, ny, nr] of nodes) {
    addGlow(nx, ny, nr * 4.5, 'rgba(56, 189, 248, 0.3)', 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = '#BAE6FD';
    ctx.beginPath();
    ctx.arc(nx, ny, nr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Center dark-navy circular emblem with glowing Ai inside constellation
  addGlow(hubX, hubY, 82, 'rgba(14, 165, 233, 0.26)', 'rgba(14, 165, 233, 0)');
  ctx.fillStyle = 'rgba(8, 14, 28, 0.88)';
  ctx.beginPath();
  ctx.arc(hubX, hubY, 54, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Helper to stamp the exact flat geometric Ai mark (no box)
  const drawAiMark = (originX: number, originY: number, scale: number) => {
    ctx.save();
    ctx.translate(originX, originY);
    ctx.scale(scale, scale);

    const dotGlow = ctx.createRadialGradient(30.2, 6.6, 0.5, 30.2, 6.6, 9);
    dotGlow.addColorStop(0, 'rgba(125, 211, 252, 0.65)');
    dotGlow.addColorStop(1, 'rgba(14, 165, 233, 0)');
    ctx.fillStyle = dotGlow;
    ctx.beginPath();
    ctx.arc(30.2, 6.6, 9, 0, Math.PI * 2);
    ctx.fill();

    const textGrad = ctx.createLinearGradient(3, 5, 33, 27);
    textGrad.addColorStop(0, '#BAE6FD');
    textGrad.addColorStop(0.5, '#38BDF8');
    textGrad.addColorStop(1, '#0EA5E9');
    ctx.fillStyle = textGrad;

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

    ctx.beginPath();
    ctx.roundRect(27.8, 11.8, 4.8, 15.7, 1.2);
    ctx.fill();

    ctx.fillStyle = '#BAE6FD';
    ctx.beginPath();
    ctx.arc(30.2, 6.6, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // Top accent bar (#2563EB -> #38BDF8 -> #8B5CF6)
  const topBar = ctx.createLinearGradient(0, 0, width, 0);
  topBar.addColorStop(0, '#2563EB');
  topBar.addColorStop(0.5, '#38BDF8');
  topBar.addColorStop(1, '#8B5CF6');
  ctx.fillStyle = topBar;
  ctx.fillRect(0, 0, width, 6);

  // Subtle inset frame border
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(28, 28, width - 56, height - 56);

  // Center Ai mark inside hub
  drawAiMark(hubX - 18.1 * 1.9, hubY - 15.6 * 1.9, 1.9);

  // 3. Brand Lockup Top-Left: "Sarbodaya Tech – [Ai] Sikau"
  const leftX = 72;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 18px Manrope, system-ui, -apple-system, sans-serif';
  ctx.fillText('SARBODAYA TECH', leftX, 88);

  drawAiMark(leftX - 3, 104, 1.55);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 42px Manrope, system-ui, -apple-system, sans-serif';
  ctx.fillText('Sikau', leftX + 58, 146);

  // 4. Lesson Kicker
  ctx.fillStyle = '#38BDF8';
  ctx.font = '700 17px Manrope, system-ui, -apple-system, sans-serif';
  ctx.fillText(payload.kicker, leftX, 206);

  // 5. Lesson Title (bold, high contrast, multi-line safe for Nepali & English)
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 40px "Noto Sans Devanagari", Manrope, system-ui, -apple-system, sans-serif';
  const titleLines = wrapCanvasLines(ctx, payload.lessonTitle, 690, 3);
  let cursorY = 258;
  for (const line of titleLines) {
    ctx.fillText(line, leftX, cursorY);
    cursorY += 54;
  }

  // 6. Summary Excerpt
  if (payload.summaryExcerpt) {
    ctx.fillStyle = '#CBD5E1';
    ctx.font = '400 22px "Noto Sans Devanagari", Manrope, system-ui, -apple-system, sans-serif';
    const summaryLines = wrapCanvasLines(ctx, payload.summaryExcerpt, 680, 2);
    cursorY += 8;
    for (const line of summaryLines) {
      ctx.fillText(line, leftX, cursorY);
      cursorY += 32;
    }
  }

  // 7. Divider + Bottom Meta
  const lineGrad = ctx.createLinearGradient(leftX, 0, leftX + 620, 0);
  lineGrad.addColorStop(0, 'rgba(56, 189, 248, 0.72)');
  lineGrad.addColorStop(1, 'rgba(37, 99, 235, 0.08)');
  ctx.fillStyle = lineGrad;
  ctx.fillRect(leftX, 492, 620, 2);

  ctx.fillStyle = payload.isModuleCompleted ? '#4ADE80' : '#7DD3FC';
  ctx.font = '600 18px Manrope, system-ui, -apple-system, sans-serif';
  ctx.fillText(payload.statusLine, leftX, 530);

  ctx.fillStyle = '#E2E8F0';
  ctx.font = '700 18px Manrope, system-ui, -apple-system, sans-serif';
  ctx.fillText('www.sarbodaya.com.np', leftX, 566);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 17px "Noto Sans Devanagari", Manrope, system-ui, -apple-system, sans-serif';
  ctx.fillText('·  Nepali AI Learning Platform', leftX + 225, 566);

  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((result) => resolve(result), 'image/png');
  });

  return { dataUrl, blob };
}
