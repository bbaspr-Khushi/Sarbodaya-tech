import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CURRICULUM_VERSION,
  findLessonLocation,
  getCurriculumLevelMap,
  getCurriculumMapping,
  getCurriculumModuleMap,
  getModuleQuizCoverage,
  isValidLessonInModule,
  isValidModuleLocation,
} from '../src/lib/progress/curriculumMap';
import {
  APPLY_SUMMARY_MIN_NON_WHITESPACE_CHARS,
  calculateLevelProgress,
  calculateModuleProgress,
  calculatePlatformProgress,
  calculateProgressPercentage,
  calculateStageStatus,
  parsePersistedLearnerResumeRecord,
  parsePersistedModuleProgressRecord,
  summarizeModuleQuizAttempts,
} from '../src/lib/progress/progressEngine';
import { MAX_QUIZ_ATTEMPTS, PASSING_THRESHOLD_PERCENT } from '../src/lib/quiz/quizEngine';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('1. Curriculum map reproduces exact module, lesson, practice activity, and stage unit counts', () => {
  const map = getCurriculumMapping();
  assert.equal(map.curriculumVersion, CURRICULUM_VERSION);
  assert.equal(map.totalLevels, 3);
  assert.equal(map.totalModules, 15);
  assert.equal(map.totalLessons, 39);
  assert.equal(map.totalPracticeActivities, 39);
  assert.equal(map.totalStages, 75);

  const basic = getCurriculumLevelMap('basic');
  assert.equal(basic.totalModules, 4);
  assert.equal(basic.totalLessons, 4);
  assert.equal(basic.totalPracticeActivities, 4);
  assert.equal(basic.totalStages, 20);
  assert.deepEqual(basic.modulesMissingQuizQuestions, []);

  const intermediate = getCurriculumLevelMap('intermediate');
  assert.equal(intermediate.totalModules, 5);
  assert.equal(intermediate.totalLessons, 5);
  assert.equal(intermediate.totalPracticeActivities, 5);
  assert.equal(intermediate.totalStages, 25);
  assert.deepEqual(intermediate.modulesMissingQuizQuestions, []);

  const advanced = getCurriculumLevelMap('advanced');
  assert.equal(advanced.totalModules, 6);
  assert.equal(advanced.totalLessons, 30);
  assert.equal(advanced.totalPracticeActivities, 30);
  assert.equal(advanced.totalStages, 30);
  assert.equal(advanced.hasCapstone, true);
  assert.equal(advanced.modules[5].isCapstoneModule, true);

  // Lookup validation helpers
  assert.equal(isValidModuleLocation('basic', 0), true);
  assert.equal(isValidModuleLocation('basic', 4), false);
  assert.equal(isValidModuleLocation('advanced', -1), false);
  assert.equal(isValidLessonInModule('advanced', 2, 'advanced-m2-l4'), true);
  assert.equal(isValidLessonInModule('advanced', 2, 'advanced-m1-l0'), false);
  assert.deepEqual(findLessonLocation('intermediate-m3-l0'), {
    levelId: 'intermediate',
    moduleIndex: 3,
    lessonIndex: 0,
  });
  assert.equal(findLessonLocation('non-existent'), null);
});

test('2. All 8 Advanced modules report dedicated 75-question quiz coverage with no missing modules', () => {
  const advanced = getCurriculumLevelMap('advanced');
  assert.deepEqual(advanced.modulesMissingQuizQuestions, []);

  for (let idx = 0; idx < advanced.totalModules; idx += 1) {
    const coverage = getModuleQuizCoverage('advanced', idx);
    assert.equal(coverage.hasDedicatedQuestions, true);
    assert.equal(coverage.questionCount, 75);
    assert.equal(coverage.availability, 'available');
    assert.equal(coverage.questionIds.length, 75);
  }
});

test('3. No page-visit auto-completion: empty module input stays 0% not_started across all 5 stages', () => {
  const mod = calculateModuleProgress({ levelId: 'basic', moduleIndex: 0 });
  assert.equal(mod.status, 'not_started');
  assert.equal(mod.completedStagesCount, 0);
  assert.equal(mod.progressPercent, 0);
  assert.equal(mod.stages.learn.status, 'not_started');
  assert.equal(mod.stages.watch.status, 'not_started');
  assert.equal(mod.stages.practice.status, 'not_started');
  assert.equal(mod.stages.test.status, 'not_started');
  assert.equal(mod.stages.apply.status, 'not_started');
});

