import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import QRCode from 'qrcode';
import { COURSE_LEVELS } from '../src/data/platformContent';
import { MASTER_EXAM_QUESTIONS } from '../src/data/masterExamData';
import { TRANSLATIONS } from '../src/i18n/translations';
import {
  findValidCertificateForLevel,
  getBestAttemptForLevel,
  getCertificateLevelDisplayInfo,
  getMasterExamDistributionSummary,
  getQuestionsForCertificateLevel,
  getUnansweredQuestionNumbers,
  gradeLevelAssessment,
  gradeMasterExam,
  isMasterAnswerCorrect,
  isMasterQuestionAnswered,
  MASTER_EXAM_PASS_PERCENT,
  MASTER_EXAM_TOTAL_QUESTIONS,
  MasterExamAnswers,
  normalizeAndValidateNepalPhone,
  resolveCarriedOverScoresForLevel,
} from '../src/lib/exam/masterExamEngine';
import {
  buildCertificateVerificationHash,
  buildCertificateVerificationUrl,
  lookupPublicCertificate,
} from '../src/lib/exam/workshopFirestore';
import { CLOUD_PRACTICE_SYNC_ENABLED } from '../src/lib/syncManager';
import { CLOUD_PROGRESS_SYNC_ENABLED } from '../src/lib/progress/progressSyncManager';

describe('Master Examination Question Bank & Distribution', () => {
  it('contains exactly 26 unique questions split 10 Basic + 10 Intermediate + 6 Advanced', () => {
    const summary = getMasterExamDistributionSummary(MASTER_EXAM_QUESTIONS);
    assert.equal(summary.total, 26);
    assert.equal(MASTER_EXAM_QUESTIONS.length, MASTER_EXAM_TOTAL_QUESTIONS);
    assert.equal(summary.byLevel.basic, 10);
    assert.equal(summary.byLevel.intermediate, 10);
    assert.equal(summary.byLevel.advanced, 6);

    const ids = new Set(MASTER_EXAM_QUESTIONS.map((q) => q.id));
    assert.equal(ids.size, 26);
  });

  it('includes Single Choice, Multiple Select, and True/False formats with valid options and module mappings', () => {
    const summary = getMasterExamDistributionSummary(MASTER_EXAM_QUESTIONS);
    assert.equal(summary.byType.single_choice, 14);
    assert.equal(summary.byType.multiple_select, 8);
    assert.equal(summary.byType.true_false, 4);

    for (const q of MASTER_EXAM_QUESTIONS) {
      const level = COURSE_LEVELS.find((l) => l.id === q.levelId);
      assert.ok(level, `Level missing for ${q.id}`);
      assert.ok(
        q.moduleIndex >= 0 && q.moduleIndex < level.modules.length,
        `Invalid moduleIndex ${q.moduleIndex} for ${q.id}`
      );
      assert.ok(q.prompt.trim().length > 10);
      assert.ok(q.explanation.trim().length > 10);

      if (q.type === 'true_false') {
        assert.equal(q.options.length, 2);
        assert.equal(q.correctOptionIndices.length, 1);
      } else if (q.type === 'single_choice') {
        assert.equal(q.options.length, 4);
        assert.equal(q.correctOptionIndices.length, 1);
      } else {
        assert.equal(q.options.length, 4);
        assert.ok(
          q.correctOptionIndices.length >= 2,
          `Multiple select ${q.id} must have >= 2 correct options`
        );
      }

      for (const idx of q.correctOptionIndices) {
        assert.ok(idx >= 0 && idx < q.options.length);
      }
    }
  });

  it('focuses all 6 Advanced questions on the 6 active Teachers & Educators modules (0..5)', () => {
    const advQuestions = MASTER_EXAM_QUESTIONS.filter((q) => q.levelId === 'advanced');
    assert.equal(advQuestions.length, 6);
    const coveredModules = new Set(advQuestions.map((q) => q.moduleIndex));
    assert.equal(coveredModules.size, 6, 'All 6 active Advanced teacher modules should be covered');
    assert.deepEqual([...coveredModules].sort(), [0, 1, 2, 3, 4, 5]);
  });
});

