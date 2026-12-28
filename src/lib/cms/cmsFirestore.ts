import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { db } from '../firebase';
import { handleFirestoreError, OperationType } from '../firestoreError';
import { BLUEPRINT_LIMITS, LevelId } from '../../data/platformContent';
import { ContactInquiryRecord } from '../../contexts/AuthContext';
import {
  CmsCourseLevelOverride,
  CmsLessonOverride,
  CmsModuleOverride,
  CmsSiteSettings,
  CmsSnapshot,
  isValidCmsHttpsUrl,
  makeCmsModuleDocId,
  sanitizeBoundedStringList,
  sanitizeModuleResources,
  sanitizeOptionalHttpsUrl,
} from './cmsTypes';
import { SiteSettingsAvailabilityStatus } from '../exam/certificateEligibility';

export interface DetailedCmsSnapshotResult {
  snapshot: CmsSnapshot;
  siteSettingsStatus: SiteSettingsAvailabilityStatus;
}

export const EMPTY_CMS_SNAPSHOT: CmsSnapshot = {
  siteSettings: null,
  levelOverrides: {},
  moduleOverrides: {},
  lessonOverrides: {},
};

function isPermissionDeniedError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const code = (error as { code?: string }).code;
  return (
    code === 'permission-denied' ||
    error.message.includes('Missing or insufficient permissions') ||
    error.message.includes('permission-denied')
  );
}

/**
 * Loads live CMS overrides once on startup or refresh.
 * Silently preserves static defaults when offline or if collections have no overrides yet.
 */
export async function loadCmsSnapshotDetailed(
  includeUnpublished: boolean
): Promise<DetailedCmsSnapshotResult> {
  const siteRef = doc(db, 'cmsSiteSettings', 'main');
  const levelsQuery = includeUnpublished
    ? query(collection(db, 'cmsCourseLevels'), limit(10))
    : query(collection(db, 'cmsCourseLevels'), where('isPublished', '==', true), limit(10));
  const modulesQuery = includeUnpublished
    ? query(collection(db, 'cmsModules'), limit(50))
    : query(collection(db, 'cmsModules'), where('isPublished', '==', true), limit(50));
  const lessonsQuery = includeUnpublished
    ? query(collection(db, 'cmsLessons'), limit(100))
    : query(collection(db, 'cmsLessons'), where('isPublished', '==', true), limit(100));

  const [siteResult, levelsResult, modulesResult, lessonsResult] = await Promise.allSettled([
    getDoc(siteRef),
    getDocs(levelsQuery),
    getDocs(modulesQuery),
    getDocs(lessonsQuery),
  ]);

  let siteSettings: CmsSiteSettings | null = null;
  let siteSettingsStatus: SiteSettingsAvailabilityStatus = 'unavailable';
  if (siteResult.status === 'fulfilled') {
    if (siteResult.value.exists()) {
      siteSettings = siteResult.value.data() as CmsSiteSettings;
      siteSettingsStatus = 'loaded';
    } else {
      siteSettingsStatus = 'missing';
    }
  } else {
    siteSettingsStatus = 'unavailable';
  }

  const levelOverrides: Partial<Record<LevelId, CmsCourseLevelOverride>> = {};
  if (levelsResult.status === 'fulfilled') {
    levelsResult.value.forEach((docSnap) => {
      const data = docSnap.data() as CmsCourseLevelOverride;
      if (
        data.levelId === 'basic' ||
        data.levelId === 'intermediate' ||
        data.levelId === 'advanced'
      ) {
        levelOverrides[data.levelId] = data;
      }
    });
  }

  const moduleOverrides: Record<string, CmsModuleOverride> = {};
  if (modulesResult.status === 'fulfilled') {
    modulesResult.value.forEach((docSnap) => {
      const data = docSnap.data() as CmsModuleOverride;
      moduleOverrides[docSnap.id] = {
        ...data,
        moduleDocId: data.moduleDocId || docSnap.id,
        topics: Array.isArray(data.topics) ? data.topics : [],
        objectives: Array.isArray(data.objectives) ? data.objectives : [],
        examples: Array.isArray(data.examples) ? data.examples : [],
        resources: Array.isArray(data.resources) ? data.resources : [],
      };
    });
  }

  const lessonOverrides: Record<string, CmsLessonOverride> = {};
  if (lessonsResult.status === 'fulfilled') {
    lessonsResult.value.forEach((docSnap) => {
      const data = docSnap.data() as CmsLessonOverride;
      lessonOverrides[docSnap.id] = {
        ...data,
        lessonId: data.lessonId || docSnap.id,
        objectives: Array.isArray(data.objectives) ? data.objectives : [],
      };
    });
  }

  return {
    snapshot: {
      siteSettings,
      levelOverrides,
      moduleOverrides,
      lessonOverrides,
    },
    siteSettingsStatus,
  };
}

