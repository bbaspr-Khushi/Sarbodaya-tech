import {
  COURSE_LEVELS,
  LEARNING_METHOD_STEPS,
  LevelId,
  MethodStepId,
} from '../../data/platformContent';
import { LevelEnrollment } from '../../contexts/AuthContext';
import {
  CLOUD_PRACTICE_SYNC_ENABLED,
  PracticeSyncManager,
  syncManager,
  SyncStatusSnapshot,
} from '../syncManager';
import {
  getCurriculumLevelMap,
  getCurriculumModuleMap,
  isValidLessonInModule,
  isValidLevelId,
  METHOD_STAGE_ORDER,
  VALID_LEVEL_IDS,
} from './curriculumMap';
import {
  ExpectedActorScope,
  LevelProgressStatus,
  LevelProgressSummary,
  ModuleProgressSummary,
  ModuleStatus,
  PersistedLearnerResumeRecord,
  PlatformProgressSummary,
  StageStatus,
} from './progressEngine';
import {
  LearningProgressRepository,
  localProgressRepository,
  resolveProgressActorScope,
} from './progressRepository';

export const STAGE_DISPLAY_META: ReadonlyArray<{
  id: MethodStepId;
  order: string;
  englishLabel: string;
  nepaliLabel: string;
}> = LEARNING_METHOD_STEPS.map((s) => ({
  id: s.id,
  order: s.order,
  englishLabel: s.englishLabel,
  nepaliLabel: s.nepaliLabel,
}));

export const MODULE_STATUS_LABELS: Record<
  ModuleStatus,
  { nepali: string; english: string; badgeText: string }
> = {
  not_started: {
    nepali: 'सुरु नभएको',
    english: 'Not Started',
    badgeText: 'सुरु नभएको (Not Started)',
  },
  in_progress: {
    nepali: 'प्रक्रियामा',
    english: 'In Progress',
    badgeText: 'प्रक्रियामा (In Progress)',
  },
  completed: {
    nepali: 'पूरा भयो',
    english: 'Completed',
    badgeText: 'पूरा भयो (Completed)',
  },
};

export const LEVEL_STATUS_LABELS: Record<
  LevelProgressStatus,
  { nepali: string; english: string; badgeText: string }
> = {
  not_started: {
    nepali: 'सुरु नभएको',
    english: 'Not Started',
    badgeText: 'सुरु नभएको (Not Started)',
  },
  enrolled: {
    nepali: 'भर्ना भएको',
    english: 'Enrolled',
    badgeText: 'भर्ना भएको (Enrolled)',
  },
  in_progress: {
    nepali: 'अध्ययनरत',
    english: 'In Progress',
    badgeText: 'अध्ययनरत (In Progress)',
  },
  completed: {
    nepali: 'सम्पन्न',
    english: 'Completed',
    badgeText: 'सम्पन्न (Completed)',
  },
};

export const STAGE_CELL_STATUS_LABELS: Record<StageStatus, { nepali: string; english: string }> = {
  not_started: { nepali: 'सुरु नभएको', english: 'Not Started' },
  in_progress: { nepali: 'प्रक्रियामा', english: 'In Progress' },
  completed: { nepali: 'पूरा भयो', english: 'Completed' },
};

export interface ValidatedResumeDestination {
  levelId: LevelId;
  moduleIndex: number;
  lessonId: string;
  stageId: MethodStepId;
  updatedAt: string;
}

export interface ContinueLearningTarget {
  kind: 'resume' | 'start_or_next' | 'all_completed';
  levelId: LevelId;
  moduleIndex: number;
  lessonId: string;
  stageId: MethodStepId;
  levelCode: string;
  levelTitle: string;
  moduleTitle: string;
  lessonTitle: string;
  stageEnglishLabel: string;
  stageNepaliLabel: string;
  isFallback: boolean;
  hasIgnoredInvalidResume: boolean;
  updatedAt: string | null;
}

export interface LevelContinueTarget {
  kind: 'resume' | 'start_or_next' | 'level_completed';
  levelId: LevelId;
  moduleIndex: number;
  lessonId: string;
  stageId: MethodStepId;
  moduleTitle: string;
  lessonTitle: string;
  stageEnglishLabel: string;
  stageNepaliLabel: string;
}

