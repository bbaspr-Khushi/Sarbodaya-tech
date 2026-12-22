import {
  BLUEPRINT_LIMITS,
  CourseLevel,
  CourseModule,
  LessonResource,
  LevelId,
  MethodStepId,
} from '../../data/platformContent';
import {
  findLessonLocation,
  getCurriculumLevelMap,
  getCurriculumModuleMap,
  isValidLessonInModule,
  METHOD_STAGE_ORDER,
} from './curriculumMap';
import {
  APPLY_SUMMARY_MAX_CHARS,
  APPLY_SUMMARY_MIN_NON_WHITESPACE_CHARS,
  getNonWhitespaceLength,
  LevelProgressSummary,
  ModuleProgressSummary,
  PersistedLearnerResumeRecord,
  PersistedModuleProgressRecord,
  StageStatus,
} from './progressEngine';
import {
  LearningProgressRepository,
  localProgressRepository,
  StageActionOutcome,
} from './progressRepository';

export const STAGE_STATUS_LABELS: Record<StageStatus, string> = {
  completed: 'पूरा भयो',
  in_progress: 'प्रक्रियामा',
  not_started: 'सुरु नभएको',
};

export type ModuleWatchMode =
  | 'media_online'
  | 'media_offline_blocked'
  | 'offline_workshop_demo';

export interface ModuleWatchAvailability {
  hasVideo: boolean;
  hasResources: boolean;
  hasMedia: boolean;
  watchOfflineVideoBlocked: boolean;
  mode: ModuleWatchMode;
}

function isValidHttpsUrl(rawUrl?: string): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function getModuleWatchAvailability(
  mod: Pick<CourseModule, 'videoUrl' | 'resources'> | undefined,
  isOnline: boolean
): ModuleWatchAvailability {
  const hasVideo = isValidHttpsUrl(mod?.videoUrl);
  const hasResources = Boolean(
    mod?.resources && mod.resources.some((res: LessonResource) => isValidHttpsUrl(res.url))
  );
  const hasMedia = hasVideo || hasResources;
  const watchOfflineVideoBlocked = hasVideo && !isOnline;

  const mode: ModuleWatchMode = !hasMedia
    ? 'offline_workshop_demo'
    : watchOfflineVideoBlocked
      ? 'media_offline_blocked'
      : 'media_online';

  return {
    hasVideo,
    hasResources,
    hasMedia,
    watchOfflineVideoBlocked,
    mode,
  };
}

export function buildWatchBlockedMapForLevel(
  level: CourseLevel,
  isOnline: boolean
): Partial<Record<number, boolean>> {
  const map: Partial<Record<number, boolean>> = {};
  level.modules.forEach((mod, idx) => {
    const avail = getModuleWatchAvailability(mod, isOnline);
    if (avail.watchOfflineVideoBlocked) {
      map[idx] = true;
    }
  });
  return map;
}

export type ApplyValidationErrorCode =
  | 'empty'
  | 'too_short'
  | 'too_long'
  | 'checklist_required'
  | 'capstone_review_required';

export interface ApplyValidationResult {
  valid: boolean;
  errorCode: ApplyValidationErrorCode | null;
  errorMessage: string | null;
  nonWhitespaceLength: number;
  trimmedSummary: string;
}

