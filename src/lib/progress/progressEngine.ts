import { BLUEPRINT_LIMITS, LevelId, MethodStepId } from '../../data/platformContent';
import { MAX_QUIZ_ATTEMPTS, PASSING_THRESHOLD_PERCENT } from '../quiz/quizEngine';
import {
  CURRICULUM_VERSION,
  CurriculumModuleMapping,
  getCurriculumLevelMap,
  getCurriculumModuleMap,
  isValidLevelId,
  METHOD_STAGE_ORDER,
  VALID_LEVEL_IDS,
} from './curriculumMap';

export const APPLY_SUMMARY_MIN_NON_WHITESPACE_CHARS = 25;
export const APPLY_SUMMARY_MAX_CHARS = BLUEPRINT_LIMITS.SAVED_NOTES_MAX; // 500 chars
export const MODULE_STAGE_COUNT = METHOD_STAGE_ORDER.length; // 5 stages

export type StageStatus = 'not_started' | 'in_progress' | 'completed';
export type ModuleStatus = 'not_started' | 'in_progress' | 'completed';
export type LevelProgressStatus = 'not_started' | 'enrolled' | 'in_progress' | 'completed';
export type ProgressActorType = 'authenticated' | 'guest';
export type ProgressSyncStatus = 'local_only' | 'pending' | 'synced' | 'error';

export type StageBlockedReason =
  | 'missing_module_questions'
  | 'offline_video_unavailable'
  | 'incomplete_practice_activities'
  | 'apply_requirements_unmet'
  | 'capstone_review_required';

export interface StageProgressDetail {
  stageId: MethodStepId;
  status: StageStatus;
  completedCount: number;
  totalCount: number;
  blockedReason?: StageBlockedReason;
}

export type StageProgressMap = Record<MethodStepId, StageProgressDetail>;

export interface ReadOnlyQuizAttemptSnapshot {
  attemptNumber: number;
  percentage: number;
  passed: boolean;
  completionConfirmed: boolean;
  completedAtIso?: string;
}

export interface ReadOnlyQuizModuleSummary {
  attemptsUsed: number;
  maxAttempts: number;
  remainingAttempts: number;
  bestScorePercent: number | null;
  latestScorePercent: number | null;
  hasPassedAttempt: boolean;
  hasPassedAndConfirmed: boolean;
  latestAttemptAtIso: string | null;
}

export interface ModuleProgressInput {
  levelId: LevelId;
  moduleIndex: number;
  learnConfirmedLessonIds?: string[];
  watchConfirmed?: boolean;
  watchOfflineVideoBlocked?: boolean;
  completedPracticeActivityIds?: string[];
  attemptedPracticeActivityIds?: string[];
  practiceConfirmed?: boolean;
  applySummary?: string;
  applyChecklistDone?: boolean;
  applyConfirmed?: boolean;
  capstoneReviewConfirmed?: boolean;
  updatedAt?: string;
}

export interface ModuleProgressSummary {
  levelId: LevelId;
  moduleIndex: number;
  moduleId: string;
  moduleTitle: string;
  curriculumVersion: string;
  status: ModuleStatus;
  stages: StageProgressMap;
  completedStagesCount: number;
  inProgressStagesCount: number;
  notStartedStagesCount: number;
  totalStages: number;
  progressPercent: number;
  learnSubProgress: {
    confirmedLessons: number;
    totalLessons: number;
  };
  practiceSubProgress: {
    completedActivities: number;
    attemptedActivities: number;
    totalActivities: number;
    stageConfirmed: boolean;
  };
  testSubProgress: {
    hasDedicatedQuizQuestions: boolean;
    attemptsUsed: number;
    maxAttempts: number;
    remainingAttempts: number;
    bestScorePercent: number | null;
    hasPassedAttempt: boolean;
    hasPassedAndConfirmed: boolean;
    blockedReason?: 'missing_module_questions';
  };
  applySubProgress: {
    summaryNonWhitespaceLength: number;
    minRequiredLength: number;
    checklistDone: boolean;
    capstoneReviewRequired: boolean;
    capstoneReviewConfirmed: boolean;
    submitted: boolean;
  };
  updatedAt: string | null;
}

export interface LegacyEnrollmentSnapshot {
  present: boolean;
  legacyStatus?: 'enrolled' | 'in_progress' | 'completed';
  legacyCompletedSteps: MethodStepId[];
}