export interface ModuleContinueTarget {
  levelId: LevelId;
  moduleIndex: number;
  lessonId: string;
  stageId: MethodStepId;
  lessonTitle: string;
  stageEnglishLabel: string;
  stageNepaliLabel: string;
  resumedFromSaved: boolean;
}

export interface DashboardMetricsSummary {
  totalLevels: number;
  completedLevelsCount: number;
  totalModules: number;
  completedModulesCount: number;
  inProgressModulesCount: number;
  totalStages: number;
  completedStagesCount: number;
  overallProgressPercent: number;
  hasAnyProgress: boolean;
  isAllCompleted: boolean;
  hasPendingSync: boolean;
  pendingSyncCount: number;
  cloudSyncEnabled: boolean;
}

export interface DashboardProgressSnapshot {
  actorScope: ExpectedActorScope;
  platformSummary: PlatformProgressSummary;
  globalResume: PersistedLearnerResumeRecord | null;
  levelResumes: Record<LevelId, PersistedLearnerResumeRecord | null>;
  corruptedCount: number;
  syncSnapshot: SyncStatusSnapshot;
  continueTarget: ContinueLearningTarget;
  metrics: DashboardMetricsSummary;
}

export type LegacyEnrollmentOptionsMap = Partial<
  Record<
    LevelId,
    {
      isEnrolledInFirestore?: boolean;
      legacyEnrollment?: {
        status?: 'enrolled' | 'in_progress' | 'completed';
        completedSteps?: MethodStepId[];
      } | null;
    }
  >
>;

export function buildLegacyEnrollmentOptions(
  enrollments: Partial<Record<LevelId, LevelEnrollment>>
): LegacyEnrollmentOptionsMap {
  const options: LegacyEnrollmentOptionsMap = {};
  for (const levelId of VALID_LEVEL_IDS) {
    const rec = enrollments[levelId];
    if (rec) {
      options[levelId] = {
        isEnrolledInFirestore: true,
        legacyEnrollment: {
          status: rec.status,
          completedSteps: Array.isArray(rec.completedSteps) ? [...rec.completedSteps] : [],
        },
      };
    }
  }
  return options;
}

export function getStageMeta(stageId: MethodStepId): {
  id: MethodStepId;
  englishLabel: string;
  nepaliLabel: string;
} {
  return (
    STAGE_DISPLAY_META.find((item) => item.id === stageId) ?? {
      id: 'learn',
      englishLabel: 'Learn',
      nepaliLabel: 'अध्ययन',
    }
  );
}

/**
 * Validates any resume record strictly against the canonical Step 08-02 curriculum map.
 * Rejects unknown levelIds, out-of-range moduleIndex, invalid lessonId, or unknown stageId.
 */
export function validateResumeDestination(
  resume: PersistedLearnerResumeRecord | null | undefined
): ValidatedResumeDestination | null {
  if (!resume) return null;
  if (!isValidLevelId(resume.levelId)) return null;
  if (!isValidLessonInModule(resume.levelId, resume.lastModuleIndex, resume.lastLessonId)) {
    return null;
  }
  if (!METHOD_STAGE_ORDER.includes(resume.lastStageId)) {
    return null;
  }
  return {
    levelId: resume.levelId,
    moduleIndex: resume.lastModuleIndex,
    lessonId: resume.lastLessonId,
    stageId: resume.lastStageId,
    updatedAt: resume.updatedAt,
  };
}

function getLessonTitleOrFallback(
  levelId: LevelId,
  moduleIndex: number,
  lessonId: string
): string {
  const modMap = getCurriculumModuleMap(levelId, moduleIndex);
  if (!modMap) return 'पाठ';
  const lesson = modMap.lessons.find((l) => l.lessonId === lessonId) ?? modMap.lessons[0];
  return lesson?.title ?? modMap.title;
}

function pickFirstIncompleteStageForModule(modSummary: ModuleProgressSummary): MethodStepId {
  for (const stageId of METHOD_STAGE_ORDER) {
    if (modSummary.stages[stageId].status !== 'completed') {
      return stageId;
    }
  }
  return 'learn';
}

