import { COURSE_LEVELS, LevelId } from '../../data/platformContent';
import {
  MASTER_EXAM_QUESTIONS,
  MasterExamQuestion,
  MasterExamQuestionType,
} from '../../data/masterExamData';

export const MASTER_EXAM_TOTAL_QUESTIONS = MASTER_EXAM_QUESTIONS.length;
export const MASTER_EXAM_QUESTIONS_PER_LEVEL = 10;
export const MASTER_EXAM_PASS_PERCENT = 60;

export type MasterExamAnswers = Record<string, number[]>;

export type CarriedOverLevelScores = Partial<Record<'basic' | 'intermediate', number>>;

export interface MasterExamQuestionResult {
  questionId: string;
  levelId: LevelId;
  moduleIndex: number;
  moduleTitle: string;
  type: MasterExamQuestionType;
  selectedIndices: number[];
  correctIndices: number[];
  isCorrect: boolean;
  isCarriedOver?: boolean;
}

export type LevelDiagnosticBand = 'strong' | 'moderate' | 'needs_review';

export interface LevelDiagnosticResult {
  levelId: LevelId;
  levelCode: string;
  nepaliTitle: string;
  englishTitle: string;
  totalQuestions: number;
  correctCount: number;
  percentage: number;
  band: LevelDiagnosticBand;
  needsRevision: boolean;
  isCarriedOver?: boolean;
  feedbackNepali: string;
  missedModuleIndices: number[];
  recommendedModules: {
    moduleIndex: number;
    title: string;
  }[];
}

export interface MasterExamGradeResult {
  assessmentLevel?: LevelId;
  totalQuestions: number;
  totalCorrect: number;
  scorePercent: number;
  passed: boolean;
  passThresholdPercent: number;
  questionResults: MasterExamQuestionResult[];
  levelBreakdown: Record<LevelId, LevelDiagnosticResult>;
  recommendedLevelIds: LevelId[];
}

export interface LevelAssessmentGradeResult extends MasterExamGradeResult {
  assessmentLevel: LevelId;
  includedLevels: LevelId[];
}

export interface CourseEligibilityInput {
  platformLevels?: Partial<Record<LevelId, { levelStatus?: string } | undefined>> | null;
  enrollments?: Partial<Record<LevelId, { status?: string } | undefined>> | null;
}

export interface LevelCourseEligibility {
  level: LevelId;
  eligible: boolean;
  basicCompleted: boolean;
  intermediateCompleted: boolean;
  advancedCompleted: boolean;
  missingLevels: LevelId[];
}

export type NepalPhoneValidationResult =
  | { valid: true; normalized: string; localTenDigit: string }
  | { valid: false; error: string };

export interface CertificateLevelDisplayMeta {
  level: LevelId;
  englishLabel: string;
  nepaliLabel: string;
  courseTitleLabel: string;
  badgeText: string;
  certificateHeadingNepali: string;
  certificateSubheadingEnglish: string;
  completionDescriptionNepali: string;
  assessmentTitleNepali: string;
  printButtonLabel: string;
  passContinueMessageNepali: string;
  nextLevel?: LevelId;
  nextLevelButtonLabel?: string;
}

export function normalizeSelectedIndices(indices: number[] | undefined): number[] {
  if (!Array.isArray(indices)) return [];
  return Array.from(
    new Set(indices.filter((n) => Number.isInteger(n) && n >= 0))
  ).sort((a, b) => a - b);
}

export function isMasterQuestionAnswered(
  question: MasterExamQuestion,
  selectedIndices: number[] | undefined
): boolean {
  const normalized = normalizeSelectedIndices(selectedIndices);
  if (question.type === 'multiple_select') {
    return normalized.length >= 1;
  }
  return normalized.length === 1;
}

export function getUnansweredQuestionNumbers(
  questions: MasterExamQuestion[],
  answers: MasterExamAnswers,
  carriedLevels?: ReadonlySet<LevelId> | ReadonlyArray<LevelId>
): number[] {
  const carriedSet = carriedLevels
    ? carriedLevels instanceof Set
      ? carriedLevels
      : new Set(carriedLevels)
    : null;
  const missing: number[] = [];
  questions.forEach((q, idx) => {
    if (carriedSet?.has(q.levelId)) return;
    if (!isMasterQuestionAnswered(q, answers[q.id])) {
      missing.push(idx + 1);
    }
  });
  return missing;
}