export async function loadCmsSnapshot(includeUnpublished: boolean): Promise<CmsSnapshot> {
  const { snapshot } = await loadCmsSnapshotDetailed(includeUnpublished);
  return snapshot;
}

function assertValidAdminUid(uid: string): void {
  if (!BLUEPRINT_LIMITS.VALID_ID_PATTERN.test(uid)) {
    throw new Error('अमान्य प्रशासक पहिचान।');
  }
}

export async function saveCmsSiteSettings(
  uid: string,
  input: CmsSiteSettings
): Promise<void> {
  assertValidAdminUid(uid);
  const path = 'cmsSiteSettings/main';

  const heroTagline = input.heroTagline.trim().slice(0, 120);
  const heroHeadline = input.heroHeadline.trim().slice(0, 160);
  const heroSubheadline = input.heroSubheadline.trim().slice(0, 240);
  const heroNepaliLead = input.heroNepaliLead.trim().slice(0, 400);
  const aboutHeading = input.aboutHeading.trim().slice(0, 120);
  const aboutPrimaryText = input.aboutPrimaryText.trim().slice(0, 800);
  const aboutSecondaryText = input.aboutSecondaryText.trim().slice(0, 800);
  const ctaHeading = input.ctaHeading.trim().slice(0, 160);
  const ctaDescription = input.ctaDescription.trim().slice(0, 400);
  const contactEmail = input.contactEmail.trim().slice(0, 120);
  const trainingLocationNote = input.trainingLocationNote.trim().slice(0, 200);
  const footerTagline = input.footerTagline.trim().slice(0, 240);

  if (
    !heroTagline ||
    !heroHeadline ||
    !heroSubheadline ||
    !heroNepaliLead ||
    !aboutHeading ||
    !aboutPrimaryText ||
    !aboutSecondaryText ||
    !ctaHeading ||
    !ctaDescription ||
    contactEmail.length < 5 ||
    !trainingLocationNote ||
    !footerTagline
  ) {
    throw new Error('कृपया सबै आवश्यक साइट सेटिङ क्षेत्रहरू भर्नुहोस्।');
  }

  const rawHeroUrl = (input.heroImageUrl ?? '').trim();
  if (rawHeroUrl && !isValidCmsHttpsUrl(rawHeroUrl)) {
    throw new Error('Hero छवि URL मान्य HTTPS (https://...) ठेगानामा हुनुपर्छ।');
  }

  const payload: Record<string, unknown> = {
    settingId: 'main',
    announcementEnabled: Boolean(input.announcementEnabled),
    announcementBanner: input.announcementBanner.trim().slice(0, 300),
    heroTagline,
    heroHeadline,
    heroSubheadline,
    heroNepaliLead,
    aboutHeading,
    aboutPrimaryText,
    aboutSecondaryText,
    ctaHeading,
    ctaDescription,
    contactEmail,
    trainingLocationNote,
    footerTagline,
    aiPlannerEnabled: Boolean(input.aiPlannerEnabled),
    certificatePortalEnabled: Boolean(input.certificatePortalEnabled),
    certificatePrintDownloadEnabled: Boolean(input.certificatePrintDownloadEnabled),
    regularCertificateEnabled:
      typeof input.regularCertificateEnabled === 'boolean'
        ? input.regularCertificateEnabled
        : true,
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  };

  if (rawHeroUrl) {
    payload.heroImageUrl = sanitizeOptionalHttpsUrl(rawHeroUrl);
  }

  try {
    await setDoc(doc(db, 'cmsSiteSettings', 'main'), payload);
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
    throw error;
  }
}