function pickBestLessonForModule(
  levelId: LevelId,
  moduleIndex: number,
  modSummary: ModuleProgressSummary
): string {
  const modMap = getCurriculumModuleMap(levelId, moduleIndex);
  if (!modMap || modMap.lessons.length === 0) {
    return `${levelId}-m${moduleIndex}-l0`;
  }
  // If Learn stage is still incomplete and has multiple lessons (e.g. Advanced),
  // prefer the first lesson not yet confirmed if we don't have the exact list,
  // using confirmedLessons count clamped safely within lesson array bounds.
  if (
    modSummary.stages.learn.status !== 'completed' &&
    modSummary.learnSubProgress.confirmedLessons > 0 &&
    modSummary.learnSubProgress.confirmedLessons < modMap.lessons.length
  ) {
    return modMap.lessons[modSummary.learnSubProgress.confirmedLessons].lessonId;
  }
  return modMap.lessons[0].lessonId;
}

/**
 * Finds the earliest incomplete module & stage in curriculum order.
 * Returns null if all 17 modules (85 stage units) are completed.
 */
export function findFirstIncompleteDestination(
  platformSummary: PlatformProgressSummary,
  preferredLevelOrder: ReadonlyArray<LevelId> = VALID_LEVEL_IDS
): ValidatedResumeDestination | null {
  for (const levelId of preferredLevelOrder) {
    const levelSummary = platformSummary.levels[levelId];
    if (!levelSummary) continue;
    for (const modSummary of levelSummary.modules) {
      if (modSummary.status !== 'completed') {
        const lessonId = pickBestLessonForModule(levelId, modSummary.moduleIndex, modSummary);
        const stageId = pickFirstIncompleteStageForModule(modSummary);
        return {
          levelId,
          moduleIndex: modSummary.moduleIndex,
          lessonId,
          stageId,
          updatedAt: modSummary.updatedAt ?? '',
        };
      }
    }
  }
  return null;
}

/**
 * Resolves the global Dashboard "Continue Learning" target:
 * - Honors valid `globalResume` when present.
 * - Safely ignores invalid/corrupted resume targets and marks `hasIgnoredInvalidResume: true`.
 * - Falls back to valid per-level resume (if `globalResume === null`) or first incomplete module/stage.
 * - Returns `kind: 'all_completed'` only when all 17 modules / 85 stage units are completed.
 */