export function validateApplyFormInput(input: {
  summary: string;
  checklistDone: boolean;
  isCapstoneModule: boolean;
  capstoneReviewConfirmed: boolean;
}): ApplyValidationResult {
  const rawSummary = typeof input.summary === 'string' ? input.summary : '';
  const trimmedSummary = rawSummary.trim();
  const nonWhitespaceLength = getNonWhitespaceLength(trimmedSummary);

  if (nonWhitespaceLength === 0) {
    return {
      valid: false,
      errorCode: 'empty',
      errorMessage:
        'कृपया खाली स्थान मात्र होइन, यस मोड्युलबाट सिकेको व्यावहारिक प्रयोग वा प्रतिबिम्ब लेख्नुहोस्।',
      nonWhitespaceLength,
      trimmedSummary,
    };
  }

  if (trimmedSummary.length > APPLY_SUMMARY_MAX_CHARS) {
    return {
      valid: false,
      errorCode: 'too_long',
      errorMessage: `Apply प्रतिबिम्ब अधिकतम ${APPLY_SUMMARY_MAX_CHARS} अक्षरभित्र हुनुपर्छ।`,
      nonWhitespaceLength,
      trimmedSummary,
    };
  }

  if (nonWhitespaceLength < APPLY_SUMMARY_MIN_NON_WHITESPACE_CHARS) {
    return {
      valid: false,
      errorCode: 'too_short',
      errorMessage: `कम्तीमा ${APPLY_SUMMARY_MIN_NON_WHITESPACE_CHARS} अक्षर (खाली स्थान बाहेक) लेख्न आवश्यक छ — हाल ${nonWhitespaceLength}/${APPLY_SUMMARY_MIN_NON_WHITESPACE_CHARS} अक्षर पुगेको छ।`,
      nonWhitespaceLength,
      trimmedSummary,
    };
  }

  if (!input.checklistDone) {
    return {
      valid: false,
      errorCode: 'checklist_required',
      errorMessage:
        'बुझाउनु अघि स्व-जाँच (Self-Check) बाकसमा अनिवार्य रूपमा चिन्ह लगाउनुहोस्।',
      nonWhitespaceLength,
      trimmedSummary,
    };
  }

  if (input.isCapstoneModule && !input.capstoneReviewConfirmed) {
    return {
      valid: false,
      errorCode: 'capstone_review_required',
      errorMessage:
        'Advanced Module 08 Capstone पूरा गर्न मानवीय समीक्षा (Human Review) चेकलिस्ट अनिवार्य रूपमा पुष्टि गर्नुहोस्।',
      nonWhitespaceLength,
      trimmedSummary,
    };
  }

  return {
    valid: true,
    errorCode: null,
    errorMessage: null,
    nonWhitespaceLength,
    trimmedSummary,
  };
}

export interface ModuleApplyPrompt {
  heading: string;
  instruction: string;
  placeholder: string;
  checklistLabel: string;
  capstoneReviewLabel?: string;
}

export function getModuleApplyPrompt(
  level: CourseLevel,
  moduleIndex: number,
  mod: CourseModule
): ModuleApplyPrompt {
  const modMap = getCurriculumModuleMap(level.id, moduleIndex);
  const isCapstone = Boolean(modMap?.isCapstoneModule && level.capstone);

  if (isCapstone && level.capstone) {
    return {
      heading: `मोड्युल ०${moduleIndex + 1} Capstone प्रतिबिम्ब — ${mod.title}`,
      instruction: `तपाईँले "${level.capstone.exampleTitle}" अन्तर्गत तयार पार्नुभएको शिक्षण सहायक वा कार्यप्रवाह कक्षामा कसरी प्रयोग गर्नुहुन्छ र मानवीय समीक्षामा के-कस्ता कुरा जाँच्नुभयो भन्ने स्पष्ट विवरण (कम्तीमा २५ अक्षर) लेख्नुहोस्।`,
      placeholder:
        'उदाहरण: मैले कक्षा ८ विज्ञानको पाठ योजना र प्रश्न बैंक मस्यौदा तयार गरी तथ्य, भाषा र विद्यार्थी स्तर शिक्षक समीक्षाबाट प्रमाणित गरेँ...',
      checklistLabel:
        'मैले माथिको Capstone सामग्री आफैँ अभ्यास गरी वास्तविक शैक्षिक प्रयोग योजना स्पष्ट रूपमा लेखेको छु।',
      capstoneReviewLabel:
        'मैले Capstone परियोजनाका सबै Deliverables तयार पारेको छु र मानवीय/शिक्षक समीक्षा (Human Review) अनिवार्य हुने नियम पुष्टि गर्दछु।',
    };
  }

  return {
    heading: `मोड्युल ०${moduleIndex + 1} व्यावहारिक प्रयोग (Apply) — ${mod.title}`,
    instruction: `"${mod.title}" (${mod.detail}) बाट सिकेको सीपलाई आफ्नो अध्ययन, शिक्षण वा दैनिक काममा कसरी लागू गर्नुभयो वा लागू गर्ने योजना बनाउनुभयो? कम्तीमा २५ अक्षर (खाली स्थान बाहेक) मा वास्तविक उदाहरणसहित लेख्नुहोस्।`,
    placeholder:
      'उदाहरण: मैले आज सिकेको तरिका प्रयोग गरी मेरो कक्षा/कामको एउटा वास्तविक कार्यका लागि स्पष्ट Prompt र जाँच चेकलिस्ट तयार पारेँ...',
    checklistLabel:
      'मैले यस मोड्युलको अवधारणा व्यावहारिक रूपमा प्रयोग गरी तथ्य जाँच र नैतिक सावधानीसहित आफ्नै शब्दमा लेखेको छु।',
  };
}