export async function resetCmsSiteSettings(): Promise<void> {
  const path = 'cmsSiteSettings/main';
  try {
    await deleteDoc(doc(db, 'cmsSiteSettings', 'main'));
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
    throw error;
  }
}

export async function saveCmsCourseLevel(
  uid: string,
  input: CmsCourseLevelOverride
): Promise<void> {
  assertValidAdminUid(uid);
  const path = `cmsCourseLevels/${input.levelId}`;

  const code = input.code.trim().slice(0, 32);
  const nepaliTitle = input.nepaliTitle.trim().slice(0, 160);
  const englishTitle = input.englishTitle.trim().slice(0, 160);
  const shortDescription = input.shortDescription.trim().slice(0, 500);
  const detailedSummary = input.detailedSummary.trim().slice(0, 1000);
  const formatLabel = input.formatLabel.trim().slice(0, 120);
  const practicalOutcome = input.practicalOutcome.trim().slice(0, 500);

  if (
    !code ||
    nepaliTitle.length < 2 ||
    englishTitle.length < 2 ||
    shortDescription.length < 2 ||
    detailedSummary.length < 2 ||
    !formatLabel ||
    practicalOutcome.length < 2
  ) {
    throw new Error('कृपया तहको शीर्षक, सारांश र नतिजा पूर्ण रूपमा भर्नुहोस्।');
  }

  const rawImageUrl = (input.imageUrl ?? '').trim();
  if (rawImageUrl && !isValidCmsHttpsUrl(rawImageUrl)) {
    throw new Error('कोर्स कभर छवि URL मान्य HTTPS (https://...) ठेगानामा हुनुपर्छ।');
  }

  const payload: Record<string, unknown> = {
    levelId: input.levelId,
    code,
    nepaliTitle,
    englishTitle,
    shortDescription,
    detailedSummary,
    formatLabel,
    practicalOutcome,
    isPublished: Boolean(input.isPublished),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  };

  const trimmedAudienceNote = (input.audienceNote ?? '').trim().slice(0, 240);
  if (trimmedAudienceNote) {
    payload.audienceNote = trimmedAudienceNote;
  }
  if (rawImageUrl) {
    payload.imageUrl = rawImageUrl;
  }

  try {
    await setDoc(doc(db, 'cmsCourseLevels', input.levelId), payload);
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
    throw error;
  }
}

export async function resetCmsCourseLevel(levelId: LevelId): Promise<void> {
  const path = `cmsCourseLevels/${levelId}`;
  try {
    await deleteDoc(doc(db, 'cmsCourseLevels', levelId));
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
    throw error;
  }
}

export async function saveCmsModule(
  uid: string,
  input: CmsModuleOverride
): Promise<void> {
  assertValidAdminUid(uid);
  const moduleDocId = makeCmsModuleDocId(input.levelId, input.moduleIndex);
  const path = `cmsModules/${moduleDocId}`;

  if (!Number.isInteger(input.moduleIndex) || input.moduleIndex < 0 || input.moduleIndex > 19) {
    throw new Error('मोड्युल क्रम संख्या ० देखि १९ भित्र हुनुपर्छ।');
  }

  const title = input.title.trim().slice(0, 160);
  const detail = input.detail.trim().slice(0, 500);
  if (title.length < 2 || detail.length < 2) {
    throw new Error('मोड्युल शीर्षक र विवरण कम्तीमा २ अक्षरको हुनुपर्छ।');
  }

  const rawVideoUrl = (input.videoUrl ?? '').trim();
  if (rawVideoUrl && !isValidCmsHttpsUrl(rawVideoUrl)) {
    throw new Error('भिडियो लिङ्क मान्य HTTPS URL (जस्तै https://youtube.com/...) हुनुपर्छ।');
  }

  for (const res of input.resources ?? []) {
    const t = String(res.title ?? '').trim();
    const u = String(res.url ?? '').trim();
    if ((t && !isValidCmsHttpsUrl(u)) || (u && !t)) {
      throw new Error('प्रत्येक बाह्य स्रोतमा शीर्षक र मान्य HTTPS URL दुवै हुनुपर्छ।');
    }
  }

  const payload: Record<string, unknown> = {
    moduleDocId,
    levelId: input.levelId,
    moduleIndex: input.moduleIndex,
    title,
    detail,
    topics: sanitizeBoundedStringList(input.topics, 15, 300),
    objectives: sanitizeBoundedStringList(input.objectives, 15, 300),
    examples: sanitizeBoundedStringList(input.examples, 15, 300),
    resources: sanitizeModuleResources(input.resources),
    isPublished: Boolean(input.isPublished),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  };

  const summary = (input.summary ?? '').trim().slice(0, 800);
  const activityNote = (input.activityNote ?? '').trim().slice(0, 400);
  if (summary) payload.summary = summary;
  if (activityNote) payload.activityNote = activityNote;
  if (rawVideoUrl) payload.videoUrl = rawVideoUrl;

  try {
    await setDoc(doc(db, 'cmsModules', moduleDocId), payload);
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
    throw error;
  }
}