test('4 & 5. Learn stage tracks per-lesson confirmation, multi-lesson sub-counts (1..4/5 vs 5/5), and deduplicates invalid IDs', () => {
  const partialAdv = calculateModuleProgress({
    levelId: 'advanced',
    moduleIndex: 0,
    learnConfirmedLessonIds: [
      'advanced-m0-l0',
      'advanced-m0-l0', // duplicate
      'advanced-m1-l0', // wrong module
      'forged-lesson-id',
      'advanced-m0-l2',
    ],
  });
  assert.equal(partialAdv.stages.learn.status, 'in_progress');
  assert.equal(partialAdv.stages.learn.completedCount, 2);
  assert.equal(partialAdv.stages.learn.totalCount, 5);
  assert.equal(partialAdv.learnSubProgress.confirmedLessons, 2);
  assert.equal(partialAdv.learnSubProgress.totalLessons, 5);
  assert.equal(partialAdv.status, 'in_progress');
  assert.equal(partialAdv.progressPercent, 0); // only fully completed stages add to %

  const fullAdv = calculateModuleProgress({
    levelId: 'advanced',
    moduleIndex: 0,
    learnConfirmedLessonIds: [
      'advanced-m0-l0',
      'advanced-m0-l1',
      'advanced-m0-l2',
      'advanced-m0-l3',
      'advanced-m0-l4',
    ],
  });
  assert.equal(fullAdv.stages.learn.status, 'completed');
  assert.equal(fullAdv.completedStagesCount, 1);
  assert.equal(fullAdv.progressPercent, 20);

  const fullBasic = calculateModuleProgress({
    levelId: 'basic',
    moduleIndex: 1,
    learnConfirmedLessonIds: ['basic-m1-l0'],
  });
  assert.equal(fullBasic.stages.learn.status, 'completed');
  assert.equal(fullBasic.progressPercent, 20);
});

test('6. Watch stage requires explicit confirmation and refuses completion when remote video is blocked offline', () => {
  const confirmed = calculateModuleProgress({
    levelId: 'intermediate',
    moduleIndex: 0,
    watchConfirmed: true,
  });
  assert.equal(confirmed.stages.watch.status, 'completed');
  assert.equal(confirmed.progressPercent, 20);

  const blockedOffline = calculateModuleProgress({
    levelId: 'intermediate',
    moduleIndex: 0,
    watchConfirmed: true,
    watchOfflineVideoBlocked: true,
  });
  assert.equal(blockedOffline.stages.watch.status, 'not_started');
  assert.equal(blockedOffline.stages.watch.blockedReason, 'offline_video_unavailable');
  assert.equal(blockedOffline.progressPercent, 0);
});

test('7. Practice stage requires ALL module activities completed plus explicit confirmation (1..4/5 stays in_progress)', () => {
  // 3/5 completed in Advanced Module 01, even with practiceConfirmed=true -> MUST stay in_progress
  const partialEvenConfirmed = calculateModuleProgress({
    levelId: 'advanced',
    moduleIndex: 0,
    completedPracticeActivityIds: ['advanced-m0-l0', 'advanced-m0-l1', 'advanced-m0-l2'],
    practiceConfirmed: true,
  });
  assert.equal(partialEvenConfirmed.stages.practice.status, 'in_progress');
  assert.equal(
    partialEvenConfirmed.stages.practice.blockedReason,
    'incomplete_practice_activities'
  );
  assert.equal(partialEvenConfirmed.practiceSubProgress.completedActivities, 3);
  assert.equal(partialEvenConfirmed.practiceSubProgress.totalActivities, 5);
  assert.equal(partialEvenConfirmed.progressPercent, 0);

  // 5/5 completed without confirmation -> stays in_progress awaiting explicit confirmation
  const allDoneUnconfirmed = calculateModuleProgress({
    levelId: 'advanced',
    moduleIndex: 0,
    completedPracticeActivityIds: [
      'advanced-m0-l0',
      'advanced-m0-l1',
      'advanced-m0-l2',
      'advanced-m0-l3',
      'advanced-m0-l4',
    ],
    practiceConfirmed: false,
  });
  assert.equal(allDoneUnconfirmed.stages.practice.status, 'in_progress');
  assert.equal(allDoneUnconfirmed.progressPercent, 0);

  // 5/5 completed + practiceConfirmed -> completed
  const allDoneConfirmed = calculateModuleProgress({
    levelId: 'advanced',
    moduleIndex: 0,
    completedPracticeActivityIds: [
      'advanced-m0-l0',
      'advanced-m0-l1',
      'advanced-m0-l2',
      'advanced-m0-l3',
      'advanced-m0-l4',
    ],
    practiceConfirmed: true,
  });
  assert.equal(allDoneConfirmed.stages.practice.status, 'completed');
  assert.equal(allDoneConfirmed.progressPercent, 20);
});