export interface ResolvedCourseLocation {
  lessonIndex: number;
  moduleIndex: number;
  stageId: MethodStepId;
  resumedFromSaved: boolean;
}

export function buildCourseHash(
  levelId: LevelId,
  lessonId?: string,
  stageId?: MethodStepId
): string {
  if (lessonId && stageId && METHOD_STAGE_ORDER.includes(stageId)) {
    return `#course/${levelId}/${lessonId}/${stageId}`;
  }
  if (lessonId) {
    return `#course/${levelId}/${lessonId}`;
  }
  return `#course/${levelId}`;
}

export function buildQuizHash(
  levelId: LevelId,
  moduleIndex?: number,
  lessonId?: string
): string {
  if (typeof moduleIndex === 'number' && Number.isInteger(moduleIndex) && moduleIndex >= 0) {
    if (lessonId) {
      return `#quiz/${levelId}/${moduleIndex}/${lessonId}`;
    }
    return `#quiz/${levelId}/${moduleIndex}`;
  }
  return `#quiz/${levelId}`;
}

export function resolveQuizReturnTarget(params: {
  levelId: LevelId;
  moduleIndex?: number;
  lessonId?: string;
  savedResume?: PersistedLearnerResumeRecord | null;
}): { levelId: LevelId; lessonId?: string; stageId: MethodStepId } {
  const { levelId, moduleIndex, lessonId, savedResume } = params;
  const levelMap = getCurriculumLevelMap(levelId);
  const validModuleIndex =
    typeof moduleIndex === 'number' &&
    Number.isInteger(moduleIndex) &&
    moduleIndex >= 0 &&
    moduleIndex < levelMap.modules.length
      ? moduleIndex
      : undefined;

  if (lessonId) {
    if (validModuleIndex !== undefined) {
      if (isValidLessonInModule(levelId, validModuleIndex, lessonId)) {
        return { levelId, lessonId, stageId: 'test' };
      }
    } else {
      const loc = findLessonLocation(lessonId);
      if (loc && loc.levelId === levelId) {
        return { levelId, lessonId, stageId: 'test' };
      }
    }
  }

  if (validModuleIndex !== undefined) {
    const modMap = levelMap.modules[validModuleIndex];
    if (
      savedResume &&
      savedResume.levelId === levelId &&
      savedResume.lastModuleIndex === validModuleIndex &&
      modMap?.lessonIds.includes(savedResume.lastLessonId)
    ) {
      return { levelId, lessonId: savedResume.lastLessonId, stageId: 'test' };
    }
    return { levelId, lessonId: modMap?.lessonIds[0], stageId: 'test' };
  }

  if (savedResume && savedResume.levelId === levelId) {
    const loc = findLessonLocation(savedResume.lastLessonId);
    if (loc && loc.levelId === levelId) {
      return { levelId, lessonId: savedResume.lastLessonId, stageId: 'test' };
    }
  }

  return { levelId, lessonId: levelMap.modules[0]?.lessonIds[0], stageId: 'test' };
}

export function resolveInitialCourseLocation(params: {
  initialLessonId?: string;
  initialStageId?: MethodStepId;
  savedResume: PersistedLearnerResumeRecord | null;
  lessons: ReadonlyArray<{ id: string; moduleIndex: number; globalIndex: number }>;
}): ResolvedCourseLocation {
  const { initialLessonId, initialStageId, savedResume, lessons } = params;

  if (initialLessonId) {
    const found = lessons.find((item) => item.id === initialLessonId);
    if (found) {
      const hasValidExplicitStage = Boolean(
        initialStageId && METHOD_STAGE_ORDER.includes(initialStageId)
      );
      const matchingSavedStage =
        savedResume &&
        savedResume.lastLessonId === found.id &&
        savedResume.lastModuleIndex === found.moduleIndex &&
        METHOD_STAGE_ORDER.includes(savedResume.lastStageId)
          ? savedResume.lastStageId
          : undefined;
      const targetStage = hasValidExplicitStage
        ? initialStageId!
        : matchingSavedStage ?? 'learn';
      return {
        lessonIndex: found.globalIndex,
        moduleIndex: found.moduleIndex,
        stageId: targetStage,
        resumedFromSaved: Boolean(hasValidExplicitStage || matchingSavedStage),
      };
    }
  }

  if (savedResume) {
    const foundResumeLesson = lessons.find(
      (item) =>
        item.id === savedResume.lastLessonId &&
        item.moduleIndex === savedResume.lastModuleIndex
    );
    if (foundResumeLesson && METHOD_STAGE_ORDER.includes(savedResume.lastStageId)) {
      return {
        lessonIndex: foundResumeLesson.globalIndex,
        moduleIndex: foundResumeLesson.moduleIndex,
        stageId: savedResume.lastStageId,
        resumedFromSaved: true,
      };
    }
  }

  const fallback = lessons[0];
  return {
    lessonIndex: fallback ? fallback.globalIndex : 0,
    moduleIndex: fallback ? fallback.moduleIndex : 0,
    stageId: 'learn',
    resumedFromSaved: false,
  };
}