describe('Master Examination Grading Engine (Single Choice, Multiple Select, True/False)', () => {
  it('grades Single Choice strictly on exact 1-option selection', () => {
    const sc = MASTER_EXAM_QUESTIONS.find((q) => q.type === 'single_choice')!;
    const correctIdx = sc.correctOptionIndices[0];
    const wrongIdx = (correctIdx + 1) % sc.options.length;

    assert.equal(isMasterAnswerCorrect(sc, [correctIdx]), true);
    assert.equal(isMasterAnswerCorrect(sc, [wrongIdx]), false);
    assert.equal(isMasterAnswerCorrect(sc, []), false);
    assert.equal(isMasterAnswerCorrect(sc, [correctIdx, wrongIdx]), false);
  });

  it('grades Multiple Select with 1 mark ONLY on exact complete match and 0 marks on partial or extra selections', () => {
    const ms = MASTER_EXAM_QUESTIONS.find(
      (q) => q.type === 'multiple_select' && q.correctOptionIndices.length >= 3
    )!;
    const exact = ms.correctOptionIndices;
    const reversedExact = [...exact].reverse();
    const partialSubset = exact.slice(0, exact.length - 1);
    const wrongIdx = [0, 1, 2, 3].find((i) => !exact.includes(i))!;
    const overSelected = [...exact, wrongIdx];

    assert.equal(isMasterAnswerCorrect(ms, exact), true);
    assert.equal(isMasterAnswerCorrect(ms, reversedExact), true);
    assert.equal(isMasterAnswerCorrect(ms, partialSubset), false, 'Partial selection must score 0');
    assert.equal(isMasterAnswerCorrect(ms, overSelected), false, 'Extra wrong selection must score 0');
    assert.equal(isMasterAnswerCorrect(ms, [wrongIdx]), false);
    assert.equal(isMasterAnswerCorrect(ms, []), false);
  });

  it('grades True/False strictly on exact selection', () => {
    const tf = MASTER_EXAM_QUESTIONS.find((q) => q.type === 'true_false')!;
    const correctIdx = tf.correctOptionIndices[0];
    const wrongIdx = correctIdx === 0 ? 1 : 0;

    assert.equal(isMasterAnswerCorrect(tf, [correctIdx]), true);
    assert.equal(isMasterAnswerCorrect(tf, [wrongIdx]), false);
    assert.equal(isMasterAnswerCorrect(tf, []), false);
  });

  it('tracks answered vs unanswered questions accurately before submit', () => {
    const answers: MasterExamAnswers = {};
    assert.equal(getUnansweredQuestionNumbers(MASTER_EXAM_QUESTIONS, answers).length, 26);

    for (const q of MASTER_EXAM_QUESTIONS.slice(0, 25)) {
      answers[q.id] = q.correctOptionIndices;
      assert.equal(isMasterQuestionAnswered(q, answers[q.id]), true);
    }
    const missing = getUnansweredQuestionNumbers(MASTER_EXAM_QUESTIONS, answers);
    assert.deepEqual(missing, [26]);
  });

  it('enforces 60% pass boundary (16/26 passes, 15/26 fails) and computes level-wise diagnostics', () => {
    // 15/26 = 58% -> fail (8 Basic, 6 Intermediate, 1 Advanced)
    const failingAnswers: MasterExamAnswers = {};
    const basicQs = MASTER_EXAM_QUESTIONS.filter((q) => q.levelId === 'basic');
    const intQs = MASTER_EXAM_QUESTIONS.filter((q) => q.levelId === 'intermediate');
    const advQs = MASTER_EXAM_QUESTIONS.filter((q) => q.levelId === 'advanced');

    basicQs.forEach((q, i) => {
      failingAnswers[q.id] = i < 8 ? q.correctOptionIndices : [(q.correctOptionIndices[0] + 1) % q.options.length];
    });
    intQs.forEach((q, i) => {
      failingAnswers[q.id] = i < 6 ? q.correctOptionIndices : [(q.correctOptionIndices[0] + 1) % q.options.length];
    });
    advQs.forEach((q, i) => {
      failingAnswers[q.id] = i < 1 ? q.correctOptionIndices : [(q.correctOptionIndices[0] + 1) % q.options.length];
    });

    const failResult = gradeMasterExam(failingAnswers, MASTER_EXAM_QUESTIONS);
    assert.equal(failResult.totalCorrect, 15);
    assert.equal(failResult.scorePercent, 58);
    assert.equal(failResult.passed, false);
    assert.equal(failResult.passThresholdPercent, MASTER_EXAM_PASS_PERCENT);
    assert.equal(failResult.levelBreakdown.basic.correctCount, 8);
    assert.equal(failResult.levelBreakdown.basic.band, 'strong');
    assert.equal(failResult.levelBreakdown.intermediate.correctCount, 6);
    assert.equal(failResult.levelBreakdown.intermediate.band, 'moderate');
    assert.equal(failResult.levelBreakdown.advanced.correctCount, 1);
    assert.equal(failResult.levelBreakdown.advanced.band, 'needs_review');
    assert.ok(failResult.levelBreakdown.advanced.recommendedModules.length > 0);
    assert.ok(failResult.recommendedLevelIds.includes('intermediate'));
    assert.ok(failResult.recommendedLevelIds.includes('advanced'));

    // Flip 1 Advanced question to correct -> 16/26 = 62% -> pass
    const passingAnswers = {
      ...failingAnswers,
      [advQs[1].id]: advQs[1].correctOptionIndices,
    };
    const passResult = gradeMasterExam(passingAnswers, MASTER_EXAM_QUESTIONS);
    assert.equal(passResult.totalCorrect, 16);
    assert.equal(passResult.scorePercent, 62);
    assert.equal(passResult.passed, true);
  });
});

