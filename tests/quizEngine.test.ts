import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { COURSE_LEVELS } from '../src/data/platformContent';
import { PROTOTYPE_QUIZ_QUESTIONS } from '../src/data/quizPrototypeData';
import {
  auditLevelFixtureCoverage,
  isQuizQuestionAnswered,
  MAX_QUIZ_ATTEMPTS,
  PASSING_THRESHOLD_PERCENT,
  QuizQuestion,
  scoreQuizAttempt,
  validateQuizQuestionSet,
} from '../src/lib/quiz/quizEngine';
import {
  IndexedDbQuizAttemptAdapter,
} from '../src/lib/quiz/quizAttemptAdapter';
import {
  PersistedQuizAttemptRecord,
  QuizAttemptDatabaseAdapter,
} from '../src/lib/localDb';
import { CLOUD_PRACTICE_SYNC_ENABLED } from '../src/lib/syncManager';

class TestQuizAttemptDb implements QuizAttemptDatabaseAdapter {
  private readonly store = new Map<string, PersistedQuizAttemptRecord>();
  isSupported(): boolean {
    return true;
  }
  async getQuizAttemptsByScopeRaw(scopeKey: string): Promise<unknown[]> {
    return Array.from(this.store.values()).filter((r) => r.scopeKey === scopeKey);
  }
  async saveQuizAttemptTransaction(params: {
    scopeKey: string;
    maxAttempts: number;
    buildRecord: (attemptNumber: number) => PersistedQuizAttemptRecord;
    submissionId: string;
    isValidRecordForScope: (raw: unknown) => boolean;
  }) {
    const valid = Array.from(this.store.values()).filter(
      (r) => r.scopeKey === params.scopeKey && params.isValidRecordForScope(r)
    );
    const dup = Array.from(this.store.values()).some(
      (r) => r.submissionId === params.submissionId
    );
    if (dup) {
      return { ok: false as const, reason: 'duplicate_submission' as const, totalInScope: valid.length };
    }
    if (valid.length >= params.maxAttempts) {
      return { ok: false as const, reason: 'max_attempts_reached' as const, totalInScope: valid.length };
    }
    const rec = params.buildRecord(valid.length + 1);
    this.store.set(rec.id, rec);
    return { ok: true as const, record: rec, totalInScope: valid.length + 1 };
  }
  async updateQuizAttemptCompletionTransaction(
    attemptId: string,
    scopeKey: string,
    persistedToFirestore: boolean
  ): Promise<PersistedQuizAttemptRecord | null> {
    const rec = this.store.get(attemptId);
    if (!rec || rec.scopeKey !== scopeKey) return null;
    const updated: PersistedQuizAttemptRecord = {
      ...rec,
      completionConfirmed: true,
      completionPersistedToFirestore: rec.completionPersistedToFirestore || persistedToFirestore,
    };
    this.store.set(attemptId, updated);
    return updated;
  }
}

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function makeSyntheticQuestions(count: number): QuizQuestion[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `syn-q-${idx + 1}`,
    levelId: 'basic',
    moduleIndex: 0,
    moduleTitle: 'Synthetic Module',
    lessonRef: `Lesson ${idx + 1}`,
    type: idx % 2 === 0 ? 'mcq' : 'true_false',
    difficulty: 'easy',
    prompt: `Question ${idx + 1}`,
    options: idx % 2 === 0 ? ['A', 'B', 'C', 'D'] : ['True', 'False'],
    correctOptionIndex: 0,
    explanation: `Nepali explanation ${idx + 1}`,
    explanationEn: `English explanation ${idx + 1}`,
  }));
}

test('Scoring engine separates correct, incorrect, and unanswered answers deterministically', () => {
  assert.ok(PROTOTYPE_QUIZ_QUESTIONS.basic.length >= 5);
  const questions = PROTOTYPE_QUIZ_QUESTIONS.basic.slice(0, 5);
  assert.equal(questions.length, 5);

  const answers: Record<string, number> = {
    [questions[0].id]: questions[0].correctOptionIndex, // correct (+1)
    [questions[1].id]: questions[1].correctOptionIndex, // correct (+1)
    [questions[2].id]: (questions[2].correctOptionIndex + 1) % questions[2].options.length, // incorrect (0)
    // questions[3] unanswered (0)
    [questions[4].id]: questions[4].correctOptionIndex, // correct (+1)
  };

  const result = scoreQuizAttempt(questions, answers);

  assert.equal(result.totalQuestions, 5);
  assert.equal(result.correctCount, 3);
  assert.equal(result.incorrectCount, 1);
  assert.equal(result.unansweredCount, 1);
  assert.equal(result.answeredCount, 4);
  assert.equal(result.pointsEarned, 3);
  assert.equal(result.maxPoints, 5);
  assert.equal(result.percentage, 60);
  assert.equal(result.passed, false);

  // Answer Review structure check
  assert.equal(result.questionResults.length, 5);
  assert.equal(result.questionResults[0].status, 'correct');
  assert.equal(result.questionResults[2].status, 'incorrect');
  assert.equal(result.questionResults[3].status, 'unanswered');
  assert.equal(result.questionResults[3].selectedOptionText, null);
  assert.equal(
    result.questionResults[3].correctOptionText,
    questions[3].options[questions[3].correctOptionIndex]
  );
  assert.ok(result.questionResults[0].question.explanation.length > 0);
  assert.ok((result.questionResults[0].question.explanationEn ?? '').length > 0);
});