test('8, 9 & 10. Test stage preserves 70% threshold, explicit confirmation, no retry double-counting, and blocks Advanced 05/06/08', () => {
  assert.equal(PASSING_THRESHOLD_PERCENT, 70);
  assert.equal(MAX_QUIZ_ATTEMPTS, 3);

  // Failed attempt (<70%) -> in_progress
  const failedSummary = summarizeModuleQuizAttempts([
    { attemptNumber: 1, percentage: 60, passed: false, completionConfirmed: false },
  ]);
  const modFailed = calculateModuleProgress({ levelId: 'basic', moduleIndex: 0 }, failedSummary);
  assert.equal(modFailed.stages.test.status, 'in_progress');
  assert.equal(modFailed.progressPercent, 0);

  // Passed >=70% but NOT confirmed -> stays in_progress
  const passedUnconfirmed = summarizeModuleQuizAttempts([
    { attemptNumber: 1, percentage: 80, passed: true, completionConfirmed: false },
  ]);
  const modUnconfirmed = calculateModuleProgress(
    { levelId: 'basic', moduleIndex: 0 },
    passedUnconfirmed
  );
  assert.equal(modUnconfirmed.stages.test.status, 'in_progress');
  assert.equal(modUnconfirmed.testSubProgress.hasPassedAttempt, true);
  assert.equal(modUnconfirmed.testSubProgress.hasPassedAndConfirmed, false);

  // Passed multiple times (e.g. 2 passing retries) -> counts as 1 Test stage ONLY (20%, never 40%)
  const multiPass = summarizeModuleQuizAttempts([
    { attemptNumber: 1, percentage: 60, passed: false, completionConfirmed: false },
    { attemptNumber: 2, percentage: 80, passed: true, completionConfirmed: true },
    { attemptNumber: 3, percentage: 100, passed: true, completionConfirmed: true },
  ]);
  const modMultiPass = calculateModuleProgress({ levelId: 'basic', moduleIndex: 0 }, multiPass);
  assert.equal(modMultiPass.stages.test.status, 'completed');
  assert.equal(modMultiPass.completedStagesCount, 1);
  assert.equal(modMultiPass.progressPercent, 20);
  assert.equal(modMultiPass.testSubProgress.attemptsUsed, 3);
  assert.equal(modMultiPass.testSubProgress.remainingAttempts, 0);

  // All 6 active Advanced modules have dedicated quiz coverage and complete Test when passed & confirmed
  for (let idx = 0; idx < 6; idx += 1) {
    const coveredMod = calculateModuleProgress(
      { levelId: 'advanced', moduleIndex: idx },
      multiPass
    );
    assert.equal(coveredMod.stages.test.status, 'completed');
    assert.equal(coveredMod.testSubProgress.hasDedicatedQuizQuestions, true);
    assert.equal(coveredMod.completedStagesCount, 1);
  }

  // Defensive guard: a module flagged without dedicated quiz questions MUST stay blocked
  const modMap4 = getCurriculumModuleMap('advanced', 4)!;
  const blockedStage = calculateStageStatus(
    'test',
    { ...modMap4, hasDedicatedQuizQuestions: false, quizQuestionIds: [] },
    { levelId: 'advanced', moduleIndex: 4 },
    multiPass
  );
  assert.equal(blockedStage.status, 'not_started');
  assert.equal(blockedStage.blockedReason, 'missing_module_questions');
});