export function resolveContinueLearningTarget(params: {
  platformSummary: PlatformProgressSummary;
  globalResume: PersistedLearnerResumeRecord | null;
  levelResumes?: Partial<Record<LevelId, PersistedLearnerResumeRecord | null>>;
  preferredLevelId?: LevelId;
}): ContinueLearningTarget {
  const { platformSummary, globalResume, levelResumes, preferredLevelId } = params;
  const isAllCompleted =
    platformSummary.totalStages > 0 &&
    platformSummary.completedStagesCount >= platformSummary.totalStages &&
    platformSummary.completedModulesCount >= platformSummary.totalModules;

  if (isAllCompleted) {
    const advModMap = getCurriculumModuleMap('advanced', 7) ?? getCurriculumModuleMap('basic', 0)!;
    const advLevel = COURSE_LEVELS.find((l) => l.id === advModMap.levelId) ?? COURSE_LEVELS[0];
    const stageMeta = getStageMeta('apply');
    return {
      kind: 'all_completed',
      levelId: advModMap.levelId,
      moduleIndex: advModMap.moduleIndex,
      lessonId: advModMap.lessons[0]?.lessonId ?? `${advModMap.levelId}-m0-l0`,
      stageId: 'apply',
      levelCode: advLevel.code,
      levelTitle: advLevel.englishTitle,
      moduleTitle: advModMap.title,
      lessonTitle: advModMap.lessons[0]?.title ?? advModMap.title,
      stageEnglishLabel: stageMeta.englishLabel,
      stageNepaliLabel: stageMeta.nepaliLabel,
      isFallback: false,
      hasIgnoredInvalidResume: false,
      updatedAt: null,
    };
  }

  let hasIgnoredInvalidResume = false;
  const validGlobal = validateResumeDestination(globalResume);
  if (globalResume !== null && !validGlobal) {
    hasIgnoredInvalidResume = true;
  }

  if (validGlobal) {
    const levelMap = getCurriculumLevelMap(validGlobal.levelId);
    const modMap = getCurriculumModuleMap(validGlobal.levelId, validGlobal.moduleIndex)!;
    const stageMeta = getStageMeta(validGlobal.stageId);
    return {
      kind: 'resume',
      levelId: validGlobal.levelId,
      moduleIndex: validGlobal.moduleIndex,
      lessonId: validGlobal.lessonId,
      stageId: validGlobal.stageId,
      levelCode: levelMap.code,
      levelTitle: levelMap.englishTitle,
      moduleTitle: modMap.title,
      lessonTitle: getLessonTitleOrFallback(
        validGlobal.levelId,
        validGlobal.moduleIndex,
        validGlobal.lessonId
      ),
      stageEnglishLabel: stageMeta.englishLabel,
      stageNepaliLabel: stageMeta.nepaliLabel,
      isFallback: false,
      hasIgnoredInvalidResume: false,
      updatedAt: validGlobal.updatedAt || null,
    };
  }

  // If globalResume was absent (null), inspect valid per-level resumes sorted by latest timestamp
  if (globalResume === null && levelResumes) {
    const candidates: ValidatedResumeDestination[] = [];
    for (const lvl of VALID_LEVEL_IDS) {
      const candidate = validateResumeDestination(levelResumes[lvl] ?? null);
      if (candidate) {
        candidates.push(candidate);
      }
    }
    if (candidates.length > 0) {
      candidates.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      const chosen = candidates[0];
      const levelMap = getCurriculumLevelMap(chosen.levelId);
      const modMap = getCurriculumModuleMap(chosen.levelId, chosen.moduleIndex)!;
      const stageMeta = getStageMeta(chosen.stageId);
      return {
        kind: 'resume',
        levelId: chosen.levelId,
        moduleIndex: chosen.moduleIndex,
        lessonId: chosen.lessonId,
        stageId: chosen.stageId,
        levelCode: levelMap.code,
        levelTitle: levelMap.englishTitle,
        moduleTitle: modMap.title,
        lessonTitle: getLessonTitleOrFallback(chosen.levelId, chosen.moduleIndex, chosen.lessonId),
        stageEnglishLabel: stageMeta.englishLabel,
        stageNepaliLabel: stageMeta.nepaliLabel,
        isFallback: false,
        hasIgnoredInvalidResume: false,
        updatedAt: chosen.updatedAt || null,
      };
    }
  }

  // Deterministic fallback: first incomplete module & stage (starting from basic unless preferredLevelId has partial progress)
  const levelOrder: LevelId[] =
    preferredLevelId &&
    platformSummary.levels[preferredLevelId]?.completedStagesCount > 0 &&
    platformSummary.levels[preferredLevelId]?.completedModulesCount <
      platformSummary.levels[preferredLevelId]?.totalModules
      ? [preferredLevelId, ...VALID_LEVEL_IDS.filter((l) => l !== preferredLevelId)]
      : [...VALID_LEVEL_IDS];

  const fallbackDest = findFirstIncompleteDestination(platformSummary, levelOrder);
  if (fallbackDest) {
    const levelMap = getCurriculumLevelMap(fallbackDest.levelId);
    const modMap = getCurriculumModuleMap(fallbackDest.levelId, fallbackDest.moduleIndex)!;
    const stageMeta = getStageMeta(fallbackDest.stageId);
    return {
      kind: 'start_or_next',
      levelId: fallbackDest.levelId,
      moduleIndex: fallbackDest.moduleIndex,
      lessonId: fallbackDest.lessonId,
      stageId: fallbackDest.stageId,
      levelCode: levelMap.code,
      levelTitle: levelMap.englishTitle,
      moduleTitle: modMap.title,
      lessonTitle: getLessonTitleOrFallback(
        fallbackDest.levelId,
        fallbackDest.moduleIndex,
        fallbackDest.lessonId
      ),
      stageEnglishLabel: stageMeta.englishLabel,
      stageNepaliLabel: stageMeta.nepaliLabel,
      isFallback: true,
      hasIgnoredInvalidResume,
      updatedAt: null,
    };
  }

  const firstMod = getCurriculumModuleMap('basic', 0)!;
  const firstLvl = getCurriculumLevelMap('basic');
  const stageMeta = getStageMeta('learn');
  return {
    kind: 'start_or_next',
    levelId: 'basic',
    moduleIndex: 0,
    lessonId: firstMod.lessons[0]?.lessonId ?? 'basic-m0-l0',
    stageId: 'learn',
    levelCode: firstLvl.code,
    levelTitle: firstLvl.englishTitle,
    moduleTitle: firstMod.title,
    lessonTitle: firstMod.lessons[0]?.title ?? firstMod.title,
    stageEnglishLabel: stageMeta.englishLabel,
    stageNepaliLabel: stageMeta.nepaliLabel,
    isFallback: true,
    hasIgnoredInvalidResume,
    updatedAt: null,
  };
}