export interface LevelProgressSummary {
  levelId: LevelId;
  code: string;
  nepaliTitle: string;
  englishTitle: string;
  curriculumVersion: string;
  levelStatus: LevelProgressStatus;
  totalModules: number;
  completedModulesCount: number;
  inProgressModulesCount: number;
  notStartedModulesCount: number;
  totalStages: number;
  completedStagesCount: number;
  progressPercent: number;
  modules: ModuleProgressSummary[];
  legacyEnrollment: LegacyEnrollmentSnapshot;
}

export interface PlatformProgressSummary {
  curriculumVersion: string;
  totalLevels: number;
  completedLevelsCount: number;
  totalModules: number;
  completedModulesCount: number;
  inProgressModulesCount: number;
  totalStages: number;
  completedStagesCount: number;
  overallProgressPercent: number;
  levels: Record<LevelId, LevelProgressSummary>;
}

export interface PersistedModuleProgressRecord {
  progressKey: string; // `${actorId}__${levelId}__m${moduleIndex}`
  actorId: string; // `uid:${firebaseUid}` | '__guest__'
  actorType: ProgressActorType;
  uid: string; // firebaseUid | '__guest__'
  levelId: LevelId;
  moduleIndex: number;
  moduleId: string; // `m${moduleIndex}`
  curriculumVersion: string;
  learnLessonIds: string[];
  learnConfirmed: boolean;
  watchConfirmed: boolean;
  practiceConfirmed: boolean;
  testConfirmed: boolean;
  applyConfirmed: boolean;
  applySummary: string;
  applyChecklistDone: boolean;
  capstoneReviewConfirmed: boolean;
  createdAt: string;
  updatedAt: string;
  syncStatus: ProgressSyncStatus;
  serverRevision?: number;
}

export interface PersistedLearnerResumeRecord {
  resumeKey: string; // `${actorId}__${levelId}` or `${actorId}__global`
  actorId: string;
  actorType: ProgressActorType;
  uid: string;
  levelId: LevelId;
  lastModuleIndex: number;
  lastLessonId: string;
  lastStageId: MethodStepId;
  updatedAt: string;
  serverRevision?: number;
}

const VALID_STAGE_SET = new Set<MethodStepId>(METHOD_STAGE_ORDER);
const VALID_SYNC_STATUSES = new Set<ProgressSyncStatus>([
  'local_only',
  'pending',
  'synced',
  'error',
]);

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

/**
 * Computes integer completion percentage [0..100] safely without exceeding 100
 * or dividing by zero.
 */
export function calculateProgressPercentage(completed: number, total: number): number {
  if (!Number.isFinite(completed) || !Number.isFinite(total) || total <= 0) {
    return 0;
  }
  const boundedCompleted = Math.min(total, Math.max(0, completed));
  return Math.round((boundedCompleted / total) * 100);
}

/**
 * Summarizes read-only quiz attempts for a single module quiz scope.
 * Preserves Step 07C-02/04 rules: 70% pass threshold, max 3 attempts,
 * explicit confirmation required, and no double counting across retries.
 */
export function summarizeModuleQuizAttempts(
  attempts: ReadonlyArray<ReadOnlyQuizAttemptSnapshot>,
  maxAttempts: number = MAX_QUIZ_ATTEMPTS
): ReadOnlyQuizModuleSummary {
  const safeMax = Number.isInteger(maxAttempts) && maxAttempts > 0 ? maxAttempts : MAX_QUIZ_ATTEMPTS;
  const validAttempts = attempts.filter(
    (att) =>
      att &&
      typeof att.attemptNumber === 'number' &&
      Number.isInteger(att.attemptNumber) &&
      att.attemptNumber >= 1 &&
      typeof att.percentage === 'number' &&
      Number.isFinite(att.percentage)
  );

  const boundedAttempts = validAttempts.slice(0, safeMax);
  const attemptsUsed = boundedAttempts.length;
  const remainingAttempts = Math.max(0, safeMax - attemptsUsed);

  let bestScorePercent: number | null = null;
  let latestScorePercent: number | null = null;
  let highestAttemptNum = -1;
  let latestAttemptAtIso: string | null = null;
  let hasPassedAttempt = false;
  let hasPassedAndConfirmed = false;

  for (const att of boundedAttempts) {
    const pct = Math.max(0, Math.min(100, Math.round(att.percentage)));
    if (bestScorePercent === null || pct > bestScorePercent) {
      bestScorePercent = pct;
    }
    if (att.attemptNumber >= highestAttemptNum) {
      highestAttemptNum = att.attemptNumber;
      latestScorePercent = pct;
      latestAttemptAtIso =
        typeof att.completedAtIso === 'string' && !Number.isNaN(Date.parse(att.completedAtIso))
          ? att.completedAtIso
          : latestAttemptAtIso;
    }

    const meetsPassing = Boolean(att.passed) && pct >= PASSING_THRESHOLD_PERCENT;
    if (meetsPassing) {
      hasPassedAttempt = true;
      if (att.completionConfirmed === true) {
        hasPassedAndConfirmed = true;
      }
    }
  }

  return {
    attemptsUsed,
    maxAttempts: safeMax,
    remainingAttempts,
    bestScorePercent,
    latestScorePercent,
    hasPassedAttempt,
    hasPassedAndConfirmed,
    latestAttemptAtIso,
  };
}