export function getStageActionMessage(
  outcome: StageActionOutcome,
  stageId: MethodStepId
): { ok: boolean; message: string } {
  if (outcome.ok) {
    switch (stageId) {
      case 'learn':
        return {
          ok: true,
          message:
            outcome.summary.stages.learn.status === 'completed'
              ? 'बधाई छ! यस मोड्युलका सबै पाठ Learn चरणमा पूरा भएको स्थानीय रूपमा सुरक्षित गरियो।'
              : `यो पाठ बुझेको पुष्टि सुरक्षित गरियो (${outcome.summary.learnSubProgress.confirmedLessons}/${outcome.summary.learnSubProgress.totalLessons} पाठ)।`,
        };
      case 'watch':
        return {
          ok: true,
          message: 'Watch चरणको अवलोकन पूरा भएको स्थानीय रूपमा सुरक्षित गरियो।',
        };
      case 'practice':
        return {
          ok: true,
          message: 'यस मोड्युलका सबै अभ्यास सहित Practice चरण पूरा भएको पुष्टि सुरक्षित गरियो।',
        };
      case 'apply':
        return {
          ok: true,
          message:
            outcome.summary.stages.apply.status === 'completed'
              ? 'तपाईँको Apply प्रतिबिम्ब स्थानीय IndexedDB मा सुरक्षित भई Apply चरण पूरा भयो।'
              : 'तपाईँको Apply मस्यौदा स्थानीय IndexedDB मा सुरक्षित गरियो।',
        };
      default:
        return { ok: true, message: 'प्रगति सुरक्षित गरियो।' };
    }
  }

  switch (outcome.reason) {
    case 'offline_video_unavailable':
      return {
        ok: false,
        message:
          'अफलाइन अवस्थामा बाह्य भिडियो सामग्री उपलब्ध नभएकोले Watch चरण पूरा पुष्टि गर्न सकिँदैन।',
      };
    case 'incomplete_practice_activities':
      return {
        ok: false,
        message: `Practice चरण पूरा पुष्टि गर्न यस मोड्युलका सबै ${outcome.totalCount ?? 1} गतिविधि पूरा हुनुपर्छ (हाल ${outcome.completedCount ?? 0}/${outcome.totalCount ?? 1} पूरा)।`,
      };
    case 'capstone_review_required':
      return {
        ok: false,
        message:
          'Advanced Module 08 Capstone का लागि मानवीय समीक्षा (Human Review) चेकलिस्ट अनिवार्य रूपमा चिन्ह लगाउनुहोस्।',
      };
    case 'apply_requirements_unmet':
      return {
        ok: false,
        message:
          'Apply चरण पूरा गर्न कम्तीमा २५ अक्षर (खाली स्थान बाहेक) र स्व-जाँच बाकस पूरा गर्नुपर्छ।',
      };
    default:
      return {
        ok: false,
        message: 'अमान्य मोड्युल वा पाठ स्थानका कारण प्रगति सुरक्षित गर्न सकिएन।',
      };
  }
}

export function getModuleCompletionSummaryText(summary: ModuleProgressSummary): string {
  return `${summary.completedStagesCount}/${summary.totalStages} चरण · ${summary.progressPercent}%`;
}

export interface CoursePlayerProgressSnapshot {
  levelSummary: LevelProgressSummary;
  recordsByModule: Partial<Record<number, PersistedModuleProgressRecord>>;
  savedResume: PersistedLearnerResumeRecord | null;
  corruptedCount: number;
}

/**
 * High-level repository service used by `useCoursePlayerProgress` and automated tests.
 * Enforces explicit stage completion rules and surfaces storage failures without faking progress.
 */