describe('Certificate Verification Helpers, QR Generation & Security Boundaries', () => {
  it('generates valid verification hash/URL and local offline QR DataURL', async () => {
    const certId = 'ASW-TEST01-2026';
    const hash = buildCertificateVerificationHash(certId);
    const url = buildCertificateVerificationUrl(certId);

    assert.equal(hash, '#verify/ASW-TEST01-2026');
    assert.ok(url.endsWith('#verify/ASW-TEST01-2026'));

    const qrDataUrl = await QRCode.toDataURL(url, { width: 192, margin: 1 });
    assert.ok(qrDataUrl.startsWith('data:image/png;base64,'));
  });

  it('rejects malformed Certificate IDs before Firestore lookup', async () => {
    const resEmpty = await lookupPublicCertificate('   ');
    assert.deepEqual(resEmpty, { found: false, reason: 'invalid_id' });

    const resInjected = await lookupPublicCertificate('../../users/uid1');
    assert.deepEqual(resInjected, { found: false, reason: 'invalid_id' });
  });

  it('contains zero hardcoded Admin PINs or localStorage certificate tampering in WorkshopMVP', () => {
    const workshopSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/WorkshopMVP.tsx'),
      'utf8'
    );
    assert.equal(workshopSource.includes('1234'), false, 'Hardcoded PIN 1234 must be removed');
    assert.equal(workshopSource.includes('admin2083'), false, 'Hardcoded PIN admin2083 must be removed');
    assert.equal(
      workshopSource.includes('aisikau_workshop_participants_v1'),
      false,
      'localStorage participant/certificate store must be removed'
    );
    assert.equal(workshopSource.includes('localStorage'), false);
  });

  it('preserves disabled cloud sync flags and hardened Firestore rules invariants', () => {
    assert.equal(CLOUD_PROGRESS_SYNC_ENABLED, false);
    assert.equal(CLOUD_PRACTICE_SYNC_ENABLED, false);

    const rules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
    assert.ok(rules.includes('match /admins/{adminId}'));
    assert.ok(rules.includes('allow create, update, delete: if false;'));
    assert.ok(rules.includes('match /masterExamAttempts/{attemptId}'));
    assert.ok(rules.includes('match /certificates/{certificateId}'));
    assert.ok(rules.includes('match /certificateVerifications/{certificateId}'));
    assert.ok(rules.includes('data.totalQuestions == 30'));
    assert.ok(rules.includes('data.passed == (data.totalCorrect >= 18)'));
    assert.ok(rules.includes('data.scorePercent >= 60'));
    assert.ok(rules.includes('isValidNepalPhone(data.phoneNumber)'));
    assert.ok(rules.includes('match /users/{userId}'));
    assert.ok(rules.includes('match /enrollments/{levelId}'));
    assert.ok(rules.includes('match /contactInquiries/{inquiryId}'));
  });
});