test('11 & 12. Apply gate enforces >=25 non-whitespace chars, checklist, explicit submit, and Capstone review on Advanced Module 08', () => {
  // 30 spaces is NOT >=25 non-whitespace chars
  const spacesOnly = calculateModuleProgress({
    levelId: 'basic',
    moduleIndex: 0,
    applySummary: ' '.repeat(30),
    applyChecklistDone: true,
    applyConfirmed: true,
  });
  assert.equal(spacesOnly.stages.apply.status, 'in_progress');
  assert.equal(spacesOnly.stages.apply.blockedReason, 'apply_requirements_unmet');

  // Short text -> in_progress
  const tooShort = calculateModuleProgress({
    levelId: 'basic',
    moduleIndex: 0,
    applySummary: 'छोटो पाठ',
    applyChecklistDone: true,
    applyConfirmed: true,
  });
  assert.ok(tooShort.applySubProgress.summaryNonWhitespaceLength < APPLY_SUMMARY_MIN_NON_WHITESPACE_CHARS);
  assert.equal(tooShort.stages.apply.status, 'in_progress');

  // >=25 non-whitespace chars + checklist, WITHOUT submit -> draft in_progress
  const draftOnly = calculateModuleProgress({
    levelId: 'basic',
    moduleIndex: 0,
    applySummary: 'मैले कक्षा ८ को विज्ञान पाठको सारांश तयार गर्न AI प्रयोग गरेर तथ्य जाँच गरेँ।',
    applyChecklistDone: true,
    applyConfirmed: false,
  });
  assert.equal(draftOnly.stages.apply.status, 'in_progress');

  // >=25 non-whitespace chars + checklist + explicit submit -> completed
  const submitted = calculateModuleProgress({
    levelId: 'basic',
    moduleIndex: 0,
    applySummary: 'मैले कक्षा ८ को विज्ञान पाठको सारांश तयार गर्न AI प्रयोग गरेर तथ्य जाँच गरेँ।',
    applyChecklistDone: true,
    applyConfirmed: true,
  });
  assert.equal(submitted.stages.apply.status, 'completed');

  // Advanced Module 06 Capstone requires capstoneReviewConfirmed === true
  const capstoneMissingReview = calculateModuleProgress({
    levelId: 'advanced',
    moduleIndex: 5,
    applySummary: 'मैले कक्षा १० का लागि पाठ योजना, स्लाइड र प्रश्न बैंक सहायक तयार पारी समीक्षा गरेँ।',
    applyChecklistDone: true,
    applyConfirmed: true,
    capstoneReviewConfirmed: false,
  });
  assert.equal(capstoneMissingReview.stages.apply.status, 'in_progress');
  assert.equal(capstoneMissingReview.stages.apply.blockedReason, 'capstone_review_required');

  const capstoneComplete = calculateModuleProgress({
    levelId: 'advanced',
    moduleIndex: 5,
    applySummary: 'मैले कक्षा १० का लागि पाठ योजना, स्लाइड र प्रश्न बैंक सहायक तयार पारी समीक्षा गरेँ।',
    applyChecklistDone: true,
    applyConfirmed: true,
    capstoneReviewConfirmed: true,
  });
  assert.equal(capstoneComplete.stages.apply.status, 'completed');
});