export function createCoursePlayerService(
  repository: LearningProgressRepository = localProgressRepository
) {
  return {
    async loadLevelSnapshot(params: {
      uid: string | null | undefined;
      level: CourseLevel;
      isOnline: boolean;
    }): Promise<CoursePlayerProgressSnapshot> {
      const watchBlockedByModule = buildWatchBlockedMapForLevel(params.level, params.isOnline);
      const [levelRes, savedResume] = await Promise.all([
        repository.loadLevelProgress(params.uid, params.level.id, {
          watchOfflineVideoBlockedByModule: watchBlockedByModule,
        }),
        repository.loadLearnerResume(params.uid, params.level.id),
      ]);
      return {
        levelSummary: levelRes.summary,
        recordsByModule: levelRes.recordsByModule,
        savedResume,
        corruptedCount: levelRes.corruptedCount,
      };
    },

    async confirmLearnLesson(params: {
      uid: string | null | undefined;
      levelId: LevelId;
      moduleIndex: number;
      lessonId: string;
    }): Promise<StageActionOutcome> {
      return repository.confirmLearnLesson(
        params.uid,
        params.levelId,
        params.moduleIndex,
        params.lessonId
      );
    },

    async confirmWatchStage(params: {
      uid: string | null | undefined;
      level: CourseLevel;
      moduleIndex: number;
      isOnline: boolean;
    }): Promise<StageActionOutcome> {
      const mod = params.level.modules[params.moduleIndex];
      const availability = getModuleWatchAvailability(mod, params.isOnline);
      return repository.confirmWatchStage(params.uid, params.level.id, params.moduleIndex, {
        watchOfflineVideoBlocked: availability.watchOfflineVideoBlocked,
      });
    },

    async confirmPracticeStage(params: {
      uid: string | null | undefined;
      levelId: LevelId;
      moduleIndex: number;
    }): Promise<StageActionOutcome> {
      return repository.confirmPracticeStage(params.uid, params.levelId, params.moduleIndex);
    },

    async saveApplyStage(params: {
      uid: string | null | undefined;
      levelId: LevelId;
      moduleIndex: number;
      summary: string;
      checklistDone: boolean;
      capstoneReviewConfirmed?: boolean;
      submit: boolean;
    }): Promise<StageActionOutcome> {
      const modMap = getCurriculumModuleMap(params.levelId, params.moduleIndex);
      if (!modMap) {
        return { ok: false, reason: 'invalid_location' };
      }
      if (params.submit) {
        const validation = validateApplyFormInput({
          summary: params.summary,
          checklistDone: params.checklistDone,
          isCapstoneModule: modMap.isCapstoneModule,
          capstoneReviewConfirmed: Boolean(params.capstoneReviewConfirmed),
        });
        if (!validation.valid) {
          return {
            ok: false,
            reason:
              validation.errorCode === 'capstone_review_required'
                ? 'capstone_review_required'
                : 'apply_requirements_unmet',
          };
        }
      }
      return repository.saveApplyProgress(params.uid, params.levelId, params.moduleIndex, {
        summary: params.summary,
        checklistDone: params.checklistDone,
        capstoneReviewConfirmed: params.capstoneReviewConfirmed,
        submit: params.submit,
      });
    },

    async saveResume(params: {
      uid: string | null | undefined;
      levelId: LevelId;
      moduleIndex: number;
      lessonId: string;
      stageId: MethodStepId;
    }): Promise<PersistedLearnerResumeRecord | null> {
      return repository.saveLearnerResume(params.uid, {
        levelId: params.levelId,
        moduleIndex: params.moduleIndex,
        lessonId: params.lessonId,
        stageId: params.stageId,
      });
    },

    getNextIncompleteModuleIndex(levelSummary: LevelProgressSummary): number | null {
      const levelMap = getCurriculumLevelMap(levelSummary.levelId);
      for (const mod of levelMap.modules) {
        const modSum = levelSummary.modules[mod.moduleIndex];
        if (modSum && modSum.status !== 'completed') {
          return mod.moduleIndex;
        }
      }
      return null;
    },
  };
}

export const coursePlayerService = createCoursePlayerService(localProgressRepository);

export type CourseProgressRenderStatus = 'loading' | 'error' | 'ready';

export interface CourseProgressRenderState {
  status: CourseProgressRenderStatus;
  showProgressNumbers: boolean;
  errorMessage: string | null;
}