describe('Three-Level Assessments, Nepal Phone Validation & Retake Preservation', () => {
  it('grades Basic (10 Qs), Intermediate (20 Qs), and Advanced (26 Qs) cumulative assessments at 60% pass threshold', () => {
    const basicQs = getQuestionsForCertificateLevel('basic');
    const intQs = getQuestionsForCertificateLevel('intermediate');
    const advQs = getQuestionsForCertificateLevel('advanced');
    assert.equal(basicQs.length, 10);
    assert.equal(intQs.length, 20);
    assert.equal(advQs.length, 26);

    const basicPassAns: MasterExamAnswers = {};
    basicQs.forEach((q, idx) => {
      basicPassAns[q.id] =
        idx < 6 ? q.correctOptionIndices : [(q.correctOptionIndices[0] + 1) % q.options.length];
    });
    const basicRes = gradeLevelAssessment('basic', basicPassAns);
    assert.equal(basicRes.assessmentLevel, 'basic');
    assert.equal(basicRes.totalQuestions, 10);
    assert.equal(basicRes.totalCorrect, 6);
    assert.equal(basicRes.scorePercent, 60);
    assert.equal(basicRes.passed, true);

    const intFailAns: MasterExamAnswers = {};
    intQs.forEach((q, idx) => {
      intFailAns[q.id] =
        idx < 11 ? q.correctOptionIndices : [(q.correctOptionIndices[0] + 1) % q.options.length];
    });
    const intFailRes = gradeLevelAssessment('intermediate', intFailAns);
    assert.equal(intFailRes.assessmentLevel, 'intermediate');
    assert.equal(intFailRes.totalQuestions, 20);
    assert.equal(intFailRes.totalCorrect, 11);
    assert.equal(intFailRes.scorePercent, 55);
    assert.equal(intFailRes.passed, false);
  });

  it('validates Nepali mobile phone formats (+977 and 10-digit 96/97/98 numbers, including Nepali digits)', () => {
    const r1 = normalizeAndValidateNepalPhone('9841234567');
    assert.deepEqual(r1, { valid: true, localTenDigit: '9841234567', normalized: '+9779841234567' });

    const r2 = normalizeAndValidateNepalPhone('+977 970-123-4567');
    assert.deepEqual(r2, { valid: true, localTenDigit: '9701234567', normalized: '+9779701234567' });

    const rNepali = normalizeAndValidateNepalPhone('९८४१२३४५६७');
    assert.deepEqual(rNepali, {
      valid: true,
      localTenDigit: '9841234567',
      normalized: '+9779841234567',
    });

    assert.equal(normalizeAndValidateNepalPhone('9512345678').valid, false);
    assert.equal(normalizeAndValidateNepalPhone('98412345').valid, false);
    assert.equal(normalizeAndValidateNepalPhone('   ').valid, false);
  });

  it('preserves attempt history, selects best attempt per level, and prevents duplicate valid certificates per level', () => {
    const attempts = [
      { attemptId: 'att3', assessmentLevel: 'basic' as const, totalQuestions: 10, totalCorrect: 9, scorePercent: 90, passed: true },
      { attemptId: 'att2', assessmentLevel: 'basic' as const, totalQuestions: 10, totalCorrect: 7, scorePercent: 70, passed: true },
      { attemptId: 'att1', assessmentLevel: 'basic' as const, totalQuestions: 10, totalCorrect: 5, scorePercent: 50, passed: false },
      { attemptId: 'att4', assessmentLevel: 'intermediate' as const, totalQuestions: 20, totalCorrect: 14, scorePercent: 70, passed: true },
    ];

    const bestBasic = getBestAttemptForLevel(attempts, 'basic');
    assert.equal(bestBasic?.attemptId, 'att3');
    assert.equal(bestBasic?.scorePercent, 90);

    const bestInt = getBestAttemptForLevel(attempts, 'intermediate');
    assert.equal(bestInt?.attemptId, 'att4');

    assert.equal(getBestAttemptForLevel(attempts, 'advanced'), null);

    const certs = [
      { certificateId: 'ASB-1', certificateLevel: 'basic' as const, status: 'valid' },
      { certificateId: 'ASI-1', certificateLevel: 'intermediate' as const, status: 'revoked' },
    ];
    assert.equal(findValidCertificateForLevel(certs, 'basic')?.certificateId, 'ASB-1');
    assert.equal(findValidCertificateForLevel(certs, 'intermediate'), null);
    assert.equal(findValidCertificateForLevel(certs, 'advanced'), null);
  });

  it('keeps mark-free certificate metadata and proper next-level transitions without exposing marks in verification view', () => {
    const basicMeta = getCertificateLevelDisplayInfo('basic');
    const intMeta = getCertificateLevelDisplayInfo('intermediate');
    const advMeta = getCertificateLevelDisplayInfo('advanced');

    assert.equal(basicMeta.nextLevel, 'intermediate');
    assert.equal(intMeta.nextLevel, 'advanced');
    assert.equal(advMeta.nextLevel, undefined);
    assert.equal(basicMeta.completionDescriptionNepali.includes('%'), false);
    assert.equal(intMeta.completionDescriptionNepali.includes('%'), false);
    assert.equal(advMeta.completionDescriptionNepali.includes('%'), false);

    const verifySource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/CertificateVerificationView.tsx'),
      'utf8'
    );
    assert.equal(verifySource.includes('scorePercent'), false);
    assert.equal(verifySource.includes('totalCorrect'), false);
    assert.equal(verifySource.includes('phoneNumber'), false);
  });

  it('replaces कार्यशाला MVP with प्रमाणपत्र in navigation, hides AI पाठयोजना from learner nav while preserving AILessonPlanner.tsx, and shows required Certificate flows', () => {
    const navbarSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/Navbar.tsx'),
      'utf8'
    );
    assert.equal(navbarSource.includes('कार्यशाला MVP'), false);
    assert.equal(navbarSource.includes('AI पाठयोजना'), false);
    assert.equal(navbarSource.includes("t('nav.certificate')"), true);
    assert.equal(TRANSLATIONS.ne['nav.certificate'], 'प्रमाणपत्र');

    const plannerPath = path.resolve(process.cwd(), 'src/components/AILessonPlanner.tsx');
    assert.equal(fs.existsSync(plannerPath), true, 'AILessonPlanner.tsx must be preserved intact');
    const plannerSource = fs.readFileSync(plannerPath, 'utf8');
    assert.ok(plannerSource.includes('AI पाठयोजना'));

    const workshopSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/WorkshopMVP.tsx'),
      'utf8'
    );
    assert.ok(
      workshopSource.includes(
        'आफ्नो सिकाइको तहअनुसार Quiz तथा परीक्षा पूरा गरी पास भएपछि सम्बन्धित तहको प्रमाणपत्र प्राप्त गर्नुहोस्। यदि परीक्षा पास गर्न सक्नुभएन भने अनलाइन कोर्स पुनः अध्ययन गरी फेरि परीक्षा दिन सक्नुहुन्छ।'
      )
    );
    assert.ok(workshopSource.includes('प्रमाणपत्र प्राप्त गर्नुहोस्'));
    assert.ok(workshopSource.includes('फेरि परीक्षा दिनुहोस्'));
    assert.ok(workshopSource.includes('कोर्स पुनरावलोकन गर्नुहोस्'));
    assert.ok(workshopSource.includes('सम्बन्धित अनलाइन कोर्स अध्ययन गर्नुहोस्'));
    assert.ok(workshopSource.includes('पुनः परीक्षा दिनुहोस्'));
    assert.ok(workshopSource.includes('मेरो प्राप्त प्रमाणपत्रहरू (My Certificates)'));
    assert.ok(workshopSource.includes('मान्य (Valid)'));
    assert.ok(workshopSource.includes('प्रमाणपत्र डाउनलोड (PNG)'));
    assert.ok(workshopSource.includes('exportCertificateAsPng'));
    assert.ok(workshopSource.includes('saveLocalCertificate'));

    // Official Assessment action bar must NOT contain the practice button
    assert.equal(
      workshopSource.includes('<span>अभ्यास क्विज (Practice)</span>'),
      false,
      'Practice button must be hidden from Official Assessment section'
    );

    const basicMeta = getCertificateLevelDisplayInfo('basic');
    const intMeta = getCertificateLevelDisplayInfo('intermediate');
    const advMeta = getCertificateLevelDisplayInfo('advanced');
    assert.equal(basicMeta.courseTitleLabel, 'Basic — AI Literacy & Practical Use');
    assert.equal(intMeta.courseTitleLabel, 'Intermediate — AI Productivity & Professional Skills');
    assert.equal(advMeta.courseTitleLabel, 'Advanced — AI Reasoning, Concept Automation & Innovation');
  });
});

