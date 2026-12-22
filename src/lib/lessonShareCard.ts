import { LevelId } from '../data/platformContent';
import { CANONICAL_HOME_URL } from '../data/seoData';

export type ShareCardKind = 'lesson' | 'quiz_pass' | 'course_complete' | 'certificate';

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

export interface QuizPassShareInput {
  levelId: LevelId;
  levelLabel: string;
  moduleIndex?: number;
  moduleTitle?: string;
  topicTitle?: string;
  lessonId?: string;
  contextKind?: 'module_quiz' | 'quick_check';
}

export interface CourseCompleteShareInput {
  levelId: LevelId;
  levelLabel: string;
  courseTitleEnglish: string;
  courseTitleNepali?: string;
  completedModulesCount: number;
  totalModules: number;
  topicTitles: string[];
  artworkPath?: string;
  learnerName?: string;
}

export interface CertificateShareInput {
  levelId: LevelId;
  levelLabel: string;
  certificateTitle: string;
  learnerName?: string;
  certificateId?: string;
  isCloudVerified?: boolean;
}

export interface LessonSocialLinks {
  whatsapp: string;
  facebook: string;
  linkedin: string;
  x: string;
}

export interface LessonSharePayload {
  kind: ShareCardKind;
  levelId: LevelId;
  modalHeading: string;
  kicker: string;
  badgeLabel: string;
  lessonTitle: string;
  moduleTitle: string;
  summaryExcerpt: string;
  topicHighlights: string[];
  artworkPath?: string;
  statusLine: string;
  shareUrl: string;
  shareTitle: string;
  shareText: string;
  filename: string;
  isModuleCompleted: boolean;
  socialLinks: LessonSocialLinks;
}

export const LEVEL_ARTWORK_FALLBACK_PATHS: Record<LevelId, string> = {
  basic: '/src/assets/images/level_basic_literacy_1797523235731.jpg',
  intermediate: '/src/assets/images/level_intermediate_skills_1797523235785.jpg',
  advanced: '/src/assets/images/level_advanced_educators_1797523878947.jpg',
};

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
    kind: 'lesson',
    levelId: input.levelId,
    modalHeading: 'पाठ सेयर गर्नुहोस् · Share Lesson',
    kicker,
    badgeLabel: isModuleCompleted ? 'Completed · सम्पन्न' : 'Learning AI · सिकाइ',
    lessonTitle,
    moduleTitle,
    summaryExcerpt,
    topicHighlights: [],
    statusLine,
    shareUrl,
    shareTitle,
    shareText,
    filename: buildLessonShareFilename(input.levelId, input.moduleIndex, input.lessonIndexInModule),
    isModuleCompleted,
    socialLinks: buildSocialShareLinks(shareUrl, shareText),
  };
}

/**
 * Builds a motivational social sharing payload when a learner passes a quiz.
 * Shows an achievement badge and strictly omits raw numerical marks or percentages.
 */
export function buildQuizPassSharePayload(input: QuizPassShareInput): LessonSharePayload {
  const levelTag = sanitizeText(input.levelLabel, 24).toUpperCase() || input.levelId.toUpperCase();
  const hasMod = typeof input.moduleIndex === 'number' && Number.isFinite(input.moduleIndex);
  const modNum = hasMod
    ? String(Math.max(1, Math.floor(input.moduleIndex!) + 1)).padStart(2, '0')
    : null;
  const cleanTopic =
    sanitizeText(input.topicTitle, 95) ||
    sanitizeText(input.moduleTitle, 95) ||
    `${sanitizeText(input.levelLabel, 30)} AI Quiz`;

  const isQuickCheck = input.contextKind === 'quick_check';
  const kicker = modNum
    ? `${levelTag} · MODULE ${modNum} · ${isQuickCheck ? 'CHECKPOINT PASSED' : 'QUIZ PASSED'}`
    : `${levelTag} · QUIZ ACHIEVEMENT`;

  const lessonTitle = cleanTopic;
  const summaryExcerpt = isQuickCheck
    ? 'विषय बुझाइ जाँच सफलतापूर्वक उत्तीर्ण — सिकाइको अर्को खुड्किलो पार!'
    : 'मूल्याङ्कन क्विज सफलतापूर्वक उत्तीर्ण — व्यावहारिक AI सीपमा आत्मविश्वास बढ्दै!';

  const shareUrl = input.lessonId
    ? buildLessonShareUrl(input.levelId, input.lessonId)
    : `${CANONICAL_HOME_URL}#courses`;

  const shareTitle = `Quiz Passed: ${cleanTopic} — Ai Sikau`;
  const shareText = `मैले Ai Sikau मा "${cleanTopic}" क्विज सफलतापूर्वक पास गरेँ! सिकाइको यो खुसी परिवार र साथीहरूसँग बाँड्न पाउँदा उत्साहित छु। Learn AI. Understand AI. Apply AI. #AiSikau #NepaliAI`;

  const filename = modNum
    ? `Ai_Sikau_${input.levelId}_M${Number(modNum)}_Quiz_Passed.png`
    : `Ai_Sikau_${input.levelId}_Quiz_Passed.png`;

  return {
    kind: 'quiz_pass',
    levelId: input.levelId,
    modalHeading: 'क्विज सफलता सेयर गर्नुहोस् · Share Quiz Success',
    kicker,
    badgeLabel: 'Passed · उत्तीर्ण',
    lessonTitle,
    moduleTitle: sanitizeText(input.moduleTitle, 90) || cleanTopic,
    summaryExcerpt,
    topicHighlights: [],
    statusLine: 'Quiz Passed · Learn · Practice · Test · Apply',
    shareUrl,
    shareTitle,
    shareText,
    filename,
    isModuleCompleted: true,
    socialLinks: buildSocialShareLinks(shareUrl, shareText),
  };
}