export function isMasterAnswerCorrect(
  question: MasterExamQuestion,
  selectedIndices: number[] | undefined
): boolean {
  const selected = normalizeSelectedIndices(selectedIndices);
  const expected = normalizeSelectedIndices(question.correctOptionIndices);

  if (question.type === 'single_choice' || question.type === 'true_false') {
    return selected.length === 1 && expected.length === 1 && selected[0] === expected[0];
  }

  // Multiple Select: strict exact set match required (0 marks for partial or extra options)
  if (selected.length !== expected.length || expected.length === 0) {
    return false;
  }
  return expected.every((idx, i) => selected[i] === idx);
}

function buildLevelFeedbackNepali(
  levelId: LevelId,
  correctCount: number,
  totalQuestions: number
): { band: LevelDiagnosticBand; needsRevision: boolean; feedbackNepali: string } {
  if (totalQuestions === 0) {
    return {
      band: 'strong',
      needsRevision: false,
      feedbackNepali: 'यो तह यस मूल्याङ्कन दायराभित्र समावेश छैन।',
    };
  }
  if (correctCount >= 8) {
    const label =
      levelId === 'basic'
        ? 'आधारभूत तह (Basic)'
        : levelId === 'intermediate'
          ? 'मध्यम तह (Intermediate)'
          : 'उच्च तह (Advanced – शिक्षक र शिक्षाकर्मी)';
    return {
      band: 'strong',
      needsRevision: false,
      feedbackNepali: `${label} मा उत्कृष्ट बुझाइ (${correctCount}/${totalQuestions})। थप गहिरो अभ्यासका लागि जुनसुकै बेला पाठ दोहोर्‍याउन सक्नुहुन्छ।`,
    };
  }
  if (correctCount >= 6) {
    return {
      band: 'moderate',
      needsRevision: true,
      feedbackNepali: `सन्तोषजनक नतिजा (${correctCount}/${totalQuestions}), तर अझ स्पष्टताका लागि छुटेका प्रश्नसँग सम्बन्धित मोड्युल पुनः अध्ययन गर्न सिफारिस गरिन्छ।`,
    };
  }
  return {
    band: 'needs_review',
    needsRevision: true,
    feedbackNepali: `यस तहमा (${correctCount}/${totalQuestions}) पुनः अध्ययन आवश्यक देखियो। तल दिइएको कोर्स लिङ्क र सिफारिस गरिएका मोड्युलहरू खोलेर अभ्यास गर्नुहोस्।`,
  };
}

export function getIncludedLevelsForCertificateLevel(level: LevelId): LevelId[] {
  if (level === 'basic') return ['basic'];
  if (level === 'intermediate') return ['basic', 'intermediate'];
  return ['basic', 'intermediate', 'advanced'];
}

export function getQuestionsForCertificateLevel(
  level: LevelId,
  allQuestions: MasterExamQuestion[] = MASTER_EXAM_QUESTIONS
): MasterExamQuestion[] {
  const included = new Set(getIncludedLevelsForCertificateLevel(level));
  return allQuestions.filter((q) => included.has(q.levelId));
}