/**
 * Resolves the Continue/Open target for a specific Level card.
 */
export function resolveLevelContinueTarget(params: {
  levelSummary: LevelProgressSummary;
  levelResume: PersistedLearnerResumeRecord | null;
}): LevelContinueTarget {
  const { levelSummary, levelResume } = params;
  const levelId = levelSummary.levelId;
  const levelMap = getCurriculumLevelMap(levelId);

  if (levelSummary.completedModulesCount >= levelSummary.totalModules) {
    const mod0 = levelMap.modules[0];
    const stageMeta = getStageMeta('learn');
    return {
      kind: 'level_completed',
      levelId,
      moduleIndex: 0,
      lessonId: mod0.lessons[0].lessonId,
      stageId: 'learn',
      moduleTitle: mod0.title,
      lessonTitle: mod0.lessons[0].title,
      stageEnglishLabel: stageMeta.englishLabel,
      stageNepaliLabel: stageMeta.nepaliLabel,
    };
  }

  const validResume = validateResumeDestination(levelResume);
  if (validResume && validResume.levelId === levelId) {
    const modMap = getCurriculumModuleMap(levelId, validResume.moduleIndex)!;
    const stageMeta = getStageMeta(validResume.stageId);
    return {
      kind: 'resume',
      levelId,
      moduleIndex: validResume.moduleIndex,
      lessonId: validResume.lessonId,
      stageId: validResume.stageId,
      moduleTitle: modMap.title,
      lessonTitle: getLessonTitleOrFallback(
        levelId,
        validResume.moduleIndex,
        validResume.lessonId
      ),
      stageEnglishLabel: stageMeta.englishLabel,
      stageNepaliLabel: stageMeta.nepaliLabel,
    };
  }

  const firstIncomplete = levelSummary.modules.find((m) => m.status !== 'completed') ?? levelSummary.modules[0];
  const lessonId = pickBestLessonForModule(levelId, firstIncomplete.moduleIndex, firstIncomplete);
  const stageId = pickFirstIncompleteStageForModule(firstIncomplete);
  const modMap = getCurriculumModuleMap(levelId, firstIncomplete.moduleIndex)!;
  const stageMeta = getStageMeta(stageId);

  return {
    kind: 'start_or_next',
    levelId,
    moduleIndex: firstIncomplete.moduleIndex,
    lessonId,
    stageId,
    moduleTitle: modMap.title,
    lessonTitle: getLessonTitleOrFallback(levelId, firstIncomplete.moduleIndex, lessonId),
    stageEnglishLabel: stageMeta.englishLabel,
    stageNepaliLabel: stageMeta.nepaliLabel,
  };
}

/**
 * Resolves the exact lesson & stage to open when the learner clicks on a specific module card/row.
 */