export function getNonWhitespaceLength(text: string | undefined | null): number {
  if (typeof text !== 'string') return 0;
  return text.replace(/\s+/g, '').length;
}

function dedupeKnownIds(rawIds: ReadonlyArray<string> | undefined, allowedIds: ReadonlyArray<string>): string[] {
  if (!Array.isArray(rawIds) || rawIds.length === 0) return [];
  const allowedSet = new Set(allowedIds);
  const seen = new Set<string>();
  const result: string[] = [];
  for (const id of rawIds) {
    if (typeof id === 'string' && allowedSet.has(id) && !seen.has(id)) {
      seen.add(id);
      result.push(id);
    }
  }
  return result;
}

/**
 * Pure stage evaluator for a single (module, stage) pair.
 * Enforces Step 08 rules:
 * - No page-visit auto-completion
 * - Learn requires all lessons in module confirmed (1/1 or 5/5)
 * - Watch requires explicit confirmation & blocks if remote video unavailable offline
 * - Practice requires ALL mapped module activities completed + explicit confirmation
 * - Test integrates read-only Quiz summary (70% pass, <=3 attempts, confirmed)
 *   and blocks modules with 0 dedicated approved questions (Advanced 05, 06, 08)
 * - Apply requires >=25 non-whitespace summary + checklist + explicit submit
 *   (+ capstone review check on Advanced Module 08)
 */
