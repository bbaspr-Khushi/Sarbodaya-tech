import {
  COURSE_LEVELS,
  CourseModule,
  LEARNING_METHOD_STEPS,
  LevelId,
  MethodStepId,
} from '../../data/platformContent';
import { getPracticeActivitiesForLevel, PracticeActivity } from '../../data/practiceActivities';
import { PROTOTYPE_QUIZ_QUESTIONS, PrototypeQuizQuestion } from '../../data/quizPrototypeData';

export const CURRICULUM_VERSION = '2026.1';

export const METHOD_STAGE_ORDER: readonly MethodStepId[] = LEARNING_METHOD_STEPS.map(
  (step) => step.id
);

export const VALID_LEVEL_IDS: readonly LevelId[] = ['basic', 'intermediate', 'advanced'];

export type ModuleQuizAvailability = 'available' | 'pending_approved_questions';

export interface CurriculumLessonMapping {
  lessonId: string;
  levelId: LevelId;
  moduleIndex: number;
  lessonIndex: number;
  title: string;
  practiceActivityId: string;
}

export interface CurriculumModuleMapping {
  levelId: LevelId;
  moduleIndex: number;
  moduleId: string; // e.g. 'm0', 'm7'
  title: string;
  detail: string;
  hasVideoUrl: boolean;
  hasResources: boolean;
  isCapstoneModule: boolean;
  lessons: CurriculumLessonMapping[];
  lessonIds: string[];
  practiceActivityIds: string[];
  quizQuestionIds: string[];
  hasDedicatedQuizQuestions: boolean;
  quizAvailability: ModuleQuizAvailability;
  totalStages: number;
}

export interface CurriculumLevelMapping {
  levelId: LevelId;
  code: string;
  nepaliTitle: string;
  englishTitle: string;
  totalModules: number;
  totalLessons: number;
  totalPracticeActivities: number;
  totalStages: number;
  hasCapstone: boolean;
  modules: CurriculumModuleMapping[];
  modulesMissingQuizQuestions: number[];
}

export interface CurriculumPlatformMapping {
  curriculumVersion: string;
  totalLevels: number;
  totalModules: number;
  totalLessons: number;
  totalPracticeActivities: number;
  totalStages: number;
  levels: Record<LevelId, CurriculumLevelMapping>;
}

function buildModuleMapping(
  levelId: LevelId,
  mod: CourseModule,
  moduleIndex: number,
  isCapstoneModule: boolean,
  levelActivities: PracticeActivity[],
  levelQuestions: PrototypeQuizQuestion[]
): CurriculumModuleMapping {
  const topics = mod.topics && mod.topics.length > 0 ? mod.topics : [mod.title];

  const lessons: CurriculumLessonMapping[] = topics.map((topicTitle, lessonIndex) => {
    const expectedId = `${levelId}-m${moduleIndex}-l${lessonIndex}`;
    const matchedActivity = levelActivities.find((act) => act.id === expectedId);
    if (!matchedActivity) {
      throw new Error(`Curriculum mapping error: missing Practice activity for ${expectedId}`);
    }
    return {
      lessonId: expectedId,
      levelId,
      moduleIndex,
      lessonIndex,
      title: topicTitle,
      practiceActivityId: matchedActivity.id,
    };
  });

  const moduleQuestions = levelQuestions.filter((q) => q.moduleIndex === moduleIndex);
  const hasDedicatedQuizQuestions = moduleQuestions.length > 0;

  return {
    levelId,
    moduleIndex,
    moduleId: `m${moduleIndex}`,
    title: mod.title,
    detail: mod.detail,
    hasVideoUrl: Boolean(mod.videoUrl && mod.videoUrl.trim()),
    hasResources: Boolean(mod.resources && mod.resources.length > 0),
    isCapstoneModule,
    lessons,
    lessonIds: lessons.map((l) => l.lessonId),
    practiceActivityIds: lessons.map((l) => l.practiceActivityId),
    quizQuestionIds: moduleQuestions.map((q) => q.id),
    hasDedicatedQuizQuestions,
    quizAvailability: hasDedicatedQuizQuestions
      ? 'available'
      : 'pending_approved_questions',
    totalStages: METHOD_STAGE_ORDER.length,
  };
}