describe('Approved Code Fixes & Quiz Quality Regression Checks', () => {
  it('diversifies Multiple Select answer patterns (both 2- and 3-correct sets) with exact-set grading', () => {
    const msQuestions = MASTER_EXAM_QUESTIONS.filter((q) => q.type === 'multiple_select');
    assert.equal(msQuestions.length, 8);

    const uniquePatterns = new Set(msQuestions.map((q) => JSON.stringify(q.correctOptionIndices)));
    assert.ok(uniquePatterns.size >= 5, `Expected >= 5 distinct MS answer combinations, got ${uniquePatterns.size}`);

    const twoOptionSets = msQuestions.filter((q) => q.correctOptionIndices.length === 2);
    const threeOptionSets = msQuestions.filter((q) => q.correctOptionIndices.length === 3);
    assert.ok(twoOptionSets.length >= 3, 'Multiple Select bank must include 2-correct-option questions');
    assert.ok(threeOptionSets.length >= 3, 'Multiple Select bank must include 3-correct-option questions');
    assert.ok(
      msQuestions.some((q) => !q.correctOptionIndices.includes(0)),
      'Not every Multiple Select question should include option index 0'
    );

    const sampleTwo = twoOptionSets[0];
    assert.equal(isMasterAnswerCorrect(sampleTwo, sampleTwo.correctOptionIndices), true);
    assert.equal(isMasterAnswerCorrect(sampleTwo, [sampleTwo.correctOptionIndices[0]]), false);
    const extraWrong = [0, 1, 2, 3].find((i) => !sampleTwo.correctOptionIndices.includes(i))!;
    assert.equal(
      isMasterAnswerCorrect(sampleTwo, [...sampleTwo.correctOptionIndices, extraWrong]),
      false
    );
  });

  it('balances option lengths across Master Exam Single Choice and Multiple Select questions', () => {
    for (const q of MASTER_EXAM_QUESTIONS) {
      if (q.type === 'true_false') continue;
      const lens = q.options.map((opt) => opt.trim().length);
      const wrongIndices = [0, 1, 2, 3].filter((i) => !q.correctOptionIndices.includes(i));
      const correctAvg =
        q.correctOptionIndices.reduce((sum, idx) => sum + lens[idx], 0) /
        q.correctOptionIndices.length;
      const wrongAvg =
        wrongIndices.reduce((sum, idx) => sum + lens[idx], 0) / wrongIndices.length;
      const ratio = correctAvg / wrongAvg;
      assert.ok(
        ratio < 1.35,
        `Question ${q.id} correct-to-distractor length ratio ${ratio.toFixed(2)} is too skewed (${JSON.stringify(lens)})`
      );
    }
  });

  it('preserves temporary participant session info in App memory across review navigation and guards one-time phone prefill', () => {
    const appSource = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
    assert.ok(appSource.includes('workshopParticipantSession'));
    assert.ok(appSource.includes('setWorkshopParticipantSession(null)'));
    assert.ok(appSource.includes('participantSession={workshopParticipantSession}'));
    assert.ok(appSource.includes('onParticipantSessionChange={setWorkshopParticipantSession}'));

    const workshopSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/WorkshopMVP.tsx'),
      'utf8'
    );
    assert.ok(workshopSource.includes('hasPrefilledPhoneUidRef'));
    assert.ok(workshopSource.includes('phonePrefillApplied'));
    assert.ok(workshopSource.includes('phoneEdited'));
    assert.ok(workshopSource.includes('onParticipantSessionChange?.(null)'));
  });

  it('points Firestore security test default rules path to root firestore.rules (not proposed/firestore.rules)', () => {
    const secTestSource = fs.readFileSync(
      path.resolve(process.cwd(), 'tests/firestore.security.test.ts'),
      'utf8'
    );
    assert.equal(secTestSource.includes('proposed'), false);
    assert.ok(secTestSource.includes("path.resolve(process.cwd(), 'firestore.rules')"));
    assert.ok(secTestSource.includes('process.env.FIRESTORE_RULES_PATH'));
  });
});

describe('Certificate Local Persistence & Next-Level Starting Index', () => {
  it('starts Next Level directly at the new level questions (Q11 for Intermediate, Q21 for Advanced)', () => {
    const workshopSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/WorkshopMVP.tsx'),
      'utf8'
    );
    assert.ok(
      workshopSource.includes('startFromNewQuestions: boolean = true'),
      'handleStartAssessment must default startFromNewQuestions to true'
    );
    assert.ok(
      workshopSource.includes('handleStartAssessment(nextLevel, true)'),
      'handleContinueToNextLevel must pass true to startFromNewQuestions'
    );
    assert.ok(
      workshopSource.includes('handleStartAssessment(selectedLevel, true)'),
      'Launcher button must start directly from selected level questions'
    );
    assert.equal(
      workshopSource.includes('handleStartAssessment(selectedLevel)'),
      false,
      'No launcher call should omit startFromNewQuestions'
    );
    assert.equal(
      workshopSource.includes('handleStartAssessment(latestResult.level)'),
      false,
      'No retake call should omit startFromNewQuestions'
    );
    assert.ok(
      workshopSource.includes('startingIndex = 10; // Question 11 (Intermediate section)'),
      'Intermediate must start at question index 10 (Question 11)'
    );
    assert.ok(
      workshopSource.includes('startingIndex = 20; // Question 21 (Advanced section)'),
      'Advanced must start at question index 20 (Question 21)'
    );
  });

  it('provides reliable local certificate store and merge utilities', async () => {
    const { mergeCertificatesWithLocal } = await import('../src/lib/exam/localCertificateStore');
    assert.equal(typeof mergeCertificatesWithLocal, 'function');

    const sampleRemote = [
      {
        certificateId: 'ASB-REMOTE-1',
        userId: 'user1',
        attemptId: 'att1',
        learnerName: 'Test Learner',
        phoneNumber: '+9779841234567',
        certificateLevel: 'basic' as const,
        status: 'valid' as const,
      },
    ];

    const merged = mergeCertificatesWithLocal(sampleRemote, 'user1');
    assert.ok(Array.isArray(merged));
    assert.equal(merged.length, 1);
    assert.equal(merged[0].certificateId, 'ASB-REMOTE-1');
  });

  it('exports direct PNG downloader and iframe-safe print helper', async () => {
    const { exportCertificateAsPng, safePrintCertificate } = await import(
      '../src/lib/exam/certificateExporter'
    );
    assert.equal(typeof exportCertificateAsPng, 'function');
    assert.equal(typeof safePrintCertificate, 'function');
  });
});