/**
 * Builds a rich full-course completion sharing card blending bundled course artwork
 * with key topic highlights covered across the level modules.
 */
export function buildCourseCompleteSharePayload(
  input: CourseCompleteShareInput
): LessonSharePayload {
  const levelTag = sanitizeText(input.levelLabel, 24).toUpperCase() || input.levelId.toUpperCase();
  const title =
    sanitizeText(input.courseTitleEnglish, 96) ||
    sanitizeText(input.courseTitleNepali, 96) ||
    `${levelTag} Course`;
  const cleanName = sanitizeText(input.learnerName, 60);
  const completedCount = Math.max(1, Math.floor(input.completedModulesCount));
  const totalCount = Math.max(completedCount, Math.floor(input.totalModules));

  const topicHighlights = (input.topicTitles ?? [])
    .map((t) => sanitizeText(t, 56))
    .filter(Boolean)
    .slice(0, 4);

  const kicker = `${levelTag} COURSE COMPLETED · ${completedCount}/${totalCount} MODULES`;
  const summaryExcerpt = cleanName
    ? `${cleanName} ले Ai Sikau को ${sanitizeText(input.levelLabel, 24)} तहका सबै पाठ र अभ्यास सफलतापूर्वक पूरा गर्नुभयो।`
    : `Ai Sikau को ${sanitizeText(input.levelLabel, 24)} तहका सबै पाठ, अभ्यास र मूल्याङ्कन सफलतापूर्वक पूरा भयो।`;

  const shareUrl = `${CANONICAL_HOME_URL}#courses`;
  const shareTitle = `${title} Completed — Ai Sikau`;
  const shareText = `खुसीको खबर! मैले Ai Sikau मा "${title}" पूरा कोर्स सफलतापूर्वक सम्पन्न गरेँ! अब सिकेका AI सीपहरू अध्ययन र काममा प्रयोग गर्न तयार छु। Learn AI. Understand AI. Apply AI. #AiSikau #SarbodayaTech`;

  return {
    kind: 'course_complete',
    levelId: input.levelId,
    modalHeading: 'कोर्स उपलब्धि सेयर गर्नुहोस् · Share Course Milestone',
    kicker,
    badgeLabel: 'Course Completed · १००% सम्पन्न',
    lessonTitle: title,
    moduleTitle: sanitizeText(input.courseTitleNepali, 90) || title,
    summaryExcerpt,
    topicHighlights,
    artworkPath: input.artworkPath || LEVEL_ARTWORK_FALLBACK_PATHS[input.levelId],
    statusLine: 'Full Course Completed · Learn · Watch · Practice · Test · Apply',
    shareUrl,
    shareTitle,
    shareText,
    filename: `Ai_Sikau_${input.levelId}_Course_Completed.png`,
    isModuleCompleted: true,
    socialLinks: buildSocialShareLinks(shareUrl, shareText),
  };
}

/**
 * Builds a proud certificate achievement social post and smart card payload.
 * Excludes numerical marks, phone numbers, and private email addresses.
 */