export function gradeMasterExam(
  answers: MasterExamAnswers,
  questions: MasterExamQuestion[] = MASTER_EXAM_QUESTIONS,
  carriedScores?: CarriedOverLevelScores
): MasterExamGradeResult {
  const isLevelCarried = (levelId: LevelId): boolean =>
    (levelId === 'basic' || levelId === 'intermediate') &&
    typeof carriedScores?.[levelId] === 'number' &&
    Number.isFinite(carriedScores[levelId]);

  const questionResults: MasterExamQuestionResult[] = questions.map((q) => {
    const carried = isLevelCarried(q.levelId);
    const selectedIndices = carried ? [] : normalizeSelectedIndices(answers[q.id]);
    const correctIndices = normalizeSelectedIndices(q.correctOptionIndices);
    const isCorrect = carried ? false : isMasterAnswerCorrect(q, selectedIndices);
    return {
      questionId: q.id,
      levelId: q.levelId,
      moduleIndex: q.moduleIndex,
      moduleTitle: q.moduleTitle,
      type: q.type,
      selectedIndices,
      correctIndices,
      isCorrect,
      ...(carried ? { isCarriedOver: true } : {}),
    };
  });

  const levelIds: LevelId[] = ['basic', 'intermediate', 'advanced'];
  const levelBreakdown = {} as Record<LevelId, LevelDiagnosticResult>;
  const recommendedLevelIds: LevelId[] = [];
  let totalCorrect = 0;

  for (const levelId of levelIds) {
    const levelMeta = COURSE_LEVELS.find((l) => l.id === levelId)!;
    const levelItems = questionResults.filter((r) => r.levelId === levelId);
    const totalQuestions = levelItems.length;
    const carried =
      totalQuestions > 0 &&
      (levelId === 'basic' || levelId === 'intermediate') &&
      isLevelCarried(levelId);

    if (carried) {
      const rawCarried = carriedScores![levelId as 'basic' | 'intermediate']!;
      const correctCount = Math.max(0, Math.min(totalQuestions, Math.round(rawCarried)));
      totalCorrect += correctCount;
      const percentage = Math.round((correctCount / totalQuestions) * 100);
      const band: LevelDiagnosticBand =
        correctCount >= 8 ? 'strong' : correctCount >= 6 ? 'moderate' : 'needs_review';
      const label = levelId === 'basic' ? 'आधारभूत तह (Basic)' : 'मध्यम तह (Intermediate)';

      levelBreakdown[levelId] = {
        levelId,
        levelCode: levelMeta.code,
        nepaliTitle: levelMeta.nepaliTitle,
        englishTitle: levelMeta.englishTitle,
        totalQuestions,
        correctCount,
        percentage,
        band,
        needsRevision: false,
        isCarriedOver: true,
        feedbackNepali: `${label} अघिल्लो उत्तीर्ण परीक्षाबाट स्वतः मान्यता प्राप्त (${correctCount}/${totalQuestions})। यो खण्ड पुनः दिन आवश्यक परेन।`,
        missedModuleIndices: [],
        recommendedModules: [],
      };
      continue;
    }

    const correctCount = levelItems.filter((r) => r.isCorrect).length;
    totalCorrect += correctCount;
    const percentage =
      totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;

    const missedModuleIndices = Array.from(
      new Set(levelItems.filter((r) => !r.isCorrect).map((r) => r.moduleIndex))
    ).sort((a, b) => a - b);

    const recommendedModules = missedModuleIndices.map((mIdx) => ({
      moduleIndex: mIdx,
      title: levelMeta.modules[mIdx]?.title ?? `Module ${mIdx + 1}`,
    }));

    const { band, needsRevision, feedbackNepali } = buildLevelFeedbackNepali(
      levelId,
      correctCount,
      totalQuestions
    );
    if (totalQuestions > 0 && needsRevision) {
      recommendedLevelIds.push(levelId);
    }

    levelBreakdown[levelId] = {
      levelId,
      levelCode: levelMeta.code,
      nepaliTitle: levelMeta.nepaliTitle,
      englishTitle: levelMeta.englishTitle,
      totalQuestions,
      correctCount,
      percentage,
      band,
      needsRevision,
      feedbackNepali,
      missedModuleIndices,
      recommendedModules,
    };
  }

  const totalQuestions = questionResults.length;
  const scorePercent =
    totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0;
  const passed = totalQuestions > 0 && scorePercent >= MASTER_EXAM_PASS_PERCENT;

  return {
    totalQuestions,
    totalCorrect,
    scorePercent,
    passed,
    passThresholdPercent: MASTER_EXAM_PASS_PERCENT,
    questionResults,
    levelBreakdown,
    recommendedLevelIds,
  };
}

export function gradeLevelAssessment(
  level: LevelId,
  answers: MasterExamAnswers,
  allQuestions: MasterExamQuestion[] = MASTER_EXAM_QUESTIONS,
  carriedScores?: CarriedOverLevelScores
): LevelAssessmentGradeResult {
  const levelQuestions = getQuestionsForCertificateLevel(level, allQuestions);
  const graded = gradeMasterExam(answers, levelQuestions, carriedScores);
  return {
    ...graded,
    assessmentLevel: level,
    includedLevels: getIncludedLevelsForCertificateLevel(level),
  };
}