describe('Carry-Over Passed Level Scores & Submit Validation', () => {
  it('resolves carried-over scores accurately for Basic, Intermediate, and Advanced', () => {
    const sampleAttempts = [
      {
        attemptId: 'b1',
        assessmentLevel: 'basic' as const,
        totalQuestions: 10,
        totalCorrect: 5,
        basicScore: 5,
        scorePercent: 50,
        passed: false,
      },
      {
        attemptId: 'b2',
        assessmentLevel: 'basic' as const,
        totalQuestions: 10,
        totalCorrect: 7,
        basicScore: 7,
        scorePercent: 70,
        passed: true,
      },
      {
        attemptId: 'b3',
        assessmentLevel: 'basic' as const,
        totalQuestions: 10,
        totalCorrect: 9,
        basicScore: 9,
        scorePercent: 90,
        passed: true,
      },
      {
        attemptId: 'i1',
        assessmentLevel: 'intermediate' as const,
        totalQuestions: 20,
        totalCorrect: 15,
        basicScore: 8,
        intermediateScore: 7,
        scorePercent: 75,
        passed: true,
      },
    ];

    // Basic never carries over any prior level
    assert.deepEqual(resolveCarriedOverScoresForLevel('basic', sampleAttempts), {});

    // No passed attempts -> empty carried scores
    assert.deepEqual(resolveCarriedOverScoresForLevel('intermediate', [sampleAttempts[0]]), {});

    // Intermediate carries best passed Basic score
    assert.deepEqual(resolveCarriedOverScoresForLevel('intermediate', sampleAttempts), {
      basic: 9,
    });

    // Intermediate falls back to 6 when valid Basic certificate exists without attempt record
    assert.deepEqual(
      resolveCarriedOverScoresForLevel('intermediate', [], { basic: { status: 'valid' } }),
      { basic: 6 }
    );

    // Advanced carries only Basic when Intermediate has not been passed
    assert.deepEqual(
      resolveCarriedOverScoresForLevel('advanced', [sampleAttempts[1]]),
      { basic: 7 }
    );

    // Advanced carries both Basic and Intermediate when both are passed
    assert.deepEqual(resolveCarriedOverScoresForLevel('advanced', sampleAttempts), {
      basic: 9,
      intermediate: 7,
    });
  });

  it('skips carried-over levels in getUnansweredQuestionNumbers while keeping first-time takers strict', () => {
    const intQs = getQuestionsForCertificateLevel('intermediate');
    const advQs = getQuestionsForCertificateLevel('advanced');

    // First-time Intermediate taker must answer all 20 questions
    assert.equal(getUnansweredQuestionNumbers(intQs, {}).length, 20);

    // Basic carried over -> only Q11..Q20 are required
    assert.deepEqual(
      getUnansweredQuestionNumbers(intQs, {}, ['basic']),
      [11, 12, 13, 14, 15, 16, 17, 18, 19, 20]
    );

    // Answering only Q11..Q20 yields zero unanswered when Basic is carried over
    const intOnlyAnswers: MasterExamAnswers = {};
    intQs.slice(10).forEach((q) => {
      intOnlyAnswers[q.id] = q.correctOptionIndices;
    });
    assert.deepEqual(getUnansweredQuestionNumbers(intQs, intOnlyAnswers, new Set(['basic'])), []);

    // Advanced with Basic + Intermediate carried over -> only Q21..Q26 required
    assert.deepEqual(
      getUnansweredQuestionNumbers(advQs, {}, new Set(['basic', 'intermediate'])),
      [21, 22, 23, 24, 25, 26]
    );
  });

  it('grades Intermediate and Advanced cumulatively with carried-over scores and marks carried items properly', () => {
    const intQs = getQuestionsForCertificateLevel('intermediate');
    const intSection = intQs.filter((q) => q.levelId === 'intermediate');

    // 5/10 correct on Intermediate + carried Basic 7 => 12/20 = 60% (PASS)
    const fiveCorrectInt: MasterExamAnswers = {};
    intSection.forEach((q, idx) => {
      fiveCorrectInt[q.id] =
        idx < 5 ? q.correctOptionIndices : [(q.correctOptionIndices[0] + 1) % q.options.length];
    });
    const intPass = gradeLevelAssessment('intermediate', fiveCorrectInt, MASTER_EXAM_QUESTIONS, {
      basic: 7,
    });
    assert.equal(intPass.totalQuestions, 20);
    assert.equal(intPass.totalCorrect, 12);
    assert.equal(intPass.scorePercent, 60);
    assert.equal(intPass.passed, true);
    assert.equal(intPass.levelBreakdown.basic.isCarriedOver, true);
    assert.equal(intPass.levelBreakdown.basic.correctCount, 7);
    assert.equal(intPass.levelBreakdown.basic.needsRevision, false);
    assert.equal(intPass.recommendedLevelIds.includes('basic'), false);
    assert.equal(
      intPass.questionResults.filter((r) => r.levelId === 'basic').every((r) => r.isCarriedOver === true),
      true
    );

    // 5/10 correct on Intermediate + carried Basic 6 => 11/20 = 55% (FAIL)
    const intFail = gradeLevelAssessment('intermediate', fiveCorrectInt, MASTER_EXAM_QUESTIONS, {
      basic: 6,
    });
    assert.equal(intFail.totalQuestions, 20);
    assert.equal(intFail.totalCorrect, 11);
    assert.equal(intFail.scorePercent, 55);
    assert.equal(intFail.passed, false);

    // Advanced: carried Basic 8 + Intermediate 7 + 1/6 Advanced => 16/26 = 62% (PASS)
    const advQs = getQuestionsForCertificateLevel('advanced');
    const advSection = advQs.filter((q) => q.levelId === 'advanced');
    const oneCorrectAdv: MasterExamAnswers = {};
    advSection.forEach((q, idx) => {
      oneCorrectAdv[q.id] =
        idx < 1 ? q.correctOptionIndices : [(q.correctOptionIndices[0] + 1) % q.options.length];
    });
    const advPass = gradeLevelAssessment('advanced', oneCorrectAdv, MASTER_EXAM_QUESTIONS, {
      basic: 8,
      intermediate: 7,
    });
    assert.equal(advPass.totalQuestions, 26);
    assert.equal(advPass.totalCorrect, 16);
    assert.equal(advPass.scorePercent, 62);
    assert.equal(advPass.passed, true);
    assert.equal(advPass.levelBreakdown.basic.isCarriedOver, true);
    assert.equal(advPass.levelBreakdown.intermediate.isCarriedOver, true);
    assert.equal(advPass.levelBreakdown.advanced.isCarriedOver, undefined);
    assert.equal(
      advPass.levelBreakdown.basic.correctCount +
        advPass.levelBreakdown.intermediate.correctCount +
        advPass.levelBreakdown.advanced.correctCount,
      advPass.totalCorrect
    );
  });

  it('guards missing intermediateScore on passed attempt using valid certificate fallback', () => {
    const passedIntMissingBreakdown = [
      {
        attemptId: 'b-pass',
        assessmentLevel: 'basic' as const,
        totalQuestions: 10,
        totalCorrect: 8,
        basicScore: 8,
        scorePercent: 80,
        passed: true,
      },
      {
        attemptId: 'i-pass-no-breakdown',
        assessmentLevel: 'intermediate' as const,
        totalQuestions: 20,
        totalCorrect: 14,
        scorePercent: 70,
        passed: true,
      },
    ];
    assert.deepEqual(
      resolveCarriedOverScoresForLevel('advanced', passedIntMissingBreakdown, {
        intermediate: { status: 'valid' },
      }),
      { basic: 8, intermediate: 6 }
    );
  });
});