export function buildCertificateSharePayload(input: CertificateShareInput): LessonSharePayload {
  const levelTag = sanitizeText(input.levelLabel, 24).toUpperCase() || input.levelId.toUpperCase();
  const title = sanitizeText(input.certificateTitle, 98) || `${levelTag} AI Certification`;
  const cleanName = sanitizeText(input.learnerName, 60);
  const rawCertId = (input.certificateId ?? '').trim();
  const validCertId = /^[a-zA-Z0-9_-]+$/.test(rawCertId) ? rawCertId : '';
  const isCloudVerified = Boolean(input.isCloudVerified && validCertId);

  const kicker = `FINAL EXAM PASSED · ${levelTag} CERTIFICATE`;
  const summaryExcerpt = cleanName
    ? `Awarded to ${cleanName} · Sarbodaya Tech – Ai Sikau`
    : 'Sarbodaya Tech – Ai Sikau द्वारा प्रमाणित उपलब्धि';

  const shareUrl = isCloudVerified
    ? `${CANONICAL_HOME_URL}#verify/${encodeURIComponent(validCertId)}`
    : `${CANONICAL_HOME_URL}#verify`;

  const badgeLabel = isCloudVerified
    ? `Verified · ${validCertId}`
    : validCertId
      ? `Certified · ${validCertId}`
      : 'Final Assessment Passed';

  const statusLine = isCloudVerified
    ? `Public Verify ID: ${validCertId} · www.sarbodaya.com.np`
    : 'Official AI Certification · Sarbodaya Tech – Ai Sikau';

  const shareTitle = `${title} Certificate — Ai Sikau`;
  const verifyMention = isCloudVerified ? ` प्रमाणपत्र नं: ${validCertId}` : '';
  const shareText = `मिहिनेत र निरन्तर सिकाइको मीठो सफलता! मैले Sarbodaya Tech – Ai Sikau को अन्तिम मूल्याङ्कन उत्तीर्ण गरी "${title}" प्रमाणपत्र प्राप्त गरेँ!${verifyMention} परिवार, गुरुजन र साथीहरूप्रति हार्दिक धन्यवाद। Learn AI. Understand AI. Apply AI. #AiSikau #SarbodayaTech`;

  const safeIdSuffix = validCertId ? `_${validCertId}` : '';
  return {
    kind: 'certificate',
    levelId: input.levelId,
    modalHeading: 'प्रमाणपत्र सेयर गर्नुहोस् · Share Certificate',
    kicker,
    badgeLabel,
    lessonTitle: title,
    moduleTitle: title,
    summaryExcerpt,
    topicHighlights: [],
    statusLine,
    shareUrl,
    shareTitle,
    shareText,
    filename: `Ai_Sikau_${input.levelId}_Certificate${safeIdSuffix}.png`,
    isModuleCompleted: true,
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

async function loadImageSafely(url?: string): Promise<HTMLImageElement | null> {
  if (!url || typeof Image === 'undefined') return null;
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = window.setTimeout(() => resolve(null), 3500);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img.naturalWidth > 0 ? img : null);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = url;
  });
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/**
 * Generates a crisp 1200x630 PNG social sharing card tailored to the milestone
 * (lesson, quiz_pass, course_complete, or certificate) using the official flat Ai brand mark.
 */
