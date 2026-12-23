import test from 'node:test';
import assert from 'node:assert/strict';
import { COURSE_LEVELS } from '../src/data/platformContent';
import { ENRICHED_LESSONS } from '../src/data/enrichedLessonContent';
import { ADVANCED_MODULE_ASSESSMENTS } from '../src/data/advancedModuleAssessments';
import {
  ADVANCED_MIXED_QUIZ_SIZE,
  getQuizQuestionsForSession,
  PROTOTYPE_QUIZ_QUESTIONS,
} from '../src/data/quizPrototypeData';
import { auditLevelFixtureCoverage, validateQuizQuestionSet } from '../src/lib/quiz/quizEngine';
import { getCurriculumLevelMap, getModuleQuizCoverage } from '../src/lib/progress/curriculumMap';

test('Step 2C-1: advanced-m0-l2 has moduleIndex 0 in ENRICHED_LESSONS and PROTOTYPE_QUIZ_QUESTIONS', () => {
  const lesson = ENRICHED_LESSONS['advanced-m0-l2'];
  assert.ok(lesson, 'advanced-m0-l2 must exist in ENRICHED_LESSONS');
  assert.equal(lesson.levelId, 'advanced');
  assert.equal(lesson.moduleIndex, 0);

  const mapped = PROTOTYPE_QUIZ_QUESTIONS.advanced.filter((q) =>
    q.id.startsWith('advanced-m0-l2-')
  );
  assert.equal(mapped.length, 15);
  for (const q of mapped) {
    assert.equal(q.moduleIndex, 0, `Question ${q.id} should map to moduleIndex 0`);
  }
});

test('Step 2C-2: All 30 Advanced lessons across all 6 active modules have full 15-question quiz coverage (450 total)', () => {
  const advLevel = COURSE_LEVELS.find((l) => l.id === 'advanced')!;
  assert.equal(advLevel.modules.length, 6);

  const advMap = getCurriculumLevelMap('advanced');
  assert.deepEqual(advMap.modulesMissingQuizQuestions, []);

  assert.equal(PROTOTYPE_QUIZ_QUESTIONS.advanced.length, 450);

  for (let m = 0; m < 6; m += 1) {
    const modCov = getModuleQuizCoverage('advanced', m);
    assert.equal(modCov.hasDedicatedQuestions, true);
    assert.equal(modCov.questionCount, 75, `Module ${m} must have 75 questions`);
    assert.equal(modCov.availability, 'available');

    const mod = advLevel.modules[m];
    assert.equal(mod.topics?.length, 5);
    for (let l = 0; l < 5; l += 1) {
      const lessonId = `advanced-m${m}-l${l}`;
      const qs = PROTOTYPE_QUIZ_QUESTIONS.advanced.filter((q) =>
        q.id.startsWith(`${lessonId}-`)
      );
      assert.equal(qs.length, 15, `${lessonId} must have 15 questions`);
      for (const q of qs) {
        assert.equal(q.moduleIndex, m);
      }
    }
  }
});

test('Step 2C-3: All 26 active new Advanced assessment sets satisfy 15-question format, balanced [2,2,2,2] MCQ options, and no fallback filler', () => {
  const entries = Object.values(ADVANCED_MODULE_ASSESSMENTS);
  assert.equal(entries.length, 26);

  for (const entry of entries) {
    assert.equal(entry.levelId, 'advanced');
    assert.equal(entry.assessmentQuestions.length, 15, `${entry.lessonId} must have 15 questions`);

    const counts = { mcq: 0, true_false: 0, short_answer: 0, scenario: 0 };
    const mcqCorrectCounts = [0, 0, 0, 0];

    for (const q of entry.assessmentQuestions) {
      counts[q.type] += 1;
      assert.ok(q.explanation.trim().length > 25, `${entry.lessonId}/${q.id} explanation too short`);
      assert.notEqual(q.explanation.trim(), 'सही हो।');

      if (q.type === 'mcq') {
        assert.equal(q.options?.length, 4, `${entry.lessonId}/${q.id} MCQ must have 4 options`);
        assert.ok(
          typeof q.correctIndexOrAnswer === 'number' &&
            q.correctIndexOrAnswer >= 0 &&
            q.correctIndexOrAnswer <= 3
        );
        mcqCorrectCounts[q.correctIndexOrAnswer] += 1;
        for (const opt of q.options!) {
          assert.equal(opt.includes('माथिका कुनै पनि होइनन्'), false);
        }
      } else if (q.type === 'true_false') {
        assert.equal(q.options?.length, 2, `${entry.lessonId}/${q.id} T/F must have 2 options`);
        assert.ok(q.correctIndexOrAnswer === 0 || q.correctIndexOrAnswer === 1);
      } else {
        const effectiveOptions =
          q.quizOptions && q.quizOptions.length >= 2 ? q.quizOptions : q.options;
        const effectiveCorrect =
          q.quizOptions && q.quizOptions.length >= 2
            ? q.quizCorrectIndex
            : q.correctIndexOrAnswer;
        assert.equal(
          effectiveOptions?.length,
          4,
          `${entry.lessonId}/${q.id} (${q.type}) must provide 4 real options without fallback filler`
        );
        assert.ok(
          typeof effectiveCorrect === 'number' &&
            effectiveCorrect >= 0 &&
            effectiveCorrect <= 3
        );
        for (const opt of effectiveOptions!) {
          assert.equal(opt.includes('माथिका कुनै पनि होइनन्'), false);
        }
      }
    }

    assert.deepEqual(counts, { mcq: 8, true_false: 3, short_answer: 2, scenario: 2 });
    assert.deepEqual(
      mcqCorrectCounts,
      [2, 2, 2, 2],
      `${entry.lessonId} MCQ correctIndexOrAnswer distribution must be [2,2,2,2], got ${JSON.stringify(mcqCorrectCounts)}`
    );

    const mappedQs = PROTOTYPE_QUIZ_QUESTIONS.advanced.filter((pq) =>
      pq.id.startsWith(`${entry.lessonId}-`)
    );
    assert.equal(mappedQs.length, 15);
    for (const pq of mappedQs) {
      for (const opt of pq.options) {
        assert.equal(
          opt.includes('माथिका कुनै पनि होइनन्'),
          false,
          `Unexpected fallback option in mapped ${pq.id}`
        );
      }
    }
  }
});

