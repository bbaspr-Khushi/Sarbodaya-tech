import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ENRICHED_LESSONS } from '../src/data/enrichedLessonContent';
import { PROTOTYPE_QUIZ_QUESTIONS } from '../src/data/quizPrototypeData';
import { PRACTICE_ACTIVITIES } from '../src/data/practiceActivities';
import { COURSE_LEVELS } from '../src/data/platformContent';
import { CLOUD_PROGRESS_SYNC_ENABLED } from '../src/lib/progress/progressSyncManager';
import { CLOUD_PRACTICE_SYNC_ENABLED } from '../src/lib/syncManager';

const ROOT_DIR = process.cwd();

const BATCH4_SPEC = [
  {
    lessonId: 'basic-m3-l0',
    levelId: 'basic' as const,
    moduleIndex: 3,
    lessonIndex: 0,
    title: 'जिम्मेवार र सुरक्षित AI प्रयोग',
    svgPath: '/src/assets/images/responsible-ai-basic.svg',
    minWords: 1000,
    caseStudyCount: 2,
  },
  {
    lessonId: 'intermediate-m3-l0',
    levelId: 'intermediate' as const,
    moduleIndex: 3,
    lessonIndex: 0,
    title: 'Image, Audio र Video उपकरणहरू',
    svgPath: '/src/assets/images/multimodal-ai-workflow.svg',
    minWords: 1200,
    caseStudyCount: 2,
  },
  {
    lessonId: 'advanced-m0-l3',
    levelId: 'advanced' as const,
    moduleIndex: 0,
    lessonIndex: 3,
    title: 'शिक्षा क्षेत्रमा जिम्मेवार र नैतिक AI प्रयोगको अभ्यास',
    svgPath: '/src/assets/images/ethical-ai-education.svg',
    minWords: 1500,
    caseStudyCount: 3,
  },
];

function countReadingWords(lessonId: string): number {
  const l = ENRICHED_LESSONS[lessonId];
  assert.ok(l, `Expected enriched lesson ${lessonId}`);
  const readingText = [
    l.title,
    l.introduction.nepaliText,
    l.introduction.importance,
    l.introduction.realWorldContext,
    l.introduction.openingScenario,
    ...l.objectives,
    l.detailedNotesMarkdown,
    ...l.examples.flatMap((e) => [
      e.title,
      e.situation,
      e.problem,
      e.aiHelp,
      e.expectedResult,
      e.precautions,
    ]),
    ...l.practicalDemonstrations.flatMap((p) => [
      p.title,
      p.goal,
      p.toolFeature,
      p.copyPastePrompt,
      p.expectedOutput,
      p.evaluationTip,
    ]),
    ...l.stepByStepGuide.flatMap((s) => [s.title, s.instruction]),
    ...l.caseStudies.flatMap((c) => [
      c.title,
      c.background,
      c.problem,
      c.aiHelp,
      c.result,
      c.learningPoints,
      c.limitations,
    ]),
    ...l.commonMistakes.flatMap((m) => [m.mistake, m.whyWrong, m.correctPractice]),
    l.applyTask.title,
    l.applyTask.instructions,
    l.applyTask.expectedOutput,
    ...l.applyTask.completionCriteria,
    ...l.applyTask.selfReviewChecklist,
    ...l.revisionSummary,
    l.furtherLearning.nextActivity,
    ...l.furtherLearning.resources,
  ].join(' ');

  return readingText.trim().split(/\s+/).filter(Boolean).length;
}

test('Batch 4: all 3 approved lessons exist with exact IDs, titles, rich Nepali depth, and case studies', () => {
  for (const spec of BATCH4_SPEC) {
    const lesson = ENRICHED_LESSONS[spec.lessonId];
    assert.ok(lesson, `Missing ${spec.lessonId}`);
    assert.equal(lesson.levelId, spec.levelId);
    assert.equal(lesson.moduleIndex, spec.moduleIndex);
    assert.equal(lesson.lessonIndex, spec.lessonIndex);
    assert.equal(lesson.title, spec.title);
    assert.equal(lesson.illustrationUrl, spec.svgPath);
    assert.ok(lesson.illustrationCaption.length > 20);

    const words = countReadingWords(spec.lessonId);
    assert.ok(
      words >= spec.minWords,
      `${spec.lessonId} reading words (${words}) must be >= ${spec.minWords}`
    );

    assert.equal(lesson.caseStudies.length, spec.caseStudyCount);
    for (const cs of lesson.caseStudies) {
      assert.match(
        `${cs.title} ${cs.limitations}`,
        /काल्पनिक|Illustrative/i,
        `${spec.lessonId} case study "${cs.title}" must be clearly labeled illustrative`
      );
    }
  }

  // Advanced lesson strictly focuses on teachers and education sector
  const adv = ENRICHED_LESSONS['advanced-m0-l3'];
  assert.match(adv.introduction.nepaliText, /शिक्षक|विद्यालय|कक्षाकोठा/);
  assert.match(adv.detailedNotesMarkdown, /UNESCO/);
  assert.match(adv.detailedNotesMarkdown, /NIST/);

  // Existing Batch 1-3 lessons preserved
  const preservedIds = [
    'basic-m0-l0',
    'basic-m1-l0',
    'basic-m2-l0',
    'intermediate-m0-l0',
    'intermediate-m1-l0',
    'intermediate-m2-l0',
    'advanced-m0-l0',
    'advanced-m0-l1',
    'advanced-m0-l2',
  ];
  for (const id of preservedIds) {
    assert.ok(ENRICHED_LESSONS[id], `Preserved lesson ${id} missing`);
  }
});