export async function resetCmsModule(
  levelId: LevelId,
  moduleIndex: number
): Promise<void> {
  const moduleDocId = makeCmsModuleDocId(levelId, moduleIndex);
  const path = `cmsModules/${moduleDocId}`;
  try {
    await deleteDoc(doc(db, 'cmsModules', moduleDocId));
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
    throw error;
  }
}

export async function saveCmsLesson(
  uid: string,
  input: CmsLessonOverride
): Promise<void> {
  assertValidAdminUid(uid);
  const lessonId = input.lessonId.trim();
  if (!BLUEPRINT_LIMITS.VALID_ID_PATTERN.test(lessonId) || lessonId.length > 64) {
    throw new Error('पाठ ID अमान्य ढाँचामा छ।');
  }
  const path = `cmsLessons/${lessonId}`;

  const title = input.title.trim().slice(0, 160);
  if (title.length < 2) {
    throw new Error('पाठ शीर्षक कम्तीमा २ अक्षरको हुनुपर्छ।');
  }

  const rawVideoUrl = (input.videoUrl ?? '').trim();
  if (rawVideoUrl && !isValidCmsHttpsUrl(rawVideoUrl)) {
    throw new Error('पाठ भिडियो लिङ्क मान्य HTTPS URL (https://...) हुनुपर्छ।');
  }

  const rawIllustrationUrl = (input.illustrationUrl ?? '').trim();
  if (rawIllustrationUrl && !isValidCmsHttpsUrl(rawIllustrationUrl)) {
    throw new Error('पाठ चित्र URL मान्य HTTPS ठेगाना हुनुपर्छ।');
  }

  const payload: Record<string, unknown> = {
    lessonId,
    levelId: input.levelId,
    moduleIndex: input.moduleIndex,
    title,
    objectives: sanitizeBoundedStringList(input.objectives, 15, 300),
    detailedNotesMarkdown: (input.detailedNotesMarkdown ?? '').slice(0, 15000),
    isPublished: Boolean(input.isPublished),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  };

  if (rawVideoUrl) payload.videoUrl = rawVideoUrl;
  if (rawIllustrationUrl) payload.illustrationUrl = rawIllustrationUrl;

  const optionalStrings: Array<[keyof CmsLessonOverride, number]> = [
    ['illustrationCaption', 300],
    ['introNepaliText', 1500],
    ['introImportance', 800],
    ['introRealWorldContext', 800],
    ['introOpeningScenario', 800],
    ['applyTitle', 200],
    ['applyInstructions', 1500],
    ['nextActivity', 300],
  ];

  for (const [key, maxLen] of optionalStrings) {
    const val = String(input[key] ?? '').trim().slice(0, maxLen);
    if (val) {
      payload[key] = val;
    }
  }

  try {
    await setDoc(doc(db, 'cmsLessons', lessonId), payload);
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
    throw error;
  }
}

export async function resetCmsLesson(lessonId: string): Promise<void> {
  const path = `cmsLessons/${lessonId}`;
  try {
    await deleteDoc(doc(db, 'cmsLessons', lessonId));
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
    throw error;
  }
}

export async function loadAdminContactInquiries(): Promise<ContactInquiryRecord[]> {
  const path = 'contactInquiries';
  try {
    const snap = await getDocs(query(collection(db, path), limit(150)));
    return snap.docs
      .map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ContactInquiryRecord, 'id'>),
      }))
      .sort(
        (a, b) =>
          (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0)
      );
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
    throw error;
  }
}