test('Scoring engine enforces 70% pass boundary and rejects below-threshold scores', () => {
  assert.equal(PASSING_THRESHOLD_PERCENT, 70);

  const tenQuestions = makeSyntheticQuestions(10);

  // Exactly 7/10 = 70% -> Passed
  const sevenAnswers: Record<string, number> = {};
  for (let i = 0; i < 7; i += 1) {
    sevenAnswers[tenQuestions[i].id] = 0;
  }
  const passBoundary = scoreQuizAttempt(tenQuestions, sevenAnswers);
  assert.equal(passBoundary.percentage, 70);
  assert.equal(passBoundary.passed, true);

  // 6/10 = 60% -> Not Passed
  const sixAnswers: Record<string, number> = {};
  for (let i = 0; i < 6; i += 1) {
    sixAnswers[tenQuestions[i].id] = 0;
  }
  const belowBoundary = scoreQuizAttempt(tenQuestions, sixAnswers);
  assert.equal(belowBoundary.percentage, 60);
  assert.equal(belowBoundary.passed, false);

  // 9/13 = 69.23% -> rounds to 69% -> Not Passed
  const thirteenQuestions = makeSyntheticQuestions(13);
  const nineAnswers: Record<string, number> = {};
  for (let i = 0; i < 9; i += 1) {
    nineAnswers[thirteenQuestions[i].id] = 0;
  }
  const roundedBelow = scoreQuizAttempt(thirteenQuestions, nineAnswers);
  assert.equal(roundedBelow.percentage, 69);
  assert.equal(roundedBelow.passed, false);

  // 4/5 = 80% -> Passed
  assert.ok(PROTOTYPE_QUIZ_QUESTIONS.intermediate.length >= 5);
  const fiveQuestions = PROTOTYPE_QUIZ_QUESTIONS.intermediate.slice(0, 5);
  const fourAnswers: Record<string, number> = {};
  for (let i = 0; i < 4; i += 1) {
    fourAnswers[fiveQuestions[i].id] = fiveQuestions[i].correctOptionIndex;
  }
  const fiveItemPass = scoreQuizAttempt(fiveQuestions, fourAnswers);
  assert.equal(fiveItemPass.percentage, 80);
  assert.equal(fiveItemPass.passed, true);
});