test('Step 2C-4: All 585 PROTOTYPE_QUIZ_QUESTIONS validate cleanly with unique IDs across all 3 levels', () => {
  const seenIds = new Set<string>();
  let totalCount = 0;

  for (const level of COURSE_LEVELS) {
    const qs = PROTOTYPE_QUIZ_QUESTIONS[level.id];
    const validation = validateQuizQuestionSet(qs);
    assert.equal(validation.valid, true, `validateQuizQuestionSet failed for ${level.id}`);
    assert.equal(validation.issues.length, 0);

    const coverage = auditLevelFixtureCoverage(level, qs);
    assert.equal(coverage.missingModules.length, 0);
    assert.equal(coverage.missingEnglishExplanationsCount, 0);

    for (const q of qs) {
      assert.equal(seenIds.has(q.id), false, `Duplicate question ID ${q.id}`);
      seenIds.add(q.id);
      totalCount += 1;
    }
  }

  assert.equal(totalCount, 585);
});

test('Step 3A: Every Advanced module quiz and full Advanced quiz serve exactly 15 mixed-format questions', () => {
  assert.equal(ADVANCED_MIXED_QUIZ_SIZE, 15);
  const advLevel = COURSE_LEVELS.find((l) => l.id === 'advanced')!;

  for (let m = 0; m < 6; m += 1) {
    const modSession = getQuizQuestionsForSession('advanced', m);
    assert.equal(modSession.length, 15, `Advanced module ${m} session must have 15 questions`);

    const validation = validateQuizQuestionSet(modSession);
    assert.equal(validation.valid, true, `Validation failed for Advanced module ${m}`);

    const typeCounts = { mcq: 0, true_false: 0, multiple_select: 0, scenario: 0 };
    for (const q of modSession) {
      assert.equal(q.moduleIndex, m);
      typeCounts[q.type] += 1;
      if (q.type === 'scenario') {
        assert.ok((q.scenarioContext ?? '').trim().length > 20, `${q.id} needs scenarioContext`);
      }
      if (q.type === 'multiple_select') {
        assert.ok((q.correctOptionIndices ?? []).length >= 2, `${q.id} needs >=2 right answers`);
      }
    }
    assert.deepEqual(
      typeCounts,
      { mcq: 6, true_false: 3, multiple_select: 3, scenario: 3 },
      `Module ${m} must mix all 4 types (6/3/3/3)`
    );
  }

  const fullSession = getQuizQuestionsForSession('advanced');
  assert.equal(fullSession.length, 15, 'Full Advanced quiz session must be capped at 15 questions');
  const fullValidation = validateQuizQuestionSet(fullSession);
  assert.equal(fullValidation.valid, true);

  const fullCounts = { mcq: 0, true_false: 0, multiple_select: 0, scenario: 0 };
  for (const q of fullSession) {
    fullCounts[q.type] += 1;
  }
  assert.deepEqual(fullCounts, { mcq: 6, true_false: 3, multiple_select: 3, scenario: 3 });

  const fullCoverage = auditLevelFixtureCoverage(advLevel, fullSession);
  assert.deepEqual(fullCoverage.missingModules, []);
  assert.deepEqual(fullCoverage.coveredModuleIndices, [0, 1, 2, 3, 4, 5]);
});