export function resolveCourseProgressRenderState(params: {
  authReady: boolean;
  progressLoading: boolean;
  progressError: string | null;
  levelSummary: LevelProgressSummary | null;
}): CourseProgressRenderState {
  if (!params.authReady || params.progressLoading) {
    return {
      status: 'loading',
      showProgressNumbers: false,
      errorMessage: null,
    };
  }

  if (params.progressError || !params.levelSummary) {
    return {
      status: 'error',
      showProgressNumbers: false,
      errorMessage:
        params.progressError ||
        'स्थानीय IndexedDB बाट सिकाइ प्रगति लोड गर्न सकिएन। कृपया पुनः प्रयास गर्नुहोस्।',
    };
  }

  return {
    status: 'ready',
    showProgressNumbers: true,
    errorMessage: null,
  };
}

export type CloudActionBlockReason =
  | 'unauthenticated'
  | 'offline'
  | 'profile_loading'
  | 'profile_missing';

export type CloudActionPreconditionResult =
  | { ok: true }
  | { ok: false; reason: CloudActionBlockReason; message: string };

export function validateCloudActionPreconditions(params: {
  isVerifiedSignedIn: boolean;
  isOnline: boolean;
  profileLoading: boolean;
  profileError: string | null;
  hasProfile: boolean;
  actionLabel?: string;
}): CloudActionPreconditionResult {
  const action = params.actionLabel ?? 'यो क्लाउड कार्य';

  if (!params.isVerifiedSignedIn) {
    return {
      ok: false,
      reason: 'unauthenticated',
      message: `${action} गर्न प्रमाणित Google खाताबाट लगइन गर्नुहोस्।`,
    };
  }

  if (!params.isOnline) {
    return {
      ok: false,
      reason: 'offline',
      message: `अफलाइन अवस्थामा ${action} क्लाउडमा सुरक्षित गर्न सकिँदैन; स्थानीय IndexedDB सिकाइ प्रगति भने सुरक्षित नै रहन्छ।`,
    };
  }

  if (params.profileLoading) {
    return {
      ok: false,
      reason: 'profile_loading',
      message: 'तपाईँको प्रोफाइल विवरण लोड हुँदैछ। कृपया केही क्षण प्रतीक्षा गर्नुहोस्।',
    };
  }

  if (!params.hasProfile || params.profileError) {
    return {
      ok: false,
      reason: 'profile_missing',
      message:
        params.profileError ||
        'प्रोफाइल विवरण उपलब्ध नभएकाले क्लाउडमा सुरक्षित गर्न सकिएन। कृपया प्रोफाइल पुनः लोड गर्नुहोस्।',
    };
  }

  return { ok: true };
}

export function validateStudyNotesInput(notes: string): {
  valid: boolean;
  notes: string;
  errorMessage: string | null;
} {
  if (notes.length > BLUEPRINT_LIMITS.SAVED_NOTES_MAX) {
    return {
      valid: false,
      notes: notes.slice(0, BLUEPRINT_LIMITS.SAVED_NOTES_MAX),
      errorMessage: `नोट अधिकतम ${BLUEPRINT_LIMITS.SAVED_NOTES_MAX} अक्षरभित्र हुनुपर्छ।`,
    };
  }
  return {
    valid: true,
    notes,
    errorMessage: null,
  };
}

export function shouldApplyAsyncSaveResult(params: {
  requestId: number;
  activeRequestId: number;
  requestLevelId: LevelId;
  currentLevelId: LevelId;
  requestUid: string | null;
  currentUid: string | null;
}): boolean {
  return (
    params.requestId === params.activeRequestId &&
    params.requestLevelId === params.currentLevelId &&
    params.requestUid === params.currentUid
  );
}

export function resolveNotesDraftOnSync(params: {
  levelChanged: boolean;
  incomingSavedNotes: string;
  currentDraftNotes: string;
  lastSyncedSavedNotes: string;
}): {
  nextDraftNotes: string;
  nextSyncedSavedNotes: string;
  shouldUpdateDraft: boolean;
} {
  if (params.levelChanged) {
    return {
      nextDraftNotes: params.incomingSavedNotes,
      nextSyncedSavedNotes: params.incomingSavedNotes,
      shouldUpdateDraft: true,
    };
  }

  if (params.currentDraftNotes === params.lastSyncedSavedNotes) {
    return {
      nextDraftNotes: params.incomingSavedNotes,
      nextSyncedSavedNotes: params.incomingSavedNotes,
      shouldUpdateDraft: params.currentDraftNotes !== params.incomingSavedNotes,
    };
  }

  // Preserve unsaved local edits when incoming sync updates or connection returns
  return {
    nextDraftNotes: params.currentDraftNotes,
    nextSyncedSavedNotes: params.incomingSavedNotes,
    shouldUpdateDraft: false,
  };
}