export function calculateStageStatus(
  stageId: MethodStepId,
  moduleMap: CurriculumModuleMapping,
  input: ModuleProgressInput,
  quizSummary?: ReadOnlyQuizModuleSummary
): StageProgressDetail {
  if (stageId === 'learn') {
    const confirmedLessonIds = dedupeKnownIds(input.learnConfirmedLessonIds, moduleMap.lessonIds);
    const totalCount = moduleMap.lessonIds.length;
    const completedCount = confirmedLessonIds.length;
    if (completedCount >= totalCount && totalCount > 0) {
      return { stageId: 'learn', status: 'completed', completedCount: totalCount, totalCount };
    }
    if (completedCount > 0) {
      return { stageId: 'learn', status: 'in_progress', completedCount, totalCount };
    }
    return { stageId: 'learn', status: 'not_started', completedCount: 0, totalCount };
  }

  if (stageId === 'watch') {
    if (input.watchConfirmed === true && !input.watchOfflineVideoBlocked) {
      return { stageId: 'watch', status: 'completed', completedCount: 1, totalCount: 1 };
    }
    if (input.watchOfflineVideoBlocked) {
      return {
        stageId: 'watch',
        status: 'not_started',
        completedCount: 0,
        totalCount: 1,
        blockedReason: 'offline_video_unavailable',
      };
    }
    return { stageId: 'watch', status: 'not_started', completedCount: 0, totalCount: 1 };
  }

  if (stageId === 'practice') {
    const completedIds = dedupeKnownIds(
      input.completedPracticeActivityIds,
      moduleMap.practiceActivityIds
    );
    const attemptedIds = dedupeKnownIds(
      [...(input.attemptedPracticeActivityIds ?? []), ...completedIds],
      moduleMap.practiceActivityIds
    );
    const totalCount = moduleMap.practiceActivityIds.length;
    const completedCount = completedIds.length;
    const allActivitiesCompleted = totalCount > 0 && completedCount === totalCount;

    if (allActivitiesCompleted && input.practiceConfirmed === true) {
      return {
        stageId: 'practice',
        status: 'completed',
        completedCount: totalCount,
        totalCount,
      };
    }

    if (completedCount > 0 || attemptedIds.length > 0) {
      return {
        stageId: 'practice',
        status: 'in_progress',
        completedCount,
        totalCount,
        ...(!allActivitiesCompleted ? { blockedReason: 'incomplete_practice_activities' as const } : {}),
      };
    }

    return {
      stageId: 'practice',
      status: 'not_started',
      completedCount: 0,
      totalCount,
    };
  }

  if (stageId === 'test') {
    if (!moduleMap.hasDedicatedQuizQuestions) {
      return {
        stageId: 'test',
        status: 'not_started',
        completedCount: 0,
        totalCount: 1,
        blockedReason: 'missing_module_questions',
      };
    }

    const safeQuiz = quizSummary ?? summarizeModuleQuizAttempts([]);
    if (safeQuiz.hasPassedAndConfirmed) {
      return {
        stageId: 'test',
        status: 'completed',
        completedCount: 1,
        totalCount: 1,
      };
    }

    if (safeQuiz.attemptsUsed > 0) {
      return {
        stageId: 'test',
        status: 'in_progress',
        completedCount: 0,
        totalCount: 1,
      };
    }

    return {
      stageId: 'test',
      status: 'not_started',
      completedCount: 0,
      totalCount: 1,
    };
  }

  // 'apply' stage
  const nonWsLen = getNonWhitespaceLength(input.applySummary);
  const hasMinSummary = nonWsLen >= APPLY_SUMMARY_MIN_NON_WHITESPACE_CHARS;
  const checklistDone = input.applyChecklistDone === true;
  const capstoneOk = moduleMap.isCapstoneModule ? input.capstoneReviewConfirmed === true : true;
  const isExplicitlySubmitted = input.applyConfirmed === true;

  if (hasMinSummary && checklistDone && capstoneOk && isExplicitlySubmitted) {
    return {
      stageId: 'apply',
      status: 'completed',
      completedCount: 1,
      totalCount: 1,
    };
  }

  const hasAnyDraftWork =
    nonWsLen > 0 || checklistDone || (moduleMap.isCapstoneModule && input.capstoneReviewConfirmed === true);

  if (hasAnyDraftWork) {
    let blockedReason: StageBlockedReason | undefined;
    if (moduleMap.isCapstoneModule && !capstoneOk) {
      blockedReason = 'capstone_review_required';
    } else if (!hasMinSummary || !checklistDone) {
      blockedReason = 'apply_requirements_unmet';
    }
    return {
      stageId: 'apply',
      status: 'in_progress',
      completedCount: 0,
      totalCount: 1,
      ...(blockedReason ? { blockedReason } : {}),
    };
  }

  return {
    stageId: 'apply',
    status: 'not_started',
    completedCount: 0,
    totalCount: 1,
  };
}

/**
 * Computes immutable ModuleProgressSummary from explicit stage evidence
 * and read-only Quiz summary.
 */