describe('Certificate Verification Sync & Reconciliation Regression Guards', () => {
  it('identifies un-synced local certificates (like ASW-RTBFIA-MXYS76LE) and prunes stale drafts once cloud cert exists', async () => {
    const { reconcileLocalCertificatesWithRemote } = await import(
      '../src/lib/exam/localCertificateStore'
    );

    const localUnsyncedAdv = {
      certificateId: 'ASW-RTBFIA-MXYS76LE',
      userId: 'rtbfia123456',
      attemptId: 'ATT-RTBFIA-MXYS76LE',
      learnerName: 'Test Learner',
      phoneNumber: '+9779841234567',
      certificateLevel: 'advanced' as const,
      status: 'valid' as const,
    };

    // Case 1: Remote has no advanced certificate -> local certificate must be flagged as unsynced for backfill
    const resPending = reconcileLocalCertificatesWithRemote([], 'rtbfia123456', [localUnsyncedAdv]);
    assert.equal(resPending.unsyncedLocalCertificates.length, 1);
    assert.equal(resPending.unsyncedLocalCertificates[0].certificateId, 'ASW-RTBFIA-MXYS76LE');
    assert.equal(resPending.staleLocalIdsRemoved.length, 0);
    assert.equal(resPending.merged.length, 1);

    // Case 2: Remote already holds the same ID -> nothing unsynced, nothing stale
    const resSynced = reconcileLocalCertificatesWithRemote([localUnsyncedAdv], 'rtbfia123456', [
      localUnsyncedAdv,
    ]);
    assert.equal(resSynced.unsyncedLocalCertificates.length, 0);
    assert.equal(resSynced.staleLocalIdsRemoved.length, 0);
    assert.equal(resSynced.merged.length, 1);

    // Case 3: Remote holds a different canonical valid certificate for the same level -> stale local draft pruned
    const remoteCanonicalAdv = {
      ...localUnsyncedAdv,
      certificateId: 'ASW-RTBFIA-MXYS9999-AB12',
    };
    const resStale = reconcileLocalCertificatesWithRemote([remoteCanonicalAdv], 'rtbfia123456', [
      localUnsyncedAdv,
    ]);
    assert.equal(resStale.unsyncedLocalCertificates.length, 0);
    assert.deepEqual(resStale.staleLocalIdsRemoved, ['ASW-RTBFIA-MXYS76LE']);
    assert.equal(resStale.merged.length, 1);
    assert.equal(resStale.merged[0].certificateId, 'ASW-RTBFIA-MXYS9999-AB12');
  });

  it('matches local-only certificates to verified passing remote attempts for cloud backfill', async () => {
    const { findMatchingPassingAttemptForCertificate } = await import(
      '../src/lib/exam/workshopFirestore'
    );

    const attempts = [
      {
        attemptId: 'ATT-ADV-FAIL',
        assessmentLevel: 'advanced' as const,
        passed: false,
        learnerName: 'Test Learner',
      },
      {
        attemptId: 'ATT-BASIC-PASS',
        assessmentLevel: 'basic' as const,
        passed: true,
        learnerName: 'Test Learner',
      },
      {
        attemptId: 'ATT-ADV-PASS-CLOUD',
        assessmentLevel: 'advanced' as const,
        passed: true,
        learnerName: 'Test Learner',
      },
    ];

    const matched = findMatchingPassingAttemptForCertificate(attempts, {
      attemptId: 'ATT-RTBFIA-MXYS76LE',
      certificateLevel: 'advanced',
    });
    assert.equal(matched?.attemptId, 'ATT-ADV-PASS-CLOUD');

    const noMatch = findMatchingPassingAttemptForCertificate(
      attempts.filter((a) => !a.passed || a.assessmentLevel !== 'advanced'),
      {
        attemptId: 'ATT-RTBFIA-MXYS76LE',
        certificateLevel: 'advanced',
      }
    );
    assert.equal(noMatch, null);
  });

  it('never passes optimistic localCert as existingValidCertificate and keeps exact-case verification lookup', () => {
    const workshopSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/WorkshopMVP.tsx'),
      'utf8'
    );
    assert.equal(workshopSource.includes('existingCertForLevel || localCert'), false);
    assert.ok(workshopSource.includes('existingValidCertificate: existingCloudCertForLevel'));
    assert.ok(workshopSource.includes('syncLocalCertificateToFirestore'));
    assert.ok(workshopSource.includes('reconcileLocalCertificatesWithRemote'));

    const firestoreSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/lib/exam/workshopFirestore.ts'),
      'utf8'
    );
    assert.ok(firestoreSource.includes("doc(db, 'certificateVerifications', existingValidCertificate.certificateId)"));
    assert.ok(firestoreSource.includes('const certificateId = rawCertificateId.trim();'));
    assert.equal(firestoreSource.includes('rawCertificateId.trim().toUpperCase()'), false);
    assert.ok(buildCertificateVerificationUrl('ASW-RTBFIA-MXYS76LE').startsWith('https://www.sarbodaya.com.np/'));
  });
});