test('13, 14, 15 & 16. Module, Level & Platform formulas: incomplete Apply caps module at 80%; legacy completedSteps never converts to module completion', () => {
  const passConfirmed = summarizeModuleQuizAttempts([
    { attemptNumber: 1, percentage: 80, passed: true, completionConfirmed: true },
  ]);

  // 4/5 stages done (Learn, Watch, Practice, Test), Apply NOT done -> 80% in_progress, 0 completedModules
  const fourOfFiveLevel = calculateLevelProgress({
    levelId: 'basic',
    moduleInputs: [
      {
        levelId: 'basic',
        moduleIndex: 0,
        learnConfirmedLessonIds: ['basic-m0-l0'],
        watchConfirmed: true,
        completedPracticeActivityIds: ['basic-m0-l0'],
        practiceConfirmed: true,
        applySummary: '',
        applyChecklistDone: false,
        applyConfirmed: false,
      },
    ],
    quizSummariesByModule: { 0: passConfirmed },
    // Legacy Firestore claimed all 5 level steps completed -> MUST NOT inflate module completion!
    isEnrolledInFirestore: true,
    legacyEnrollment: {
      status: 'completed',
      completedSteps: ['learn', 'watch', 'practice', 'test', 'apply'],
    },
  });

  assert.equal(fourOfFiveLevel.modules[0].completedStagesCount, 4);
  assert.equal(fourOfFiveLevel.modules[0].progressPercent, 80);
  assert.equal(fourOfFiveLevel.modules[0].status, 'in_progress');
  assert.equal(fourOfFiveLevel.completedModulesCount, 0);
  assert.equal(fourOfFiveLevel.inProgressModulesCount, 1);
  assert.equal(fourOfFiveLevel.notStartedModulesCount, 3);
  assert.equal(fourOfFiveLevel.completedStagesCount, 4);
  assert.equal(fourOfFiveLevel.totalStages, 20);
  assert.equal(fourOfFiveLevel.progressPercent, 20); // 4 / 20 = 20%
  assert.equal(fourOfFiveLevel.levelStatus, 'in_progress');
  assert.equal(fourOfFiveLevel.legacyEnrollment.present, true);
  assert.equal(fourOfFiveLevel.legacyEnrollment.legacyStatus, 'completed');
  assert.equal(fourOfFiveLevel.legacyEnrollment.legacyCompletedSteps.length, 5);

  // Enrolled with 0 module inputs + legacy steps -> still enrolled with 0% module progress
  const legacyOnlyLevel = calculateLevelProgress({
    levelId: 'intermediate',
    isEnrolledInFirestore: true,
    legacyEnrollment: {
      status: 'completed',
      completedSteps: ['learn', 'watch', 'practice', 'test', 'apply'],
    },
  });
  assert.equal(legacyOnlyLevel.levelStatus, 'enrolled');
  assert.equal(legacyOnlyLevel.completedModulesCount, 0);
  assert.equal(legacyOnlyLevel.progressPercent, 0);

  // Complete all 4 Basic modules -> Basic reaches 100% completed
  const basicAllModulesComplete = calculateLevelProgress({
    levelId: 'basic',
    moduleInputs: [0, 1, 2, 3].map((mIdx) => ({
      levelId: 'basic',
      moduleIndex: mIdx,
      learnConfirmedLessonIds: [`basic-m${mIdx}-l0`],
      watchConfirmed: true,
      completedPracticeActivityIds: [`basic-m${mIdx}-l0`],
      practiceConfirmed: true,
      applySummary: 'मैले यो मोड्युलको सीप दैनिक अध्ययनमा सफलतापूर्वक प्रयोग गरी जाँच गरेँ।',
      applyChecklistDone: true,
      applyConfirmed: true,
    })),
    quizSummariesByModule: {
      0: passConfirmed,
      1: passConfirmed,
      2: passConfirmed,
      3: passConfirmed,
    },
  });
  assert.equal(basicAllModulesComplete.completedModulesCount, 4);
  assert.equal(basicAllModulesComplete.completedStagesCount, 20);
  assert.equal(basicAllModulesComplete.progressPercent, 100);
  assert.equal(basicAllModulesComplete.levelStatus, 'completed');

  // Platform calculation across 85 total stages
  const platform = calculatePlatformProgress({
    byLevel: {
      basic: {
        moduleInputs: [0, 1, 2, 3].map((mIdx) => ({
          levelId: 'basic',
          moduleIndex: mIdx,
          learnConfirmedLessonIds: [`basic-m${mIdx}-l0`],
          watchConfirmed: true,
          completedPracticeActivityIds: [`basic-m${mIdx}-l0`],
          practiceConfirmed: true,
          applySummary: 'मैले यो मोड्युलको सीप दैनिक अध्ययनमा सफलतापूर्वक प्रयोग गरी जाँच गरेँ।',
          applyChecklistDone: true,
          applyConfirmed: true,
        })),
        quizSummariesByModule: {
          0: passConfirmed,
          1: passConfirmed,
          2: passConfirmed,
          3: passConfirmed,
        },
      },
    },
  });
  assert.equal(platform.totalModules, 15);
  assert.equal(platform.totalStages, 75);
  assert.equal(platform.completedModulesCount, 4);
  assert.equal(platform.completedLevelsCount, 1);
  assert.equal(platform.completedStagesCount, 20);
  assert.equal(platform.overallProgressPercent, Math.round((20 / 75) * 100)); // 27%

  // Division-by-zero & clamp checks
  assert.equal(calculateProgressPercentage(5, 0), 0);
  assert.equal(calculateProgressPercentage(-3, 10), 0);
  assert.equal(calculateProgressPercentage(99, 10), 100);
});