export function calculateModuleProgress(
  input: ModuleProgressInput,
  quizSummary?: ReadOnlyQuizModuleSummary
): ModuleProgressSummary {
  const moduleMap = getCurriculumModuleMap(input.levelId, input.moduleIndex);
  if (!moduleMap) {
    throw new Error(
      `Invalid module location: levelId="${String(input.levelId)}", moduleIndex=${String(
        input.moduleIndex
      )}`
    );
  }

  const safeQuiz = quizSummary ?? summarizeModuleQuizAttempts([]);
  const stages = {} as StageProgressMap;

  let completedStagesCount = 0;
  let inProgressStagesCount = 0;
  let notStartedStagesCount = 0;

  for (const stageId of METHOD_STAGE_ORDER) {
    const detail = calculateStageStatus(stageId, moduleMap, input, safeQuiz);
    stages[stageId] = detail;
    if (detail.status === 'completed') {
      completedStagesCount += 1;
    } else if (detail.status === 'in_progress') {
      inProgressStagesCount += 1;
    } else {
      notStartedStagesCount += 1;
    }
  }

  const totalStages = MODULE_STAGE_COUNT;
  const progressPercent = calculateProgressPercentage(completedStagesCount, totalStages);

  let status: ModuleStatus = 'not_started';
  if (completedStagesCount === totalStages) {
    status = 'completed';
  } else if (completedStagesCount > 0 || inProgressStagesCount > 0) {
    status = 'in_progress';
  }

  const confirmedLessons = dedupeKnownIds(input.learnConfirmedLessonIds, moduleMap.lessonIds);
  const completedActivities = dedupeKnownIds(
    input.completedPracticeActivityIds,
    moduleMap.practiceActivityIds
  );
  const attemptedActivities = dedupeKnownIds(
    [...(input.attemptedPracticeActivityIds ?? []), ...completedActivities],
    moduleMap.practiceActivityIds
  );

  return {
    levelId: moduleMap.levelId,
    moduleIndex: moduleMap.moduleIndex,
    moduleId: moduleMap.moduleId,
    moduleTitle: moduleMap.title,
    curriculumVersion: CURRICULUM_VERSION,
    status,
    stages,
    completedStagesCount,
    inProgressStagesCount,
    notStartedStagesCount,
    totalStages,
    progressPercent,
    learnSubProgress: {
      confirmedLessons: confirmedLessons.length,
      totalLessons: moduleMap.lessonIds.length,
    },
    practiceSubProgress: {
      completedActivities: completedActivities.length,
      attemptedActivities: attemptedActivities.length,
      totalActivities: moduleMap.practiceActivityIds.length,
      stageConfirmed: input.practiceConfirmed === true,
    },
    testSubProgress: {
      hasDedicatedQuizQuestions: moduleMap.hasDedicatedQuizQuestions,
      attemptsUsed: safeQuiz.attemptsUsed,
      maxAttempts: safeQuiz.maxAttempts,
      remainingAttempts: safeQuiz.remainingAttempts,
      bestScorePercent: safeQuiz.bestScorePercent,
      hasPassedAttempt: safeQuiz.hasPassedAttempt,
      hasPassedAndConfirmed: safeQuiz.hasPassedAndConfirmed,
      ...(!moduleMap.hasDedicatedQuizQuestions
        ? { blockedReason: 'missing_module_questions' as const }
        : {}),
    },
    applySubProgress: {
      summaryNonWhitespaceLength: getNonWhitespaceLength(input.applySummary),
      minRequiredLength: APPLY_SUMMARY_MIN_NON_WHITESPACE_CHARS,
      checklistDone: input.applyChecklistDone === true,
      capstoneReviewRequired: moduleMap.isCapstoneModule,
      capstoneReviewConfirmed: input.capstoneReviewConfirmed === true,
      submitted: stages.apply.status === 'completed',
    },
    updatedAt:
      typeof input.updatedAt === 'string' && !Number.isNaN(Date.parse(input.updatedAt))
        ? input.updatedAt
        : null,
  };
}

export interface CalculateLevelProgressParams {
  levelId: LevelId;
  moduleInputs?: ReadonlyArray<ModuleProgressInput>;
  quizSummariesByModule?: Partial<Record<number, ReadOnlyQuizModuleSummary>>;
  isEnrolledInFirestore?: boolean;
  legacyEnrollment?: {
    status?: 'enrolled' | 'in_progress' | 'completed';
    completedSteps?: MethodStepId[];
  } | null;
}

/**
 * Computes Level progress from all modules in the authoritative curriculum map.
 * Legacy Firestore `completedSteps` is preserved as separate metadata and is NEVER
 * auto-converted into module completion.
 */
