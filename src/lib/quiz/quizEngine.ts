import { CourseLevel, LevelId } from '../../data/platformContent';

export type QuizQuestionType = 'mcq' | 'true_false' | 'multiple_select' | 'scenario';
export type QuizDifficulty = 'easy' | 'medium' | 'challenging';

export interface QuizQuestion {
  id: string;
  levelId: LevelId;
  moduleIndex: number;
  moduleTitle: string;
  lessonRef: string;
  type: QuizQuestionType;
  difficulty: QuizDifficulty;
  scenarioContext?: string;
  prompt: string;
  options: string[];
  correctOptionIndex: number;
  correctOptionIndices?: number[];
  explanation: string;
  explanationEn?: string;
}

export const PASSING_THRESHOLD_PERCENT = 70;
export const MAX_QUIZ_ATTEMPTS = 3;

export type QuestionAnswerStatus = 'correct' | 'partial' | 'incorrect' | 'unanswered';

export type QuizAnswerValue = number | number[] | undefined;

export interface QuestionReviewResult {
  question: QuizQuestion;
  selectedOptionIndex: number | undefined;
  selectedOptionIndices: number[];
  correctOptionIndex: number;
  correctOptionIndices: number[];
  status: QuestionAnswerStatus;
  pointsEarned: number;
  selectedOptionText: string | null;
  correctOptionText: string;
}

export interface QuizScoringResult {
  totalQuestions: number;
  correctCount: number;
  partialCount: number;
  incorrectCount: number;
  unansweredCount: number;
  answeredCount: number;
  pointsEarned: number;
  maxPoints: number;
  percentage: number;
  passed: boolean;
  passingThresholdPercent: number;
  questionResults: QuestionReviewResult[];
}

export interface QuestionValidationIssue {
  questionId: string;
  reason: string;
}

export interface QuestionValidationSummary {
  valid: boolean;
  validQuestions: QuizQuestion[];
  issues: QuestionValidationIssue[];
}

export interface FixtureCoverageReport {
  levelId: LevelId;
  totalModules: number;
  coveredModuleIndices: number[];
  missingModules: Array<{ moduleIndex: number; title: string }>;
  totalQuestions: number;
  missingEnglishExplanationsCount: number;
}

export function normalizeOptionIndices(
  indices: number[] | undefined,
  optionCount: number
): number[] {
  if (!Array.isArray(indices)) return [];
  return Array.from(
    new Set(
      indices.filter(
        (idx) => Number.isInteger(idx) && idx >= 0 && idx < optionCount
      )
    )
  ).sort((a, b) => a - b);
}

export function getExpectedOptionIndices(
  question: Pick<QuizQuestion, 'type' | 'options' | 'correctOptionIndex' | 'correctOptionIndices'>
): number[] {
  if (question.type === 'multiple_select') {
    const normalized = normalizeOptionIndices(
      question.correctOptionIndices,
      question.options.length
    );
    if (normalized.length > 0) return normalized;
  }
  if (
    Number.isInteger(question.correctOptionIndex) &&
    question.correctOptionIndex >= 0 &&
    question.correctOptionIndex < question.options.length
  ) {
    return [question.correctOptionIndex];
  }
  return [];
}

export function extractSelectedOptionIndices(
  question: Pick<QuizQuestion, 'type' | 'options'>,
  rawSelection: QuizAnswerValue
): number[] {
  if (Array.isArray(rawSelection)) {
    const normalized = normalizeOptionIndices(rawSelection, question.options.length);
    if (question.type === 'multiple_select') {
      return normalized;
    }
    return normalized.length > 0 ? [normalized[0]] : [];
  }
  if (
    typeof rawSelection === 'number' &&
    Number.isInteger(rawSelection) &&
    rawSelection >= 0 &&
    rawSelection < question.options.length
  ) {
    return [rawSelection];
  }
  return [];
}

export function isQuizQuestionAnswered(
  question: Pick<QuizQuestion, 'type' | 'options'>,
  rawSelection: QuizAnswerValue
): boolean {
  return extractSelectedOptionIndices(question, rawSelection).length > 0;
}

/**
 * Validates that every quiz question conforms to metadata rules:
 * unique ID, question text, supported type (mcq, true_false, multiple_select, scenario),
 * options, valid correct index/indices, explanation, module reference, and difficulty.
 */