export function evaluateCourseRequirementsForLevel(
  level: LevelId,
  input: CourseEligibilityInput
): LevelCourseEligibility {
  const basicCompleted =
    input.platformLevels?.basic?.levelStatus === 'completed' ||
    input.enrollments?.basic?.status === 'completed';

  const intermediateOwnCompleted =
    input.platformLevels?.intermediate?.levelStatus === 'completed' ||
    input.enrollments?.intermediate?.status === 'completed';

  const advancedOwnCompleted =
    input.platformLevels?.advanced?.levelStatus === 'completed' ||
    input.enrollments?.advanced?.status === 'completed';

  const intermediateCompleted = basicCompleted && intermediateOwnCompleted;
  const advancedCompleted = intermediateCompleted && advancedOwnCompleted;

  const missingLevels: LevelId[] = [];
  if (!basicCompleted) missingLevels.push('basic');
  if ((level === 'intermediate' || level === 'advanced') && !intermediateOwnCompleted) {
    missingLevels.push('intermediate');
  }
  if (level === 'advanced' && !advancedOwnCompleted) {
    missingLevels.push('advanced');
  }

  const eligible =
    level === 'basic'
      ? basicCompleted
      : level === 'intermediate'
        ? intermediateCompleted
        : advancedCompleted;

  return {
    level,
    eligible,
    basicCompleted,
    intermediateCompleted,
    advancedCompleted,
    missingLevels,
  };
}

const NEPALI_DIGIT_MAP: Record<string, string> = {
  '०': '0',
  '१': '1',
  '२': '2',
  '३': '3',
  '४': '4',
  '५': '5',
  '६': '6',
  '७': '7',
  '८': '8',
  '९': '9',
};

export function normalizeAndValidateNepalPhone(rawPhone: string): NepalPhoneValidationResult {
  const trimmed = typeof rawPhone === 'string' ? rawPhone.trim() : '';
  if (!trimmed) {
    return {
      valid: false,
      error: 'कृपया प्रमाणपत्र अभिलेखका लागि नेपालको मोबाइल नम्बर प्रविष्ट गर्नुहोस्।',
    };
  }

  const asciiDigitsNormalized = trimmed
    .replace(/[०-९]/g, (ch) => NEPALI_DIGIT_MAP[ch] ?? ch)
    .replace(/[\s\-().]/g, '');

  const match = /^(?:\+?977)?(9[678]\d{8})$/.exec(asciiDigitsNormalized);
  if (!match) {
    return {
      valid: false,
      error:
        'मान्य नेपाली मोबाइल नम्बर प्रविष्ट गर्नुहोस् (जस्तै: 98XXXXXXXX वा +97798XXXXXXXX, १० अङ्कको 96/97/98 बाट सुरु हुने)।',
    };
  }

  const localTenDigit = match[1];
  return {
    valid: true,
    localTenDigit,
    normalized: `+977${localTenDigit}`,
  };
}