export async function renderLessonShareCardPng(
  payload: LessonSharePayload,
  artworkUrlOverride?: string
): Promise<{ dataUrl: string; blob: Blob | null } | null> {
  if (typeof document === 'undefined') return null;

  const width = 1200;
  const height = 630;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const isGoldTheme = payload.kind === 'certificate' || payload.kind === 'course_complete';
  const isEmeraldTheme = payload.kind === 'quiz_pass';

  // 1. Deep navy editorial background gradient
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, '#060C19');
  bgGrad.addColorStop(0.55, '#0B1734');
  bgGrad.addColorStop(1, '#0D1B3E');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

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
  addGlow(
    985,
    315,
    400,
    isEmeraldTheme
      ? 'rgba(16, 185, 129, 0.22)'
      : isGoldTheme
        ? 'rgba(245, 158, 11, 0.22)'
        : 'rgba(14, 165, 233, 0.24)',
    'rgba(14, 165, 233, 0)'
  );
  addGlow(900, 520, 280, 'rgba(56, 189, 248, 0.16)', 'rgba(56, 189, 248, 0)');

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

  // 2. Right-side Visual Composition
  const resolvedArtwork =
    payload.kind === 'course_complete'
      ? await loadImageSafely(artworkUrlOverride || payload.artworkPath)
      : null;

  const hasArtworkPanel = payload.kind === 'course_complete';
  const leftMaxWidth = hasArtworkPanel ? 645 : 690;

  if (hasArtworkPanel) {
    const panelX = 765;
    const panelY = 58;
    const panelW = 378;
    const panelH = 514;

    ctx.save();
    drawRoundedRectPath(ctx, panelX, panelY, panelW, panelH, 24);
    ctx.clip();

    if (resolvedArtwork) {
      // Draw bundled course artwork cover-fit with measured dark contrast scrim
      const scale = Math.max(
        panelW / resolvedArtwork.naturalWidth,
        panelH / resolvedArtwork.naturalHeight
      );
      const drawW = resolvedArtwork.naturalWidth * scale;
      const drawH = resolvedArtwork.naturalHeight * scale;
      const drawX = panelX + (panelW - drawW) / 2;
      const drawY = panelY + (panelH - drawH) / 2 - 40;
      ctx.drawImage(resolvedArtwork, drawX, drawY, drawW, drawH);

      const scrim = ctx.createLinearGradient(0, panelY, 0, panelY + panelH);
      scrim.addColorStop(0, 'rgba(6, 12, 25, 0.25)');
      scrim.addColorStop(0.45, 'rgba(6, 12, 25, 0.72)');
      scrim.addColorStop(1, 'rgba(6, 12, 25, 0.96)');
      ctx.fillStyle = scrim;
      ctx.fillRect(panelX, panelY, panelW, panelH);
    } else {
      const fallbackGrad = ctx.createLinearGradient(panelX, panelY, panelX + panelW, panelY + panelH);
      fallbackGrad.addColorStop(0, '#0F1F44');
      fallbackGrad.addColorStop(1, '#081228');
      ctx.fillStyle = fallbackGrad;
      ctx.fillRect(panelX, panelY, panelW, panelH);
    }

    // Topic highlights overlay inside the framed panel
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#FCD34D';
    ctx.font = '700 15px Manrope, system-ui, -apple-system, sans-serif';
    ctx.fillText('KEY TOPICS COMPLETED', panelX + 26, panelY + 292);

    const topics = payload.topicHighlights.slice(0, 4);
    let ty = panelY + 328;
    topics.forEach((topic, idx) => {
      const prefix = `0${idx + 1} · `;
      ctx.fillStyle = '#38BDF8';
      ctx.font = '700 16px Manrope, system-ui, -apple-system, sans-serif';
      ctx.fillText(prefix, panelX + 26, ty);

      ctx.fillStyle = '#F8FAFC';
      ctx.font = '600 16px "Noto Sans Devanagari", Manrope, system-ui, -apple-system, sans-serif';
      const topicLines = wrapCanvasLines(ctx, topic, panelW - 92, 2);
      topicLines.forEach((tLine, lineIdx) => {
        ctx.fillText(tLine, panelX + 66, ty + lineIdx * 22);
      });
      ty += topicLines.length > 1 ? 52 : 38;
    });

    ctx.restore();

    ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
    ctx.lineWidth = 1.8;
    drawRoundedRectPath(ctx, panelX, panelY, panelW, panelH, 24);
    ctx.stroke();
  } else {
    // Constellation hub for Lesson, Quiz Pass, and Certificate cards
    const hubX = 995;
    const hubY = 305;
    const drawRing = (r: number, stroke: string) => {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(hubX, hubY, r, 0, Math.PI * 2);
      ctx.stroke();
    };
    drawRing(
      86,
      isEmeraldTheme
        ? 'rgba(74, 222, 128, 0.28)'
        : isGoldTheme
          ? 'rgba(251, 191, 36, 0.34)'
          : 'rgba(56, 189, 248, 0.24)'
    );
    drawRing(140, 'rgba(96, 165, 250, 0.16)');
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
    ctx.strokeStyle = isGoldTheme
      ? 'rgba(251, 191, 36, 0.22)'
      : isEmeraldTheme
        ? 'rgba(74, 222, 128, 0.24)'
        : 'rgba(96, 185, 250, 0.24)';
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
      addGlow(
        nx,
        ny,
        nr * 4.5,
        isGoldTheme ? 'rgba(251, 191, 36, 0.3)' : 'rgba(56, 189, 248, 0.3)',
        'rgba(56, 189, 248, 0)'
      );
      ctx.fillStyle = isGoldTheme ? '#FDE68A' : isEmeraldTheme ? '#86EFAC' : '#BAE6FD';
      ctx.beginPath();
      ctx.arc(nx, ny, nr, 0, Math.PI * 2);
      ctx.fill();
    }

    addGlow(
      hubX,
      hubY,
      82,
      isGoldTheme ? 'rgba(245, 158, 11, 0.26)' : 'rgba(14, 165, 233, 0.26)',
      'rgba(14, 165, 233, 0)'
    );
    ctx.fillStyle = 'rgba(8, 14, 28, 0.9)';
    ctx.beginPath();
    ctx.arc(hubX, hubY, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isGoldTheme
      ? 'rgba(251, 191, 36, 0.7)'
      : isEmeraldTheme
        ? 'rgba(74, 222, 128, 0.65)'
        : 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    drawAiMark(hubX - 18.1 * 1.9, hubY - 15.6 * 1.9, 1.9);
  }

  // Top accent bar
  const topBar = ctx.createLinearGradient(0, 0, width, 0);
  topBar.addColorStop(0, '#2563EB');
  topBar.addColorStop(0.5, isEmeraldTheme ? '#10B981' : isGoldTheme ? '#F59E0B' : '#38BDF8');
  topBar.addColorStop(1, isGoldTheme ? '#38BDF8' : '#8B5CF6');
  ctx.fillStyle = topBar;
  ctx.fillRect(0, 0, width, 6);

  // Subtle inset frame border
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(28, 28, width - 56, height - 56);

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

  // 4. Achievement Kicker & Unboxed Semantic Status Text
  ctx.fillStyle = isEmeraldTheme ? '#4ADE80' : isGoldTheme ? '#FCD34D' : '#38BDF8';
  ctx.font = '700 17px Manrope, system-ui, -apple-system, sans-serif';
  ctx.fillText(payload.kicker, leftX, 202);

  if (payload.kind !== 'lesson' && payload.badgeLabel) {
    ctx.fillStyle = isEmeraldTheme ? '#86EFAC' : isGoldTheme ? '#FDE68A' : '#7DD3FC';
    ctx.font = '700 16px "Noto Sans Devanagari", Manrope, system-ui, -apple-system, sans-serif';
    ctx.fillText(payload.badgeLabel, leftX, 232);
  }

  // 5. Milestone Headline (bold, high contrast, multi-line safe)
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 38px "Noto Sans Devanagari", Manrope, system-ui, -apple-system, sans-serif';
  const titleLines = wrapCanvasLines(ctx, payload.lessonTitle, leftMaxWidth, 3);
  let cursorY = payload.kind === 'lesson' ? 258 : 284;
  for (const line of titleLines) {
    ctx.fillText(line, leftX, cursorY);
    cursorY += 50;
  }

  // 6. Summary / Motivational Subline
  if (payload.summaryExcerpt) {
    ctx.fillStyle = '#CBD5E1';
    ctx.font = '400 21px "Noto Sans Devanagari", Manrope, system-ui, -apple-system, sans-serif';
    const summaryLines = wrapCanvasLines(ctx, payload.summaryExcerpt, leftMaxWidth - 10, 2);
    cursorY += 8;
    for (const line of summaryLines) {
      ctx.fillText(line, leftX, cursorY);
      cursorY += 30;
    }
  }

  // 7. Divider + Bottom Meta
  const lineWidth = hasArtworkPanel ? 610 : 620;
  const lineGrad = ctx.createLinearGradient(leftX, 0, leftX + lineWidth, 0);
  lineGrad.addColorStop(
    0,
    isEmeraldTheme
      ? 'rgba(74, 222, 128, 0.72)'
      : isGoldTheme
        ? 'rgba(251, 191, 36, 0.72)'
        : 'rgba(56, 189, 248, 0.72)'
  );
  lineGrad.addColorStop(1, 'rgba(37, 99, 235, 0.08)');
  ctx.fillStyle = lineGrad;
  ctx.fillRect(leftX, 492, lineWidth, 2);

  ctx.fillStyle = isEmeraldTheme || payload.isModuleCompleted ? '#4ADE80' : '#7DD3FC';
  if (payload.kind === 'certificate' || payload.kind === 'course_complete') {
    ctx.fillStyle = '#FDE68A';
  }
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
