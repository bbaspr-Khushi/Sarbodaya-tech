import { Timestamp } from 'firebase/firestore';
import {
  COURSE_LEVELS,
  CourseLevel,
  CourseModule,
  LessonResource,
  LevelId,
} from '../../data/platformContent';
import { ENRICHED_LESSONS, EnrichedLessonContent } from '../../data/enrichedLessonContent';
import { CONTACT_EMAIL } from '../../data/seoData';

export interface CmsSiteSettings {
  settingId: 'main';
  announcementEnabled: boolean;
  announcementBanner: string;
  heroTagline: string;
  heroHeadline: string;
  heroSubheadline: string;
  heroNepaliLead: string;
  heroImageUrl?: string;
  aboutHeading: string;
  aboutPrimaryText: string;
  aboutSecondaryText: string;
  ctaHeading: string;
  ctaDescription: string;
  contactEmail: string;
  trainingLocationNote: string;
  footerTagline: string;
  aiPlannerEnabled: boolean;
  certificatePortalEnabled: boolean;
  certificatePrintDownloadEnabled: boolean;
  regularCertificateEnabled?: boolean;
  requireAllLessonsCompleted?: boolean;
  requireQuizOrExamPass?: boolean;
  updatedBy?: string;
  updatedAt?: Timestamp;
}

export interface CmsCourseLevelOverride {
  levelId: LevelId;
  code: string;
  nepaliTitle: string;
  englishTitle: string;
  audienceNote?: string;
  shortDescription: string;
  detailedSummary: string;
  formatLabel: string;
  practicalOutcome: string;
  imageUrl?: string;
  isPublished: boolean;
  updatedBy?: string;
  updatedAt?: Timestamp;
}

export interface CmsModuleOverride {
  moduleDocId: string;
  levelId: LevelId;
  moduleIndex: number;
  title: string;
  detail: string;
  summary?: string;
  activityNote?: string;
  videoUrl?: string;
  topics: string[];
  objectives: string[];
  examples: string[];
  resources: LessonResource[];
  isPublished: boolean;
  updatedBy?: string;
  updatedAt?: Timestamp;
}

export interface CmsLessonOverride {
  lessonId: string;
  levelId: LevelId;
  moduleIndex: number;
  title: string;
  videoUrl?: string;
  illustrationUrl?: string;
  illustrationCaption?: string;
  introNepaliText?: string;
  introImportance?: string;
  introRealWorldContext?: string;
  introOpeningScenario?: string;
  objectives: string[];
  detailedNotesMarkdown: string;
  applyTitle?: string;
  applyInstructions?: string;
  nextActivity?: string;
  isPublished: boolean;
  updatedBy?: string;
  updatedAt?: Timestamp;
}

export interface CmsSnapshot {
  siteSettings: CmsSiteSettings | null;
  levelOverrides: Partial<Record<LevelId, CmsCourseLevelOverride>>;
  moduleOverrides: Record<string, CmsModuleOverride>;
  lessonOverrides: Record<string, CmsLessonOverride>;
}

export type MergedEnrichedLesson = EnrichedLessonContent & {
  videoUrl?: string;
};