describe('Certificate Portal Question & Answer Review Guards', () => {
  it('provides complete options, correct indices, and explanations across Basic (10), Intermediate (20), and Advanced (26)', () => {
    const basicQs = getQuestionsForCertificateLevel('basic');
    const intQs = getQuestionsForCertificateLevel('intermediate');
    const advQs = getQuestionsForCertificateLevel('advanced');

    assert.equal(basicQs.length, 10);
    assert.equal(intQs.length, 20);
    assert.equal(advQs.length, 26);

    for (const q of advQs) {
      assert.ok(q.options.length >= 2);
      assert.ok(q.correctOptionIndices.length >= 1);
      for (const idx of q.correctOptionIndices) {
        assert.ok(idx >= 0 && idx < q.options.length);
      }
      assert.ok(q.explanation.trim().length > 10);
    }
  });

  it('renders full options with right/wrong markers and Nepali explanations in QuestionAnswerReviewList', () => {
    const reviewListSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/exam/QuestionAnswerReviewList.tsx'),
      'utf8'
    );
    assert.ok(reviewListSource.includes('q.options.map'));
    assert.ok(reviewListSource.includes('सही उत्तर'));
    assert.ok(reviewListSource.includes('गलत विकल्प'));
    assert.ok(reviewListSource.includes('तपाईँको छनोट · गलत'));
    assert.ok(reviewListSource.includes('CheckCircle2'));
    assert.ok(reviewListSource.includes('XCircle'));
    assert.ok(reviewListSource.includes('व्याख्या:'));
    assert.ok(reviewListSource.includes('incorrect_only'));
  });

  it('wires Q&A Review across post-exam results, Attempt History, and dedicated portal panel while hiding during active exam', () => {
    const workshopSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/WorkshopMVP.tsx'),
      'utf8'
    );
    assert.ok(workshopSource.includes('QuestionAnswerReviewList'));
    assert.ok(workshopSource.includes('id="certificate-qa-review-section"'));
    assert.ok(workshopSource.includes('expandedHistoryAttemptId'));
    assert.ok(workshopSource.includes('portalReviewOpen'));
    assert.ok(workshopSource.includes('handleOpenPortalQuestionReview'));
    assert.ok(workshopSource.includes('questionResults={latestResult.grade.questionResults}'));
    assert.ok(workshopSource.includes('{!examStarted && isVerifiedUser && myAttempts.length > 0 && ('));
    assert.ok(workshopSource.includes('setPortalReviewOpen(false);'));
    assert.ok(workshopSource.includes('setExpandedHistoryAttemptId(null);'));
  });
});