test('Attempt adapter enforces maximum 3 total attempts and prevents duplicate submissions', async () => {
  assert.equal(MAX_QUIZ_ATTEMPTS, 3);
  const adapter = new IndexedDbQuizAttemptAdapter(new TestQuizAttemptDb(), 3);
  const uid = 'uid_learner_1';
  const questions = PROTOTYPE_QUIZ_QUESTIONS.basic;

  const failingScoring = scoreQuizAttempt(questions, {});
  const passingAnswers = Object.fromEntries(
    questions.map((q) => [q.id, q.correctOptionIndex])
  );
  const passingScoring = scoreQuizAttempt(questions, passingAnswers);

  // Attempt 1
  const att1 = await adapter.recordAttempt({
    submissionId: 'sub-1',
    uid,
    levelId: 'basic',
    moduleIndex: 0,
    quizTitle: 'Basic Quiz',
    scoring: failingScoring,
    selectedAnswers: {},
    syncPreviewState: 'local_indexeddb',
  });
  assert.equal(att1.ok, true);
  if (att1.ok) {
    assert.equal(att1.record.attemptNumber, 1);
    assert.equal(att1.record.completionConfirmed, false);
    assert.equal(att1.retryStatus.remainingAttempts, 2);
  }

  // Duplicate submission with same submissionId is blocked
  const dup = await adapter.recordAttempt({
    submissionId: 'sub-1',
    uid,
    levelId: 'basic',
    moduleIndex: 0,
    quizTitle: 'Basic Quiz',
    scoring: failingScoring,
    selectedAnswers: {},
    syncPreviewState: 'local_indexeddb',
  });
  assert.equal(dup.ok, false);
  if (!dup.ok) {
    assert.equal(dup.reason, 'duplicate_submission');
    assert.equal(dup.retryStatus.attemptsUsed, 1);
  }

  // Attempt 2
  const att2 = await adapter.recordAttempt({
    submissionId: 'sub-2',
    uid,
    levelId: 'basic',
    moduleIndex: 0,
    quizTitle: 'Basic Quiz',
    scoring: failingScoring,
    selectedAnswers: {},
    syncPreviewState: 'simulated_offline',
  });
  assert.equal(att2.ok, true);
  assert.equal((await adapter.loadScopeState(uid, 'basic', 0)).retryStatus.remainingAttempts, 1);

  // Attempt 3 (passes, but completionConfirmed must remain false until learner confirms)
  const att3 = await adapter.recordAttempt({
    submissionId: 'sub-3',
    uid,
    levelId: 'basic',
    moduleIndex: 0,
    quizTitle: 'Basic Quiz',
    scoring: passingScoring,
    selectedAnswers: passingAnswers,
    syncPreviewState: 'local_indexeddb',
  });
  assert.equal(att3.ok, true);
  if (att3.ok) {
    assert.equal(att3.record.attemptNumber, 3);
    assert.equal(att3.record.passed, true);
    assert.equal(att3.record.completionConfirmed, false);
    assert.equal(att3.record.completionPersistedToFirestore, false);
    assert.equal(att3.retryStatus.isExhausted, true);

    // Explicit learner confirmation updates record cleanly
    const confirmed = await adapter.markCompletionConfirmed(
      uid,
      'basic',
      0,
      att3.record.id,
      true
    );
    assert.equal(confirmed?.completionConfirmed, true);
    assert.equal(confirmed?.completionPersistedToFirestore, true);
  }

  // Attempt 4 is blocked by 3-attempt limit
  const att4 = await adapter.recordAttempt({
    submissionId: 'sub-4',
    uid,
    levelId: 'basic',
    moduleIndex: 0,
    quizTitle: 'Basic Quiz',
    scoring: passingScoring,
    selectedAnswers: passingAnswers,
    syncPreviewState: 'local_indexeddb',
  });
  assert.equal(att4.ok, false);
  if (!att4.ok) {
    assert.equal(att4.reason, 'max_attempts_reached');
    assert.equal(att4.retryStatus.attemptsUsed, 3);
  }
});

test('All three course-level question fixtures validate with full module coverage and audit catches missing subsets', () => {
  for (const level of COURSE_LEVELS) {
    const questions = PROTOTYPE_QUIZ_QUESTIONS[level.id];
    const validation = validateQuizQuestionSet(questions);
    assert.equal(validation.valid, true, `Validation failed for ${level.id}`);
    assert.equal(validation.issues.length, 0);

    const coverage = auditLevelFixtureCoverage(level, questions);
    assert.equal(coverage.missingEnglishExplanationsCount, 0);
    assert.equal(coverage.missingModules.length, 0);
    if (level.id === 'advanced') {
      assert.equal(questions.length, 600);
      assert.deepEqual(coverage.coveredModuleIndices, [0, 1, 2, 3, 4, 5, 6, 7]);
    }
  }

  const advLevel = COURSE_LEVELS.find((l) => l.id === 'advanced')!;
  const subsetWithout457 = PROTOTYPE_QUIZ_QUESTIONS.advanced.filter(
    (q) => ![4, 5, 7].includes(q.moduleIndex)
  );
  const subsetCoverage = auditLevelFixtureCoverage(advLevel, subsetWithout457);
  assert.deepEqual(
    subsetCoverage.missingModules.map((m) => m.moduleIndex),
    [4, 5, 7]
  );
});