export function calculateLevelProgress(
  params: CalculateLevelProgressParams
): LevelProgressSummary {
  const levelMap = getCurriculumLevelMap(params.levelId);
  const inputByModule = new Map<number, ModuleProgressInput>();

  if (Array.isArray(params.moduleInputs)) {
    for (const item of params.moduleInputs) {
      if (
        item &&
        item.levelId === params.levelId &&
        Number.isInteger(item.moduleIndex) &&
        item.moduleIndex >= 0 &&
        item.moduleIndex < levelMap.totalModules
      ) {
        inputByModule.set(item.moduleIndex, item);
      }
    }
  }

  const modules: ModuleProgressSummary[] = levelMap.modules.map((modMap) => {
    const modInput: ModuleProgressInput = inputByModule.get(modMap.moduleIndex) ?? {
      levelId: params.levelId,
      moduleIndex: modMap.moduleIndex,
    };
    const quizSummary = params.quizSummariesByModule?.[modMap.moduleIndex];
    return calculateModuleProgress(modInput, quizSummary);
  });

  let completedModulesCount = 0;
  let inProgressModulesCount = 0;
  let notStartedModulesCount = 0;
  let completedStagesCount = 0;

  for (const mod of modules) {
    completedStagesCount += mod.completedStagesCount;
    if (mod.status === 'completed') {
      completedModulesCount += 1;
    } else if (mod.status === 'in_progress') {
      inProgressModulesCount += 1;
    } else {
      notStartedModulesCount += 1;
    }
  }

  const totalModules = levelMap.totalModules;
  const totalStages = levelMap.totalStages;
  const progressPercent = calculateProgressPercentage(completedStagesCount, totalStages);

  const legacySteps = Array.isArray(params.legacyEnrollment?.completedSteps)
    ? params.legacyEnrollment!.completedSteps.filter((s) => VALID_STAGE_SET.has(s))
    : [];

  const legacyPresent = Boolean(params.legacyEnrollment);
  const hasEnrollment = Boolean(params.isEnrolledInFirestore || legacyPresent);

  let levelStatus: LevelProgressStatus = 'not_started';
  if (completedModulesCount === totalModules && totalModules > 0) {
    levelStatus = 'completed';
  } else if (completedStagesCount > 0 || inProgressModulesCount > 0) {
    levelStatus = 'in_progress';
  } else if (hasEnrollment) {
    levelStatus = 'enrolled';
  }

  return {
    levelId: levelMap.levelId,
    code: levelMap.code,
    nepaliTitle: levelMap.nepaliTitle,
    englishTitle: levelMap.englishTitle,
    curriculumVersion: CURRICULUM_VERSION,
    levelStatus,
    totalModules,
    completedModulesCount,
    inProgressModulesCount,
    notStartedModulesCount,
    totalStages,
    completedStagesCount,
    progressPercent,
    modules,
    legacyEnrollment: {
      present: legacyPresent,
      ...(params.legacyEnrollment?.status ? { legacyStatus: params.legacyEnrollment.status } : {}),
      legacyCompletedSteps: Array.from(new Set(legacySteps)),
    },
  };
}

export interface CalculatePlatformProgressParams {
  byLevel: Partial<Record<LevelId, Omit<CalculateLevelProgressParams, 'levelId'>>>;
}

/**
 * Computes overall platform progress across Basic (20) + Intermediate (25) + Advanced (40) = 85 stages.
 */
export function calculatePlatformProgress(
  params: CalculatePlatformProgressParams
): PlatformProgressSummary {
  const levels = {} as Record<LevelId, LevelProgressSummary>;
  let completedLevelsCount = 0;
  let totalModules = 0;
  let completedModulesCount = 0;
  let inProgressModulesCount = 0;
  let totalStages = 0;
  let completedStagesCount = 0;

  for (const levelId of VALID_LEVEL_IDS) {
    const levelInput = params.byLevel[levelId] ?? {};
    const summary = calculateLevelProgress({
      levelId,
      ...levelInput,
    });
    levels[levelId] = summary;
    totalModules += summary.totalModules;
    completedModulesCount += summary.completedModulesCount;
    inProgressModulesCount += summary.inProgressModulesCount;
    totalStages += summary.totalStages;
    completedStagesCount += summary.completedStagesCount;
    if (summary.levelStatus === 'completed') {
      completedLevelsCount += 1;
    }
  }

  return {
    curriculumVersion: CURRICULUM_VERSION,
    totalLevels: VALID_LEVEL_IDS.length,
    completedLevelsCount,
    totalModules,
    completedModulesCount,
    inProgressModulesCount,
    totalStages,
    completedStagesCount,
    overallProgressPercent: calculateProgressPercentage(completedStagesCount, totalStages),
    levels,
  };
}

export interface ExpectedActorScope {
  actorType: ProgressActorType;
  actorId: string;
  uid: string;
}

/**
 * Validates and sanitizes raw IndexedDB `moduleProgress` records so corrupted or
 * cross-actor rows never crash calculation or leak between signed-in UIDs and guests.
 */