export function getCertificateLevelDisplayInfo(level: LevelId): CertificateLevelDisplayMeta {
  if (level === 'basic') {
    return {
      level: 'basic',
      englishLabel: 'Basic Level',
      nepaliLabel: 'आधारभूत तह (Basic Level)',
      courseTitleLabel: 'Basic — AI Literacy & Practical Use',
      badgeText: 'Basic · आधारभूत तह',
      certificateHeadingNepali: 'AI आधारभूत तह (Basic Level) सफलता प्रमाणपत्र',
      certificateSubheadingEnglish: 'Certificate of Basic AI Literacy & Practical Completion',
      completionDescriptionNepali:
        'ले Sarbodaya Tech – Ai Sikau द्वारा सञ्चालित Basic Level (आधारभूत तह — AI साक्षरता र व्यावहारिक प्रयोग) पाठ्यक्रम तथा मूल्याङ्कन परीक्षा सफलतापूर्वक पूरा गर्नुभएको छ।',
      assessmentTitleNepali: 'Basic तह मूल्याङ्कन (१० प्रश्न · ६०% उत्तीर्ण)',
      printButtonLabel: 'Basic प्रमाणपत्र प्रिन्ट गर्नुहोस् (Print Basic Certificate)',
      passContinueMessageNepali:
        'बधाई छ! तपाईंले Basic Level सफलतापूर्वक पूरा गर्नुभयो। अब तपाईं Basic Level को Certificate प्रिन्ट गर्न सक्नुहुन्छ। यदि तपाईं अझै सिक्न चाहनुहुन्छ भने Intermediate Level तर्फ अगाडि बढ्नुहोस्।',
      nextLevel: 'intermediate',
      nextLevelButtonLabel: 'अर्को तहमा जानुहोस् (Intermediate Level)',
    };
  }

  if (level === 'intermediate') {
    return {
      level: 'intermediate',
      englishLabel: 'Intermediate Level',
      nepaliLabel: 'मध्यम तह (Intermediate Level)',
      courseTitleLabel: 'Intermediate — AI Productivity & Professional Skills',
      badgeText: 'Intermediate · मध्यम तह',
      certificateHeadingNepali: 'AI मध्यम तह (Intermediate Level) सफलता प्रमाणपत्र',
      certificateSubheadingEnglish:
        'Certificate of Intermediate AI Productivity & Cumulative Mastery',
      completionDescriptionNepali:
        'ले Sarbodaya Tech – Ai Sikau द्वारा सञ्चालित Basic र Intermediate Level (मध्यम तह — AI उत्पादकत्व र व्यावसायिक सीप) पाठ्यक्रम तथा संचयी मूल्याङ्कन परीक्षा सफलतापूर्वक पूरा गर्नुभएको छ।',
      assessmentTitleNepali:
        'Intermediate तह संचयी मूल्याङ्कन (२० प्रश्न: Basic + Intermediate · ६०% उत्तीर्ण)',
      printButtonLabel:
        'Intermediate प्रमाणपत्र प्रिन्ट गर्नुहोस् (Print Intermediate Certificate)',
      passContinueMessageNepali:
        'बधाई छ! तपाईंले Intermediate Level सफलतापूर्वक पूरा गर्नुभयो। अब तपाईं Intermediate Level को Certificate प्रिन्ट गर्न सक्नुहुन्छ। यदि तपाईं अझै सिक्न चाहनुहुन्छ भने Advanced Level तर्फ अगाडि बढ्नुहोस्।',
      nextLevel: 'advanced',
      nextLevelButtonLabel: 'अर्को तहमा जानुहोस् (Advanced Level)',
    };
  }

  return {
    level: 'advanced',
    englishLabel: 'Advanced / Master Level',
    nepaliLabel: 'उच्च तह / मास्टर (Advanced / Master Level)',
    courseTitleLabel: 'Advanced — AI Reasoning, Concept Automation & Innovation',
    badgeText: 'Advanced / Master · उच्च तह',
    certificateHeadingNepali: 'AI उच्च तह (Advanced / Master) सफलता प्रमाणपत्र',
    certificateSubheadingEnglish:
      'Certificate of Advanced AI Mastery & Educator Innovation',
    completionDescriptionNepali:
      'ले Sarbodaya Tech – Ai Sikau द्वारा सञ्चालित Basic, Intermediate र Advanced (शिक्षक-केन्द्रित) तीनवटै तहको पाठ्यक्रम तथा २६-प्रश्नीय Master परीक्षा सफलतापूर्वक उत्तीर्ण गर्नुभएको छ।',
    assessmentTitleNepali:
      'Advanced / Master २६-प्रश्नीय परीक्षा (Basic + Intermediate + Advanced · ६०% उत्तीर्ण)',
    printButtonLabel:
      'Advanced / Master प्रमाणपत्र प्रिन्ट गर्नुहोस् (Print Advanced / Master Certificate)',
    passContinueMessageNepali:
      'बधाई छ! तपाईंले Basic, Intermediate र Advanced सहितको Master परीक्षा सफलतापूर्वक पूरा गर्नुभयो। अब तपाईं Advanced / Master Certificate प्रिन्ट गर्न सक्नुहुन्छ।',
  };
}

export function getMasterExamDistributionSummary(
  questions: MasterExamQuestion[] = MASTER_EXAM_QUESTIONS
): {
  total: number;
  byLevel: Record<LevelId, number>;
  byType: Record<MasterExamQuestionType, number>;
} {
  const byLevel: Record<LevelId, number> = { basic: 0, intermediate: 0, advanced: 0 };
  const byType: Record<MasterExamQuestionType, number> = {
    single_choice: 0,
    multiple_select: 0,
    true_false: 0,
  };
  for (const q of questions) {
    byLevel[q.levelId] += 1;
    byType[q.type] += 1;
  }
  return {
    total: questions.length,
    byLevel,
    byType,
  };
}

export interface LevelAttemptScoreSummary {
  attemptId: string;
  assessmentLevel?: LevelId;
  totalQuestions: number;
  totalCorrect: number;
  scorePercent: number;
  passed: boolean;
}

export function getAttemptsForLevel<T extends LevelAttemptScoreSummary>(
  attempts: ReadonlyArray<T>,
  level: LevelId
): T[] {
  return attempts.filter((a) => (a.assessmentLevel ?? 'advanced') === level);
}