test('Existing routes, components, Firestore rules, and Step 07A sync boundary remain intact', () => {
  assert.equal(CLOUD_PRACTICE_SYNC_ENABLED, false);

  const prodRules = fs.readFileSync(path.join(ROOT_DIR, 'firestore.rules'), 'utf8');
  assert.match(prodRules, /match \/users\/\{userId\}/);
  assert.match(prodRules, /match \/enrollments\/\{levelId\}/);
  assert.match(prodRules, /match \/contactInquiries\/\{inquiryId\}/);

  const appSource = fs.readFileSync(path.join(ROOT_DIR, 'src/App.tsx'), 'utf8');
  assert.match(appSource, /#quiz\//);
  assert.match(appSource, /#reviewer-preview/);
  assert.match(appSource, /LearnerDashboard/);
  assert.match(appSource, /CoursePlayer/);
  assert.match(appSource, /PracticeWorkspace/);
});

test('Mixed question engine awards fair partial credit on multiple_select and persists array answers', async () => {
  const mixedQuestions: QuizQuestion[] = [
    {
      id: 'mix-ms-2',
      levelId: 'advanced',
      moduleIndex: 0,
      moduleTitle: 'Module 01',
      lessonRef: 'L1',
      type: 'multiple_select',
      difficulty: 'medium',
      prompt: 'Choose both valid practices',
      options: ['Right A', 'Right B', 'Wrong C', 'Wrong D'],
      correctOptionIndex: 0,
      correctOptionIndices: [0, 1],
      explanation: 'Both A and B are right.',
    },
    {
      id: 'mix-ms-3',
      levelId: 'advanced',
      moduleIndex: 0,
      moduleTitle: 'Module 01',
      lessonRef: 'L2',
      type: 'multiple_select',
      difficulty: 'challenging',
      prompt: 'Choose all three valid practices',
      options: ['Right 1', 'Right 2', 'Right 3', 'Wrong 4'],
      correctOptionIndex: 0,
      correctOptionIndices: [0, 1, 2],
      explanation: '1, 2, 3 are right.',
    },
    {
      id: 'mix-sc-1',
      levelId: 'advanced',
      moduleIndex: 0,
      moduleTitle: 'Module 01',
      lessonRef: 'L3',
      type: 'scenario',
      difficulty: 'medium',
      scenarioContext: 'A classroom projector is unavailable.',
      prompt: 'Best teacher response?',
      options: ['Use board + notes', 'Cancel class'],
      correctOptionIndex: 0,
      explanation: 'Board + notes works.',
    },
  ];

  assert.equal(validateQuizQuestionSet(mixedQuestions).valid, true);
  assert.equal(isQuizQuestionAnswered(mixedQuestions[0], []), false);
  assert.equal(isQuizQuestionAnswered(mixedQuestions[0], [0]), true);

  // Partial credit: 1/2 right = 0.5, 2/3 right = 0.67, scenario right = 1 -> 2.17 / 3 = 72% (Passed)
  const partialScore = scoreQuizAttempt(mixedQuestions, {
    'mix-ms-2': [0],
    'mix-ms-3': [0, 1],
    'mix-sc-1': 0,
  });
  assert.equal(partialScore.correctCount, 1);
  assert.equal(partialScore.partialCount, 2);
  assert.equal(partialScore.pointsEarned, 2.17);
  assert.equal(partialScore.percentage, 72);
  assert.equal(partialScore.passed, true);
  assert.equal(partialScore.questionResults[0].status, 'partial');
  assert.equal(partialScore.questionResults[0].pointsEarned, 0.5);
  assert.equal(partialScore.questionResults[1].status, 'partial');
  assert.equal(partialScore.questionResults[1].pointsEarned, 0.67);

  // Anti-gaming: selecting all 4 options on 2-correct question yields 0 (2 hits - 2 misses = 0)
  const gamingScore = scoreQuizAttempt(mixedQuestions, {
    'mix-ms-2': [0, 1, 2, 3],
    'mix-ms-3': [0, 1, 2, 3], // 3 hits - 1 miss = 2/3 = 0.67
  });
  assert.equal(gamingScore.questionResults[0].status, 'incorrect');
  assert.equal(gamingScore.questionResults[0].pointsEarned, 0);
  assert.equal(gamingScore.questionResults[1].status, 'partial');
  assert.equal(gamingScore.questionResults[1].pointsEarned, 0.67);
  assert.equal(gamingScore.questionResults[2].status, 'unanswered');

  // Persists array selectedAnswers & partialCount cleanly in IndexedDB adapter
  const adapter = new IndexedDbQuizAttemptAdapter(new TestQuizAttemptDb(), 3);
  const saved = await adapter.recordAttempt({
    submissionId: 'sub-mixed-1',
    uid: 'uid_adv_1',
    levelId: 'advanced',
    moduleIndex: 0,
    quizTitle: 'Advanced Mixed Quiz',
    scoring: partialScore,
    selectedAnswers: {
      'mix-ms-2': [0],
      'mix-ms-3': [0, 1],
      'mix-sc-1': 0,
    },
    syncPreviewState: 'local_indexeddb',
  });
  assert.equal(saved.ok, true);
  const reloaded = await adapter.loadScopeState('uid_adv_1', 'advanced', 0);
  assert.equal(reloaded.attempts.length, 1);
  assert.equal(reloaded.attempts[0].partialCount, 2);
  assert.equal(reloaded.attempts[0].pointsEarned, 2.17);
  assert.deepEqual(reloaded.attempts[0].selectedAnswers['mix-ms-2'], [0]);
  assert.deepEqual(reloaded.attempts[0].selectedAnswers['mix-ms-3'], [0, 1]);
  assert.equal(reloaded.attempts[0].selectedAnswers['mix-sc-1'], 0);
});