export function parsePersistedModuleProgressRecord(
  raw: unknown,
  expectedActor: ExpectedActorScope
): PersistedModuleProgressRecord | null {
  if (!isPlainObject(raw)) return null;
  if (raw.actorId !== expectedActor.actorId) return null;
  if (raw.actorType !== expectedActor.actorType || raw.uid !== expectedActor.uid) return null;

  if (!isValidLevelId(raw.levelId)) return null;
  const moduleMap = getCurriculumModuleMap(raw.levelId, raw.moduleIndex);
  if (!moduleMap) return null;

  const expectedKey = `${expectedActor.actorId}__${moduleMap.levelId}__${moduleMap.moduleId}`;
  if (raw.progressKey !== expectedKey) return null;

  const learnLessonIds = Array.isArray(raw.learnLessonIds)
    ? dedupeKnownIds(
        raw.learnLessonIds.filter((x): x is string => typeof x === 'string'),
        moduleMap.lessonIds
      )
    : [];

  const applySummary =
    typeof raw.applySummary === 'string'
      ? raw.applySummary.slice(0, APPLY_SUMMARY_MAX_CHARS)
      : '';

  const createdAt =
    typeof raw.createdAt === 'string' && !Number.isNaN(Date.parse(raw.createdAt))
      ? raw.createdAt
      : typeof raw.updatedAt === 'string' && !Number.isNaN(Date.parse(raw.updatedAt))
      ? raw.updatedAt
      : new Date(0).toISOString();

  const updatedAt =
    typeof raw.updatedAt === 'string' && !Number.isNaN(Date.parse(raw.updatedAt))
      ? raw.updatedAt
      : createdAt;

  const syncStatus: ProgressSyncStatus =
    expectedActor.actorType === 'guest'
      ? 'local_only'
      : VALID_SYNC_STATUSES.has(raw.syncStatus as ProgressSyncStatus)
      ? (raw.syncStatus as ProgressSyncStatus)
      : 'local_only';

  return {
    progressKey: expectedKey,
    actorId: expectedActor.actorId,
    actorType: expectedActor.actorType,
    uid: expectedActor.uid,
    levelId: moduleMap.levelId,
    moduleIndex: moduleMap.moduleIndex,
    moduleId: moduleMap.moduleId,
    curriculumVersion:
      typeof raw.curriculumVersion === 'string' && raw.curriculumVersion.trim()
        ? raw.curriculumVersion
        : CURRICULUM_VERSION,
    learnLessonIds,
    learnConfirmed:
      learnLessonIds.length >= moduleMap.lessonIds.length && Boolean(raw.learnConfirmed),
    watchConfirmed: Boolean(raw.watchConfirmed),
    practiceConfirmed: Boolean(raw.practiceConfirmed),
    testConfirmed: moduleMap.hasDedicatedQuizQuestions && Boolean(raw.testConfirmed),
    applyConfirmed: Boolean(raw.applyConfirmed),
    applySummary,
    applyChecklistDone: Boolean(raw.applyChecklistDone),
    capstoneReviewConfirmed: Boolean(raw.capstoneReviewConfirmed),
    createdAt,
    updatedAt,
    syncStatus,
  };
}

/**
 * Validates and sanitizes raw IndexedDB `learnerResume` records against
 * actor scope and authoritative curriculum mappings.
 */
export function parsePersistedLearnerResumeRecord(
  raw: unknown,
  expectedActor: ExpectedActorScope,
  expectedResumeKey: string
): PersistedLearnerResumeRecord | null {
  if (!isPlainObject(raw)) return null;
  if (raw.resumeKey !== expectedResumeKey) return null;
  if (raw.actorId !== expectedActor.actorId) return null;
  if (raw.actorType !== expectedActor.actorType || raw.uid !== expectedActor.uid) return null;

  if (!isValidLevelId(raw.levelId)) return null;
  const moduleMap = getCurriculumModuleMap(raw.levelId, raw.lastModuleIndex);
  if (!moduleMap) return null;

  if (typeof raw.lastLessonId !== 'string' || !moduleMap.lessonIds.includes(raw.lastLessonId)) {
    return null;
  }

  if (!VALID_STAGE_SET.has(raw.lastStageId as MethodStepId)) {
    return null;
  }

  if (typeof raw.updatedAt !== 'string' || Number.isNaN(Date.parse(raw.updatedAt))) {
    return null;
  }

  return {
    resumeKey: expectedResumeKey,
    actorId: expectedActor.actorId,
    actorType: expectedActor.actorType,
    uid: expectedActor.uid,
    levelId: moduleMap.levelId,
    lastModuleIndex: moduleMap.moduleIndex,
    lastLessonId: raw.lastLessonId,
    lastStageId: raw.lastStageId as MethodStepId,
    updatedAt: raw.updatedAt,
  };
}