export function validateQuizQuestionSet(questions: QuizQuestion[]): QuestionValidationSummary {
  const seenIds = new Set<string>();
  const validQuestions: QuizQuestion[] = [];
  const issues: QuestionValidationIssue[] = [];

  for (const q of questions) {
    const id = typeof q.id === 'string' ? q.id.trim() : '';
    if (!id) {
      issues.push({ questionId: '(missing-id)', reason: 'Question is missing a unique ID.' });
      continue;
    }
    if (seenIds.has(id)) {
      issues.push({ questionId: id, reason: `Duplicate question ID "${id}".` });
      continue;
    }
    seenIds.add(id);

    if (!q.prompt || !q.prompt.trim()) {
      issues.push({ questionId: id, reason: 'Question text (prompt) is empty.' });
      continue;
    }
    if (
      q.type !== 'mcq' &&
      q.type !== 'true_false' &&
      q.type !== 'multiple_select' &&
      q.type !== 'scenario'
    ) {
      issues.push({ questionId: id, reason: `Unsupported question type "${String(q.type)}".` });
      continue;
    }
    if (!Array.isArray(q.options) || q.options.length < 2) {
      issues.push({ questionId: id, reason: 'Question must provide at least 2 answer options.' });
      continue;
    }
    if (q.type === 'true_false' && q.options.length !== 2) {
      issues.push({
        questionId: id,
        reason: 'True / False questions must have exactly 2 options.',
      });
      continue;
    }
    if (q.type === 'multiple_select') {
      const expected = normalizeOptionIndices(q.correctOptionIndices, q.options.length);
      if (q.options.length < 3) {
        issues.push({
          questionId: id,
          reason: 'Multiple Select questions must provide at least 3 options.',
        });
        continue;
      }
      if (expected.length < 2) {
        issues.push({
          questionId: id,
          reason: 'Multiple Select questions must define at least 2 valid correctOptionIndices.',
        });
        continue;
      }
      if (expected.length >= q.options.length) {
        issues.push({
          questionId: id,
          reason: 'Multiple Select questions must include at least 1 distractor option.',
        });
        continue;
      }
    } else if (
      !Number.isInteger(q.correctOptionIndex) ||
      q.correctOptionIndex < 0 ||
      q.correctOptionIndex >= q.options.length
    ) {
      issues.push({ questionId: id, reason: 'correctOptionIndex is out of range.' });
      continue;
    }
    if (!q.explanation || !q.explanation.trim()) {
      issues.push({ questionId: id, reason: 'Question is missing an explanation.' });
      continue;
    }
    if (!q.moduleTitle || !q.moduleTitle.trim()) {
      issues.push({ questionId: id, reason: 'Question is missing a module reference.' });
      continue;
    }
    if (q.difficulty !== 'easy' && q.difficulty !== 'medium' && q.difficulty !== 'challenging') {
      issues.push({ questionId: id, reason: 'Question is missing a valid difficulty level.' });
      continue;
    }

    validQuestions.push(q);
  }

  return {
    valid: issues.length === 0 && validQuestions.length > 0,
    validQuestions,
    issues,
  };
}

/**
 * Audits curated question fixtures against existing COURSE_LEVELS modules
 * so missing module fixtures are transparently surfaced rather than invented.
 */
export function auditLevelFixtureCoverage(
  level: CourseLevel,
  questions: QuizQuestion[]
): FixtureCoverageReport {
  const coveredSet = new Set<number>();
  for (const q of questions) {
    if (q.levelId === level.id && q.moduleIndex >= 0 && q.moduleIndex < level.modules.length) {
      coveredSet.add(q.moduleIndex);
    }
  }

  const coveredModuleIndices = Array.from(coveredSet).sort((a, b) => a - b);
  const missingModules: Array<{ moduleIndex: number; title: string }> = [];

  level.modules.forEach((mod, idx) => {
    if (!coveredSet.has(idx)) {
      missingModules.push({ moduleIndex: idx, title: mod.title });
    }
  });

  const missingEnglishExplanationsCount = questions.filter(
    (q) => !q.explanationEn || !q.explanationEn.trim()
  ).length;

  return {
    levelId: level.id,
    totalModules: level.modules.length,
    coveredModuleIndices,
    missingModules,
    totalQuestions: questions.length,
    missingEnglishExplanationsCount,
  };
}