export function resolveModuleResumeTarget(params: {
  levelId: LevelId;
  moduleIndex: number;
  moduleSummary: ModuleProgressSummary;
  levelResume: PersistedLearnerResumeRecord | null;
}): ModuleContinueTarget {
  const { levelId, moduleIndex, moduleSummary, levelResume } = params;
  const validResume = validateResumeDestination(levelResume);
  if (
    validResume &&
    validResume.levelId === levelId &&
    validResume.moduleIndex === moduleIndex
  ) {
    const stageMeta = getStageMeta(validResume.stageId);
    return {
      levelId,
      moduleIndex,
      lessonId: validResume.lessonId,
      stageId: validResume.stageId,
      lessonTitle: getLessonTitleOrFallback(levelId, moduleIndex, validResume.lessonId),
      stageEnglishLabel: stageMeta.englishLabel,
      stageNepaliLabel: stageMeta.nepaliLabel,
      resumedFromSaved: true,
    };
  }

  const lessonId = pickBestLessonForModule(levelId, moduleIndex, moduleSummary);
  const stageId =
    moduleSummary.status === 'completed'
      ? 'learn'
      : pickFirstIncompleteStageForModule(moduleSummary);
  const stageMeta = getStageMeta(stageId);

  return {
    levelId,
    moduleIndex,
    lessonId,
    stageId,
    lessonTitle: getLessonTitleOrFallback(levelId, moduleIndex, lessonId),
    stageEnglishLabel: stageMeta.englishLabel,
    stageNepaliLabel: stageMeta.nepaliLabel,
    resumedFromSaved: false,
  };
}

export function computeDashboardMetrics(
  platformSummary: PlatformProgressSummary,
  actorScope: ExpectedActorScope,
  syncSnapshot: SyncStatusSnapshot
): DashboardMetricsSummary {
  const isAllCompleted =
    platformSummary.totalStages > 0 &&
    platformSummary.completedStagesCount >= platformSummary.totalStages &&
    platformSummary.completedModulesCount >= platformSummary.totalModules;

  const hasAnyProgress =
    platformSummary.completedStagesCount > 0 || platformSummary.inProgressModulesCount > 0;

  return {
    totalLevels: platformSummary.totalLevels,
    completedLevelsCount: platformSummary.completedLevelsCount,
    totalModules: platformSummary.totalModules,
    completedModulesCount: platformSummary.completedModulesCount,
    inProgressModulesCount: platformSummary.inProgressModulesCount,
    totalStages: platformSummary.totalStages,
    completedStagesCount: platformSummary.completedStagesCount,
    overallProgressPercent: platformSummary.overallProgressPercent,
    hasAnyProgress,
    isAllCompleted,
    hasPendingSync:
      actorScope.actorType === 'authenticated' && syncSnapshot.pendingCount > 0,
    pendingSyncCount: actorScope.actorType === 'authenticated' ? syncSnapshot.pendingCount : 0,
    cloudSyncEnabled: CLOUD_PRACTICE_SYNC_ENABLED,
  };
}

export function createDashboardProgressService(
  repository: LearningProgressRepository = localProgressRepository,
  syncMgr: PracticeSyncManager = syncManager
) {
  return {
    async loadDashboardSnapshot(params: {
      uid: string | null | undefined;
      enrollments?: Partial<Record<LevelId, LevelEnrollment>>;
      preferredLevelId?: LevelId;
    }): Promise<DashboardProgressSnapshot> {
      const actorScope = resolveProgressActorScope(params.uid);
      const legacyOptions = params.enrollments
        ? buildLegacyEnrollmentOptions(params.enrollments)
        : undefined;

      const [platformRes, globalResume, basicResume, intermediateResume, advancedResume, syncSnapshot] =
        await Promise.all([
          repository.loadPlatformProgress(params.uid, legacyOptions),
          repository.loadLearnerResume(params.uid),
          repository.loadLearnerResume(params.uid, 'basic'),
          repository.loadLearnerResume(params.uid, 'intermediate'),
          repository.loadLearnerResume(params.uid, 'advanced'),
          syncMgr.getSyncSnapshot(actorScope.actorType === 'authenticated' ? actorScope.uid : null),
        ]);

      const levelResumes: Record<LevelId, PersistedLearnerResumeRecord | null> = {
        basic: basicResume,
        intermediate: intermediateResume,
        advanced: advancedResume,
      };

      const continueTarget = resolveContinueLearningTarget({
        platformSummary: platformRes.summary,
        globalResume,
        levelResumes,
        preferredLevelId: params.preferredLevelId,
      });

      const metrics = computeDashboardMetrics(platformRes.summary, actorScope, syncSnapshot);

      return {
        actorScope,
        platformSummary: platformRes.summary,
        globalResume,
        levelResumes,
        corruptedCount: platformRes.corruptedCount,
        syncSnapshot,
        continueTarget,
        metrics,
      };
    },
  };
}

export const dashboardProgressService = createDashboardProgressService(
  localProgressRepository,
  syncManager
);