export const DEFAULT_CMS_SITE_SETTINGS: CmsSiteSettings = {
  settingId: 'main',
  announcementEnabled: false,
  announcementBanner: '',
  heroTagline: 'Sarbodaya Tech · Ai Sikau Learning Platform',
  heroHeadline: 'Learn AI. Understand AI. Apply AI.',
  heroSubheadline: 'Build AI Skills. Transform Learning. Create the Future.',
  heroNepaliLead:
    'AI सिकौँ, बुझौँ र प्रयोग गरौँ — कृत्रिम बुद्धिमत्तालाई बुझौँ, दैनिक जीवनमा प्रयोग गरौँ र भविष्यका अवसरका लागि तयार बनौँ।',
  heroImageUrl: '',
  aboutHeading: 'Ai Sikau के हो?',
  aboutPrimaryText:
    'Ai Sikau Sarbodaya Tech द्वारा सञ्चालित नेपाली-केन्द्रित व्यावहारिक कृत्रिम बुद्धिमत्ता (AI) सिकाइ प्लेटफर्म हो। यसको मुख्य उद्देश्य जटिल प्राविधिक विषयलाई पनि सरल नेपाली व्याख्या, प्रत्यक्ष प्रदर्शन र हातले गरिने अभ्यासमार्फत सबैका लागि सहज र पहुँचयोग्य बनाउनु हो।',
  aboutSecondaryText:
    'धेरैलाई AI केवल कोडिङ जान्ने वा प्राविधिक क्षेत्रका व्यक्तिहरूका लागि मात्र हो कि भन्ने लाग्न सक्छ। तर Ai Sikau ले विद्यार्थी, शिक्षक, उद्यमी र समुदायका हरेक सदस्यलाई सैद्धान्तिक बोझबिनै दैनिक काम, अध्ययन र व्यवसायमा AI को सही र सुरक्षित प्रयोग गर्न सिकाउँछ।',
  ctaHeading: 'आजैबाट AI सिक्ने यात्रा सुरु गरौँ।',
  ctaDescription:
    'आधारभूत साक्षरतादेखि व्यावसायिक उत्पादकत्व र Automation सम्मका कोर्सहरू हेर्नुहोस् र आफ्नो गतिमा सिकाइ अघि बढाउनुहोस्।',
  contactEmail: CONTACT_EMAIL,
  trainingLocationNote: 'Online प्लेटफर्म तथा नेपालभर स्थानीय Offline कार्यशाला',
  footerTagline:
    'Learn AI. Understand AI. Apply AI. — सबैका लागि सरल, जिम्मेवार र व्यावहारिक नेपाली AI शिक्षा प्लेटफर्म।',
  aiPlannerEnabled: true,
  certificatePortalEnabled: true,
  certificatePrintDownloadEnabled: false,
  regularCertificateEnabled: true,
  requireAllLessonsCompleted: true,
  requireQuizOrExamPass: true,
};