function buildCurriculumMapping(): CurriculumPlatformMapping {
  const levelEntries = {} as Record<LevelId, CurriculumLevelMapping>;
  let totalModules = 0;
  let totalLessons = 0;
  let totalPracticeActivities = 0;
  let totalStages = 0;

  for (const level of COURSE_LEVELS) {
    const levelActivities = getPracticeActivitiesForLevel(level.id);
    const levelQuestions = PROTOTYPE_QUIZ_QUESTIONS[level.id] ?? [];
    const lastModuleIndex = level.modules.length - 1;

    const modules = level.modules.map((mod, moduleIndex) =>
      buildModuleMapping(
        level.id,
        mod,
        moduleIndex,
        Boolean(level.capstone && moduleIndex === lastModuleIndex),
        levelActivities,
        levelQuestions
      )
    );

    const levelLessons = modules.reduce((acc, m) => acc + m.lessons.length, 0);
    const levelPractices = modules.reduce((acc, m) => acc + m.practiceActivityIds.length, 0);
    const levelStages = modules.length * METHOD_STAGE_ORDER.length;
    const modulesMissingQuizQuestions = modules
      .filter((m) => !m.hasDedicatedQuizQuestions)
      .map((m) => m.moduleIndex);

    levelEntries[level.id] = {
      levelId: level.id,
      code: level.code,
      nepaliTitle: level.nepaliTitle,
      englishTitle: level.englishTitle,
      totalModules: modules.length,
      totalLessons: levelLessons,
      totalPracticeActivities: levelPractices,
      totalStages: levelStages,
      hasCapstone: Boolean(level.capstone),
      modules,
      modulesMissingQuizQuestions,
    };

    totalModules += modules.length;
    totalLessons += levelLessons;
    totalPracticeActivities += levelPractices;
    totalStages += levelStages;
  }

  return {
    curriculumVersion: CURRICULUM_VERSION,
    totalLevels: COURSE_LEVELS.length,
    totalModules,
    totalLessons,
    totalPracticeActivities,
    totalStages,
    levels: levelEntries,
  };
}

export const CURRICULUM_PLATFORM_MAP: CurriculumPlatformMapping = buildCurriculumMapping();

export function isValidLevelId(levelId: unknown): levelId is LevelId {
  return typeof levelId === 'string' && VALID_LEVEL_IDS.includes(levelId as LevelId);
}

export function getCurriculumMapping(): CurriculumPlatformMapping {
  return CURRICULUM_PLATFORM_MAP;
}

export function getCurriculumLevelMap(levelId: LevelId): CurriculumLevelMapping {
  return CURRICULUM_PLATFORM_MAP.levels[levelId];
}

export function getCurriculumModuleMap(
  levelId: unknown,
  moduleIndex: unknown
): CurriculumModuleMapping | null {
  if (!isValidLevelId(levelId)) return null;
  if (typeof moduleIndex !== 'number' || !Number.isInteger(moduleIndex) || moduleIndex < 0) {
    return null;
  }
  const levelMap = CURRICULUM_PLATFORM_MAP.levels[levelId];
  return levelMap.modules[moduleIndex] ?? null;
}

export function isValidModuleLocation(levelId: unknown, moduleIndex: unknown): boolean {
  return getCurriculumModuleMap(levelId, moduleIndex) !== null;
}

export function isValidLessonInModule(
  levelId: unknown,
  moduleIndex: unknown,
  lessonId: unknown
): boolean {
  if (typeof lessonId !== 'string' || !lessonId.trim()) return false;
  const mod = getCurriculumModuleMap(levelId, moduleIndex);
  if (!mod) return false;
  return mod.lessonIds.includes(lessonId);
}

export function findLessonLocation(
  lessonId: unknown
): { levelId: LevelId; moduleIndex: number; lessonIndex: number } | null {
  if (typeof lessonId !== 'string' || !lessonId.trim()) return null;
  for (const levelId of VALID_LEVEL_IDS) {
    const levelMap = CURRICULUM_PLATFORM_MAP.levels[levelId];
    for (const mod of levelMap.modules) {
      const lesson = mod.lessons.find((l) => l.lessonId === lessonId);
      if (lesson) {
        return {
          levelId,
          moduleIndex: mod.moduleIndex,
          lessonIndex: lesson.lessonIndex,
        };
      }
    }
  }
  return null;
}

export function getModuleQuizCoverage(levelId: LevelId, moduleIndex: number): {
  hasDedicatedQuestions: boolean;
  questionIds: string[];
  questionCount: number;
  availability: ModuleQuizAvailability;
} {
  const mod = getCurriculumModuleMap(levelId, moduleIndex);
  if (!mod) {
    return {
      hasDedicatedQuestions: false,
      questionIds: [],
      questionCount: 0,
      availability: 'pending_approved_questions',
    };
  }
  return {
    hasDedicatedQuestions: mod.hasDedicatedQuizQuestions,
    questionIds: [...mod.quizQuestionIds],
    questionCount: mod.quizQuestionIds.length,
    availability: mod.quizAvailability,
  };
}