export function getBestAttemptForLevel<T extends LevelAttemptScoreSummary>(
  attempts: ReadonlyArray<T>,
  level: LevelId
): T | null {
  const levelAttempts = getAttemptsForLevel(attempts, level);
  if (levelAttempts.length === 0) return null;
  let best = levelAttempts[0];
  for (let i = 1; i < levelAttempts.length; i += 1) {
    const candidate = levelAttempts[i];
    if (
      candidate.scorePercent > best.scorePercent ||
      (candidate.scorePercent === best.scorePercent && candidate.totalCorrect > best.totalCorrect)
    ) {
      best = candidate;
    }
  }
  return best;
}

export function findValidCertificateForLevel<
  T extends { certificateLevel?: LevelId; status: string }
>(certificates: ReadonlyArray<T>, level: LevelId): T | null {
  return (
    certificates.find(
      (cert) => (cert.certificateLevel ?? 'advanced') === level && cert.status === 'valid'
    ) ?? null
  );
}

export interface CarriedScoreAttemptSummary extends LevelAttemptScoreSummary {
  basicScore?: number;
  intermediateScore?: number;
  advancedScore?: number;
}

/**
 * Resolves previously passed section scores (Basic for Intermediate/Advanced,
 * Intermediate for Advanced) so learners skip re-answering already-passed sections.
 * Preserves the exact cumulative 20/30 question scoring model and Firestore rules.
 */
export function resolveCarriedOverScoresForLevel(
  targetLevel: LevelId,
  attempts: ReadonlyArray<CarriedScoreAttemptSummary>,
  validCertificates: Partial<Record<LevelId, { status: string } | null | undefined>> = {}
): CarriedOverLevelScores {
  const carried: CarriedOverLevelScores = {};
  if (targetLevel === 'basic') return carried;

  const clampScore = (val: unknown): number | null => {
    if (typeof val !== 'number' || !Number.isFinite(val)) return null;
    return Math.max(0, Math.min(MASTER_EXAM_QUESTIONS_PER_LEVEL, Math.round(val)));
  };

  // Basic section (Q1-10) can be carried into Intermediate or Advanced
  const passedBasicAttempts = attempts.filter(
    (a) => (a.assessmentLevel ?? 'advanced') === 'basic' && a.passed
  );
  if (passedBasicAttempts.length > 0) {
    let bestBasicScore = 0;
    for (const a of passedBasicAttempts) {
      const s = clampScore(a.basicScore ?? a.totalCorrect);
      if (s !== null && s > bestBasicScore) bestBasicScore = s;
    }
    carried.basic = bestBasicScore > 0 ? bestBasicScore : 6;
  } else if (validCertificates.basic?.status === 'valid') {
    carried.basic = 6;
  } else {
    const passedHigherBasic = attempts
      .filter((a) => {
        const lvl = a.assessmentLevel ?? 'advanced';
        return (lvl === 'intermediate' || lvl === 'advanced') && a.passed && clampScore(a.basicScore) !== null;
      })
      .map((a) => clampScore(a.basicScore)!)
      .sort((a, b) => b - a);
    if (passedHigherBasic.length > 0) {
      carried.basic = passedHigherBasic[0];
    }
  }

  // Intermediate section (Q11-20) can be carried into Advanced
  if (targetLevel === 'advanced') {
    const passedIntAttempts = attempts.filter(
      (a) => (a.assessmentLevel ?? 'advanced') === 'intermediate' && a.passed
    );
    if (passedIntAttempts.length > 0) {
      let bestIntScore: number | null = null;
      for (const a of passedIntAttempts) {
        const s = clampScore(a.intermediateScore);
        if (s !== null && (bestIntScore === null || s > bestIntScore)) bestIntScore = s;
      }
      if (bestIntScore !== null) {
        carried.intermediate = bestIntScore;
      } else if (validCertificates.intermediate?.status === 'valid') {
        carried.intermediate = 6;
      }
    } else if (validCertificates.intermediate?.status === 'valid') {
      carried.intermediate = 6;
    } else {
      const passedAdvInt = attempts
        .filter((a) => (a.assessmentLevel ?? 'advanced') === 'advanced' && a.passed && clampScore(a.intermediateScore) !== null)
        .map((a) => clampScore(a.intermediateScore)!)
        .sort((a, b) => b - a);
      if (passedAdvInt.length > 0) {
        carried.intermediate = passedAdvInt[0];
      }
    }
  }

  return carried;
}