function roundTwoDecimals(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Deterministic Quiz Scoring Engine:
 * - Single-answer (mcq, true_false, scenario): Correct = 1, Incorrect/Unanswered = 0
 * - Multiple Select: Partial credit = max(0, (hits - wrongSelections) / totalRightOptions)
 *   rounded to 2 decimals. Full exact set = 1 ('correct'), 0 < pts < 1 ('partial'),
 *   0 pts with selection = 'incorrect', no selection = 'unanswered'.
 * - Percentage = Math.round((pointsEarned / totalQuestions) * 100)
 * - Passing threshold = 70%
 */
export function scoreQuizAttempt(
  questions: QuizQuestion[],
  selectedAnswers: Record<string, QuizAnswerValue>,
  passingThresholdPercent: number = PASSING_THRESHOLD_PERCENT
): QuizScoringResult {
  const totalQuestions = questions.length;
  let correctCount = 0;
  let partialCount = 0;
  let incorrectCount = 0;
  let unansweredCount = 0;
  let rawTotalPoints = 0;

  const questionResults: QuestionReviewResult[] = questions.map((question) => {
    const selectedIndices = extractSelectedOptionIndices(question, selectedAnswers[question.id]);
    const expectedIndices = getExpectedOptionIndices(question);
    const primaryCorrectIndex = expectedIndices[0] ?? question.correctOptionIndex;

    const correctOptionText = expectedIndices
      .map((idx) => question.options[idx] ?? '')
      .filter(Boolean)
      .join(' · ');

    if (selectedIndices.length === 0) {
      unansweredCount += 1;
      return {
        question,
        selectedOptionIndex: undefined,
        selectedOptionIndices: [],
        correctOptionIndex: primaryCorrectIndex,
        correctOptionIndices: expectedIndices,
        status: 'unanswered',
        pointsEarned: 0,
        selectedOptionText: null,
        correctOptionText,
      };
    }

    const selectedOptionText = selectedIndices
      .map((idx) => question.options[idx] ?? '')
      .filter(Boolean)
      .join(' · ');

    if (question.type === 'multiple_select') {
      const expectedSet = new Set(expectedIndices);
      const hits = selectedIndices.filter((idx) => expectedSet.has(idx)).length;
      const misses = selectedIndices.length - hits;
      const denom = Math.max(1, expectedIndices.length);

      if (hits === expectedIndices.length && misses === 0) {
        correctCount += 1;
        rawTotalPoints += 1;
        return {
          question,
          selectedOptionIndex: selectedIndices[0],
          selectedOptionIndices: selectedIndices,
          correctOptionIndex: primaryCorrectIndex,
          correctOptionIndices: expectedIndices,
          status: 'correct',
          pointsEarned: 1,
          selectedOptionText,
          correctOptionText,
        };
      }

      const pointsEarned = roundTwoDecimals(Math.max(0, (hits - misses) / denom));
      if (pointsEarned > 0) {
        partialCount += 1;
        rawTotalPoints += pointsEarned;
        return {
          question,
          selectedOptionIndex: selectedIndices[0],
          selectedOptionIndices: selectedIndices,
          correctOptionIndex: primaryCorrectIndex,
          correctOptionIndices: expectedIndices,
          status: 'partial',
          pointsEarned,
          selectedOptionText,
          correctOptionText,
        };
      }

      incorrectCount += 1;
      return {
        question,
        selectedOptionIndex: selectedIndices[0],
        selectedOptionIndices: selectedIndices,
        correctOptionIndex: primaryCorrectIndex,
        correctOptionIndices: expectedIndices,
        status: 'incorrect',
        pointsEarned: 0,
        selectedOptionText,
        correctOptionText,
      };
    }

    const picked = selectedIndices[0];
    if (picked === primaryCorrectIndex) {
      correctCount += 1;
      rawTotalPoints += 1;
      return {
        question,
        selectedOptionIndex: picked,
        selectedOptionIndices: [picked],
        correctOptionIndex: primaryCorrectIndex,
        correctOptionIndices: [primaryCorrectIndex],
        status: 'correct',
        pointsEarned: 1,
        selectedOptionText: question.options[picked] ?? null,
        correctOptionText,
      };
    }

    incorrectCount += 1;
    return {
      question,
      selectedOptionIndex: picked,
      selectedOptionIndices: [picked],
      correctOptionIndex: primaryCorrectIndex,
      correctOptionIndices: [primaryCorrectIndex],
      status: 'incorrect',
      pointsEarned: 0,
      selectedOptionText: question.options[picked] ?? null,
      correctOptionText,
    };
  });

  const answeredCount = correctCount + partialCount + incorrectCount;
  const pointsEarned = roundTwoDecimals(rawTotalPoints);
  const maxPoints = totalQuestions;
  const percentage = totalQuestions > 0 ? Math.round((pointsEarned / totalQuestions) * 100) : 0;
  const passed = totalQuestions > 0 && percentage >= passingThresholdPercent;

  return {
    totalQuestions,
    correctCount,
    partialCount,
    incorrectCount,
    unansweredCount,
    answeredCount,
    pointsEarned,
    maxPoints,
    percentage,
    passed,
    passingThresholdPercent,
    questionResults,
  };
}