test('Batch 4: all 45 quiz questions meet type distribution, option balance, and randomized position standards', () => {
  const mcqSequences: string[] = [];

  for (const spec of BATCH4_SPEC) {
    const lesson = ENRICHED_LESSONS[spec.lessonId];
    assert.equal(lesson.assessmentQuestions.length, 15, `${spec.lessonId} must have 15 questions`);

    const counts: Record<string, number> = {
      mcq: 0,
      true_false: 0,
      short_answer: 0,
      scenario: 0,
    };
    const mcqAnswers: number[] = [];
    const tfAnswers: number[] = [];

    for (const q of lesson.assessmentQuestions) {
      counts[q.type] = (counts[q.type] ?? 0) + 1;
      assert.ok(q.prompt.trim().length > 15);
      assert.ok(q.explanation.trim().length > 25);

      if (q.type === 'mcq') {
        assert.ok(q.options && q.options.length === 4, `${q.id} must have 4 options`);
        assert.equal(typeof q.correctIndexOrAnswer, 'number');
        const idx = q.correctIndexOrAnswer as number;
        assert.ok(idx >= 0 && idx <= 3);
        mcqAnswers.push(idx);

        // No lazy "All of the above" / "None of the above"
        for (const opt of q.options) {
          assert.doesNotMatch(opt, /माथिका सबै|माथिका कुनै पनि होइनन्|All of the above|None of the above/i);
        }

        // Character length balance check (prevent obvious longest-option bias)
        const charLens = q.options.map((o) => o.trim().length);
        const minC = Math.min(...charLens);
        const maxC = Math.max(...charLens);
        assert.ok(
          (maxC - minC) / minC <= 0.4,
          `${q.id} options char lengths [${charLens.join(', ')}] too unbalanced`
        );
      } else if (q.type === 'true_false') {
        assert.deepEqual(q.options, ['सही (True)', 'गलत (False)']);
        const idx = q.correctIndexOrAnswer as number;
        assert.ok(idx === 0 || idx === 1);
        tfAnswers.push(idx);
      } else if (q.type === 'short_answer') {
        assert.equal(typeof q.correctIndexOrAnswer, 'string');
        assert.ok((q.correctIndexOrAnswer as string).trim().length > 25);
        assert.ok(q.quizOptions && q.quizOptions.length === 4);
        assert.equal(typeof q.quizCorrectIndex, 'number');
      } else if (q.type === 'scenario') {
        assert.ok(q.options && q.options.length === 4);
        assert.equal(typeof q.correctIndexOrAnswer, 'number');
      }
    }

    assert.deepEqual(counts, {
      mcq: 8,
      true_false: 3,
      short_answer: 2,
      scenario: 2,
    });

    // Exact balanced distribution across A(0), B(1), C(2), D(3): 2 each in the 8 MCQs
    const posCounts = [0, 0, 0, 0];
    mcqAnswers.forEach((pos) => {
      posCounts[pos] += 1;
    });
    assert.deepEqual(posCounts, [2, 2, 2, 2], `${spec.lessonId} MCQ answer distribution must be [2,2,2,2]`);

    // Ensure non-identical MCQ sequence across Batch 4 lessons
    mcqSequences.push(mcqAnswers.join(','));

    // Ensure True/False is not all True or all False
    assert.ok(tfAnswers.includes(0) && tfAnswers.includes(1), `${spec.lessonId} T/F must include both True and False`);

    // Ensure quizPrototypeData maps all 15 questions without synthetic placeholder fallback
    const mapped = PROTOTYPE_QUIZ_QUESTIONS[spec.levelId].filter((pq) =>
      pq.id.startsWith(`${spec.lessonId}-`)
    );
    assert.equal(mapped.length, 15);
    for (const mq of mapped) {
      for (const opt of mq.options) {
        assert.doesNotMatch(opt, /माथिका कुनै पनि होइनन्/);
      }
    }
  }

  assert.equal(new Set(mcqSequences).size, 3, 'MCQ sequences must differ across all 3 Batch 4 lessons');
});

test('Batch 4: 3 original SVG educational illustrations exist, are valid self-contained SVGs, and have no external URLs', () => {
  for (const spec of BATCH4_SPEC) {
    const absPath = path.join(ROOT_DIR, spec.svgPath.replace(/^\//, ''));
    assert.ok(fs.existsSync(absPath), `Missing SVG asset: ${absPath}`);
    const content = fs.readFileSync(absPath, 'utf8');
    assert.match(content, /^<\?xml|^<svg/m);
    assert.match(content, /<svg[^>]*viewBox="0 0 \d+ \d+"/);
    assert.match(content, /<\/svg>\s*$/);
    assert.doesNotMatch(content, /<script/i);
    assert.doesNotMatch(content, /https?:\/\/(?!www\.w3\.org\/2000\/svg)/i);
  }
});

test('Batch 4 preservation & security invariants: sync disabled, curriculum unchanged, firestore rules untouched', () => {
  assert.equal(CLOUD_PROGRESS_SYNC_ENABLED, false);
  assert.equal(CLOUD_PRACTICE_SYNC_ENABLED, false);
  assert.equal(COURSE_LEVELS.length, 3);
  assert.equal(PRACTICE_ACTIVITIES.length, 39);

  for (const spec of BATCH4_SPEC) {
    assert.ok(
      PRACTICE_ACTIVITIES.some((a) => a.id === spec.lessonId),
      `Practice activity missing for ${spec.lessonId}`
    );
  }

  const rulesPath = path.join(ROOT_DIR, 'firestore.rules');
  if (fs.existsSync(rulesPath)) {
    const prodRules = fs.readFileSync(rulesPath, 'utf8');
    assert.match(prodRules, /match \/users\/\{userId\}/);
    assert.match(prodRules, /match \/enrollments\/\{levelId\}/);
    assert.match(prodRules, /match \/contactInquiries\/\{inquiryId\}/);
  }
});
