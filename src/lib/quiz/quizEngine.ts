import { CourseLevel, LevelId } from '../../data/platformContent';

export type QuizQuestionType = 'mcq' | 'true_false';
export type QuizDifficulty = 'easy' | 'medium' | 'challenging';

export interface QuizQuestion {
  id: string;
  levelId: LevelId;
  moduleIndex: number;
  moduleTitle: string;
  lessonRef: string;
  type: QuizQuestionType;
  difficulty: QuizDifficulty;
  prompt: string;
  options: string[];
  correctOptionIndex: number;
  explanation: string;
  explanationEn?: string;
}

export const PASSING_THRESHOLD_PERCENT = 70;
export const MAX_QUIZ_ATTEMPTS = 3;

export type QuestionAnswerStatus = 'correct' | 'incorrect' | 'unanswered';

export interface QuestionReviewResult {
  question: QuizQuestion;
  selectedOptionIndex: number | undefined;
  correctOptionIndex: number;
  status: QuestionAnswerStatus;
  pointsEarned: 0 | 1;
  selectedOptionText: string | null;
  correctOptionText: string;
}

export interface QuizScoringResult {
  totalQuestions: number;
  correctCount: number;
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

/**
 * Validates that every quiz question conforms to Step 07C-02 metadata rules:
 * unique ID, question text, type, options, valid correctOptionIndex, explanation,
 * course level, module reference, and difficulty.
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
    if (q.type !== 'mcq' && q.type !== 'true_false') {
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
    if (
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

/**
 * Deterministic Quiz Scoring Engine (Step 07C-02):
 * - Correct answer = 1 point
 * - Incorrect answer = 0 points
 * - Unanswered question = 0 points
 * - Percentage = Math.round((correctCount / totalQuestions) * 100)
 * - Passing threshold = 70%
 */
export function scoreQuizAttempt(
  questions: QuizQuestion[],
  selectedAnswers: Record<string, number | undefined>,
  passingThresholdPercent: number = PASSING_THRESHOLD_PERCENT
): QuizScoringResult {
  const totalQuestions = questions.length;
  let correctCount = 0;
  let incorrectCount = 0;
  let unansweredCount = 0;

  const questionResults: QuestionReviewResult[] = questions.map((question) => {
    const rawSelection = selectedAnswers[question.id];
    const hasValidSelection =
      typeof rawSelection === 'number' &&
      Number.isInteger(rawSelection) &&
      rawSelection >= 0 &&
      rawSelection < question.options.length;

    const correctOptionText = question.options[question.correctOptionIndex] ?? '';

    if (!hasValidSelection) {
      unansweredCount += 1;
      return {
        question,
        selectedOptionIndex: undefined,
        correctOptionIndex: question.correctOptionIndex,
        status: 'unanswered',
        pointsEarned: 0,
        selectedOptionText: null,
        correctOptionText,
      };
    }

    const isCorrect = rawSelection === question.correctOptionIndex;
    if (isCorrect) {
      correctCount += 1;
      return {
        question,
        selectedOptionIndex: rawSelection,
        correctOptionIndex: question.correctOptionIndex,
        status: 'correct',
        pointsEarned: 1,
        selectedOptionText: question.options[rawSelection] ?? null,
        correctOptionText,
      };
    }

    incorrectCount += 1;
    return {
      question,
      selectedOptionIndex: rawSelection,
      correctOptionIndex: question.correctOptionIndex,
      status: 'incorrect',
      pointsEarned: 0,
      selectedOptionText: question.options[rawSelection] ?? null,
      correctOptionText,
    };
  });

  const answeredCount = correctCount + incorrectCount;
  const pointsEarned = correctCount;
  const maxPoints = totalQuestions;
  const percentage = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
  const passed = totalQuestions > 0 && percentage >= passingThresholdPercent;

  return {
    totalQuestions,
    correctCount,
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