export const CMS_HTTPS_URL_REGEX =
  /^https:\/\/[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}([/?#][^\s]*)?$/;

export function isValidCmsHttpsUrl(url: unknown): url is string {
  return (
    typeof url === 'string' &&
    url.length >= 12 &&
    url.length <= 500 &&
    CMS_HTTPS_URL_REGEX.test(url)
  );
}

export function sanitizeOptionalHttpsUrl(raw?: string): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';
  return isValidCmsHttpsUrl(trimmed) ? trimmed : '';
}

export function sanitizeBoundedStringList(
  items: string[] | undefined,
  maxCount: number = 15,
  maxItemLen: number = 300
): string[] {
  if (!Array.isArray(items)) return [];
  return items
    .map((item) => String(item ?? '').trim().slice(0, maxItemLen))
    .filter((item) => item.length > 0)
    .slice(0, maxCount);
}

export function sanitizeModuleResources(
  resources: LessonResource[] | undefined
): LessonResource[] {
  if (!Array.isArray(resources)) return [];
  const validTypes = new Set<NonNullable<LessonResource['type']>>([
    'pdf',
    'guide',
    'reference',
    'video',
  ]);
  const cleaned: LessonResource[] = [];
  for (const res of resources) {
    if (!res || typeof res !== 'object') continue;
    const title = String(res.title ?? '').trim().slice(0, 120);
    const url = String(res.url ?? '').trim();
    if (!title || !isValidCmsHttpsUrl(url)) continue;
    const safeType =
      res.type && validTypes.has(res.type) ? res.type : 'reference';
    cleaned.push({ title, url, type: safeType });
    if (cleaned.length >= 6) break;
  }
  return cleaned;
}

export function makeCmsModuleDocId(levelId: LevelId, moduleIndex: number): string {
  return `${levelId}-m${moduleIndex}`;
}

export function mergeSiteSettingsWithCms(
  override: CmsSiteSettings | null
): CmsSiteSettings {
  if (!override) return DEFAULT_CMS_SITE_SETTINGS;
  return {
    ...DEFAULT_CMS_SITE_SETTINGS,
    ...override,
    certificatePrintDownloadEnabled:
      typeof override.certificatePrintDownloadEnabled === 'boolean'
        ? override.certificatePrintDownloadEnabled
        : DEFAULT_CMS_SITE_SETTINGS.certificatePrintDownloadEnabled,
    regularCertificateEnabled:
      typeof override.regularCertificateEnabled === 'boolean'
        ? override.regularCertificateEnabled
        : DEFAULT_CMS_SITE_SETTINGS.regularCertificateEnabled,
    requireAllLessonsCompleted:
      typeof override.requireAllLessonsCompleted === 'boolean'
        ? override.requireAllLessonsCompleted
        : DEFAULT_CMS_SITE_SETTINGS.requireAllLessonsCompleted,
    requireQuizOrExamPass:
      typeof override.requireQuizOrExamPass === 'boolean'
        ? override.requireQuizOrExamPass
        : DEFAULT_CMS_SITE_SETTINGS.requireQuizOrExamPass,
    heroImageUrl: sanitizeOptionalHttpsUrl(override.heroImageUrl),
  };
}

export function mergeCourseLevelsWithCms(
  snapshot: Pick<CmsSnapshot, 'levelOverrides' | 'moduleOverrides'>,
  includeUnpublished: boolean = false
): CourseLevel[] {
  return COURSE_LEVELS.map((baseLevel) => {
    const lvlOverride = snapshot.levelOverrides[baseLevel.id];
    const applyLevelOverride =
      lvlOverride && (includeUnpublished || lvlOverride.isPublished);

    const baseModules = baseLevel.modules.map((mod, idx): CourseModule => {
      const docId = makeCmsModuleDocId(baseLevel.id, idx);
      const modOverride = snapshot.moduleOverrides[docId];
      if (!modOverride || (!includeUnpublished && !modOverride.isPublished)) {
        return mod;
      }
      return {
        ...mod,
        title: modOverride.title || mod.title,
        detail: modOverride.detail || mod.detail,
        summary: modOverride.summary?.trim() || mod.summary,
        activityNote: modOverride.activityNote?.trim() || mod.activityNote,
        videoUrl: sanitizeOptionalHttpsUrl(modOverride.videoUrl) || undefined,
        topics:
          modOverride.topics.length > 0 ? modOverride.topics : mod.topics,
        objectives:
          modOverride.objectives.length > 0
            ? modOverride.objectives
            : mod.objectives,
        examples:
          modOverride.examples.length > 0 ? modOverride.examples : mod.examples,
        resources:
          modOverride.resources.length > 0
            ? modOverride.resources
            : mod.resources,
      };
    });

    // Append any newly added custom modules created in CMS beyond bundled length
    const extraModules = Object.values(snapshot.moduleOverrides)
      .filter(
        (m) =>
          m.levelId === baseLevel.id &&
          m.moduleIndex >= baseLevel.modules.length &&
          (includeUnpublished || m.isPublished)
      )
      .sort((a, b) => a.moduleIndex - b.moduleIndex)
      .map(
        (m): CourseModule => ({
          title: m.title,
          detail: m.detail,
          ...(m.summary ? { summary: m.summary } : {}),
          ...(m.activityNote ? { activityNote: m.activityNote } : {}),
          ...(sanitizeOptionalHttpsUrl(m.videoUrl)
            ? { videoUrl: sanitizeOptionalHttpsUrl(m.videoUrl) }
            : {}),
          ...(m.topics.length > 0 ? { topics: m.topics } : {}),
          ...(m.objectives.length > 0 ? { objectives: m.objectives } : {}),
          ...(m.examples.length > 0 ? { examples: m.examples } : {}),
          ...(m.resources.length > 0 ? { resources: m.resources } : {}),
        })
      );

    const mergedModules = [...baseModules, ...extraModules];

    return {
      ...baseLevel,
      code: applyLevelOverride ? lvlOverride.code : baseLevel.code,
      nepaliTitle: applyLevelOverride
        ? lvlOverride.nepaliTitle
        : baseLevel.nepaliTitle,
      englishTitle: applyLevelOverride
        ? lvlOverride.englishTitle
        : baseLevel.englishTitle,
      audienceNote: applyLevelOverride
        ? lvlOverride.audienceNote?.trim() || undefined
        : baseLevel.audienceNote,
      shortDescription: applyLevelOverride
        ? lvlOverride.shortDescription
        : baseLevel.shortDescription,
      detailedSummary: applyLevelOverride
        ? lvlOverride.detailedSummary
        : baseLevel.detailedSummary,
      formatLabel: applyLevelOverride
        ? lvlOverride.formatLabel
        : baseLevel.formatLabel,
      practicalOutcome: applyLevelOverride
        ? lvlOverride.practicalOutcome
        : baseLevel.practicalOutcome,
      imagePath:
        applyLevelOverride && isValidCmsHttpsUrl(lvlOverride.imageUrl)
          ? lvlOverride.imageUrl
          : baseLevel.imagePath,
      modules: mergedModules,
    };
  });
}

export function mergeEnrichedLessonsWithCms(
  lessonOverrides: Record<string, CmsLessonOverride>,
  mergedLevels: CourseLevel[],
  includeUnpublished: boolean = false
): Record<string, MergedEnrichedLesson> {
  const merged: Record<string, MergedEnrichedLesson> = { ...ENRICHED_LESSONS };

  for (const override of Object.values(lessonOverrides)) {
    if (!includeUnpublished && !override.isPublished) continue;

    const existing = merged[override.lessonId];
    const parentLevel =
      mergedLevels.find((l) => l.id === override.levelId) ?? mergedLevels[0];
    const safeVideo = sanitizeOptionalHttpsUrl(override.videoUrl);
    const safeIllustration = sanitizeOptionalHttpsUrl(override.illustrationUrl);

    if (existing) {
      merged[override.lessonId] = {
        ...existing,
        title: override.title || existing.title,
        ...(safeVideo ? { videoUrl: safeVideo } : {}),
        illustrationUrl: safeIllustration || existing.illustrationUrl,
        illustrationCaption:
          override.illustrationCaption?.trim() || existing.illustrationCaption,
        introduction: {
          nepaliText:
            override.introNepaliText?.trim() || existing.introduction.nepaliText,
          importance:
            override.introImportance?.trim() || existing.introduction.importance,
          realWorldContext:
            override.introRealWorldContext?.trim() ||
            existing.introduction.realWorldContext,
          openingScenario:
            override.introOpeningScenario?.trim() ||
            existing.introduction.openingScenario,
        },
        objectives:
          override.objectives.length > 0
            ? override.objectives
            : existing.objectives,
        detailedNotesMarkdown:
          override.detailedNotesMarkdown?.trim()
            ? override.detailedNotesMarkdown
            : existing.detailedNotesMarkdown,
        applyTask: {
          ...existing.applyTask,
          title: override.applyTitle?.trim() || existing.applyTask.title,
          instructions:
            override.applyInstructions?.trim() ||
            existing.applyTask.instructions,
        },
        furtherLearning: {
          ...existing.furtherLearning,
          nextActivity:
            override.nextActivity?.trim() ||
            existing.furtherLearning.nextActivity,
        },
      };
    } else {
      merged[override.lessonId] = {
        lessonId: override.lessonId,
        levelId: override.levelId,
        moduleIndex: override.moduleIndex,
        lessonIndex: 0,
        title: override.title,
        ...(safeVideo ? { videoUrl: safeVideo } : {}),
        illustrationUrl: safeIllustration || parentLevel.imagePath,
        illustrationCaption:
          override.illustrationCaption?.trim() || override.title,
        introduction: {
          nepaliText:
            override.introNepaliText?.trim() || parentLevel.detailedSummary,
          importance: override.introImportance?.trim() || '',
          realWorldContext: override.introRealWorldContext?.trim() || '',
          openingScenario: override.introOpeningScenario?.trim() || '',
        },
        objectives: override.objectives,
        detailedNotesMarkdown: override.detailedNotesMarkdown || '',
        examples: [],
        practicalDemonstrations: [],
        stepByStepGuide: [],
        caseStudies: [],
        commonMistakes: [],
        assessmentQuestions: [],
        applyTask: {
          title: override.applyTitle?.trim() || 'व्यावहारिक अभ्यास कार्य',
          instructions:
            override.applyInstructions?.trim() ||
            'यस पाठमा सिकेको अवधारणालाई आफ्नै काम वा अध्ययनमा लागू गरी छोटो सारांश लेख्नुहोस्।',
          expectedOutput: 'व्यावहारिक उपयोगको स्पष्ट विवरण',
          completionCriteria: ['पाठको मूल सीप अभ्यास गरिएको'],
          selfReviewChecklist: ['तथ्य जाँच र गोपनीयता पालन गरिएको'],
        },
        revisionSummary: [],
        furtherLearning: {
          resources: [],
          nextActivity: override.nextActivity?.trim() || '',
        },
      };
    }
  }

  return merged;
}