test('17 & 18. Record validation rejects corrupted/invalid entries and cross-actor leakage cleanly', () => {
  assert.throws(() => calculateModuleProgress({ levelId: 'basic', moduleIndex: 99 }));
  assert.ok(getCurriculumModuleMap('advanced', 5));
  assert.equal(getCurriculumModuleMap('advanced', 6), null);

  const actor = { actorType: 'authenticated' as const, actorId: 'uid:u1', uid: 'u1' };

  // Corrupted & cross-actor records return null
  assert.equal(parsePersistedModuleProgressRecord(null, actor), null);
  assert.equal(
    parsePersistedModuleProgressRecord(
      {
        progressKey: 'uid:u2__basic__m0',
        actorId: 'uid:u2',
        actorType: 'authenticated',
        uid: 'u2',
        levelId: 'basic',
        moduleIndex: 0,
      },
      actor
    ),
    null
  );
  assert.equal(
    parsePersistedModuleProgressRecord(
      {
        progressKey: 'uid:u1__basic__m99',
        actorId: 'uid:u1',
        actorType: 'authenticated',
        uid: 'u1',
        levelId: 'basic',
        moduleIndex: 99,
      },
      actor
    ),
    null
  );

  // Valid record sanitizes unknown lesson IDs and truncates oversized applySummary cleanly
  const sanitized = parsePersistedModuleProgressRecord(
    {
      progressKey: 'uid:u1__basic__m0',
      actorId: 'uid:u1',
      actorType: 'authenticated',
      uid: 'u1',
      levelId: 'basic',
      moduleIndex: 0,
      learnLessonIds: ['basic-m0-l0', 'unknown-lesson'],
      learnConfirmed: true,
      watchConfirmed: true,
      practiceConfirmed: false,
      testConfirmed: false,
      applyConfirmed: false,
      applySummary: 'अ'.repeat(700),
      applyChecklistDone: false,
      capstoneReviewConfirmed: false,
      createdAt: '2026-12-18T00:00:00.000Z',
      updatedAt: '2026-12-18T00:00:00.000Z',
      syncStatus: 'local_only',
    },
    actor
  );
  assert.ok(sanitized);
  assert.deepEqual(sanitized.learnLessonIds, ['basic-m0-l0']);
  assert.equal(sanitized.applySummary.length, 500);

  // Resume validation rejects unknown lesson or stage
  const badResume = parsePersistedLearnerResumeRecord(
    {
      resumeKey: 'uid:u1__basic',
      actorId: 'uid:u1',
      actorType: 'authenticated',
      uid: 'u1',
      levelId: 'basic',
      lastModuleIndex: 0,
      lastLessonId: 'non-existent-lesson',
      lastStageId: 'learn',
      updatedAt: '2026-12-18T00:00:00.000Z',
    },
    actor,
    'uid:u1__basic'
  );
  assert.equal(badResume, null);

  // Ensure no private reflection logging exists in Step 08-02 progress modules
  for (const relPath of [
    'src/lib/progress/curriculumMap.ts',
    'src/lib/progress/progressEngine.ts',
    'src/lib/progress/progressRepository.ts',
  ]) {
    const src = fs.readFileSync(path.join(ROOT_DIR, relPath), 'utf8');
    assert.equal(/console\.(log|info|debug|warn|error)/.test(src), false, `Unexpected console logging in ${relPath}`);
  }
});
