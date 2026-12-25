import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildCertificateSharePayload,
  buildCourseCompleteSharePayload,
  buildLessonShareFilename,
  buildLessonSharePayload,
  buildLessonShareUrl,
  buildQuizPassSharePayload,
  LEVEL_ARTWORK_FALLBACK_PATHS,
} from '../src/lib/lessonShareCard';
import { CANONICAL_HOME_URL } from '../src/data/seoData';
import { TRANSLATIONS } from '../src/i18n/translations';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('Lesson share URL, PNG filename, and kicker format deterministically for any lesson', () => {
  assert.equal(
    buildLessonShareUrl('basic', 'm0_l0'),
    `${CANONICAL_HOME_URL}#course/basic/m0_l0`
  );
  // Invalid characters in lesson ID safely fall back without injecting fragments/scripts
  assert.equal(
    buildLessonShareUrl('advanced', 'bad/id?x=1'),
    `${CANONICAL_HOME_URL}#course/advanced/m0_l0`
  );

  assert.equal(buildLessonShareFilename('intermediate', 2, 1), 'Ai_Sikau_intermediate_M3_L2.png');

  const payload = buildLessonSharePayload({
    levelId: 'basic',
    levelLabel: 'Basic',
    moduleIndex: 0,
    lessonIndexInModule: 0,
    lessonId: 'm0_l0',
    lessonTitle: 'AI के हो र कसरी काम गर्छ?',
    moduleTitle: 'AI के हो र कसरी काम गर्छ?',
    summary: 'दैनिक जीवनमा प्रयोग भइरहेका AI प्रविधिहरूको सरल नेपाली बुझाइ।',
    isModuleCompleted: false,
  });

  assert.equal(payload.kicker, 'BASIC · MODULE 01 · LESSON 01');
  assert.equal(payload.statusLine, 'Learn AI. Understand AI. Apply AI.');
  assert.equal(payload.shareUrl, 'https://www.sarbodaya.com.np/#course/basic/m0_l0');
  assert.match(payload.socialLinks.whatsapp, /^https:\/\/wa\.me\/\?text=/);
  assert.match(payload.socialLinks.facebook, /^https:\/\/www\.facebook\.com\/sharer\/sharer\.php\?u=/);
  assert.match(payload.socialLinks.linkedin, /^https:\/\/www\.linkedin\.com\/sharing\/share-offsite\/\?url=/);
  assert.match(payload.socialLinks.x, /^https:\/\/twitter\.com\/intent\/tweet\?text=/);
});

test('Completed lesson share payload marks completion status without exposing private user data', () => {
  const payload = buildLessonSharePayload({
    levelId: 'advanced',
    levelLabel: 'Advanced',
    moduleIndex: 1,
    lessonIndexInModule: 2,
    lessonId: 'm1_l2',
    lessonTitle: 'Module 02: NotebookLM for Teachers',
    moduleTitle: 'NotebookLM for Teachers',
    summary: 'शिक्षकका लागि स्रोत-आधारित अध्ययन सामग्री निर्माण।',
    isModuleCompleted: true,
  });

  assert.equal(payload.isModuleCompleted, true);
  assert.equal(payload.statusLine, 'Completed · Learn · Watch · Practice · Test · Apply');
  assert.match(payload.shareText, /पूरा गरेँ/);
  assert.doesNotMatch(JSON.stringify(payload), /@gmail\.com|uid|applySummary|quizScore/i);
});

test('Quiz pass share payload builds bilingual celebratory caption and hides raw marks/scores', () => {
  const moduleQuiz = buildQuizPassSharePayload({
    levelId: 'intermediate',
    levelLabel: 'Intermediate',
    moduleIndex: 1,
    moduleTitle: 'Prompt Engineering',
    topicTitle: 'Structured Prompting',
    lessonId: 'm1_l0',
    contextKind: 'module_quiz',
  });

  assert.equal(moduleQuiz.kind, 'quiz_pass');
  assert.equal(moduleQuiz.badgeLabel, 'Passed · उत्तीर्ण');
  assert.equal(moduleQuiz.kicker, 'INTERMEDIATE · MODULE 02 · QUIZ PASSED');
  assert.equal(moduleQuiz.filename, 'Ai_Sikau_intermediate_M2_Quiz_Passed.png');
  assert.match(moduleQuiz.shareText, /क्विज सफलतापूर्वक पास गरेँ/);
  assert.match(moduleQuiz.shareText, /Learn AI\. Understand AI\. Apply AI\./);
  const cardVisibleFields = JSON.stringify({
    kicker: moduleQuiz.kicker,
    badgeLabel: moduleQuiz.badgeLabel,
    lessonTitle: moduleQuiz.lessonTitle,
    moduleTitle: moduleQuiz.moduleTitle,
    summaryExcerpt: moduleQuiz.summaryExcerpt,
    statusLine: moduleQuiz.statusLine,
    shareTitle: moduleQuiz.shareTitle,
    shareText: moduleQuiz.shareText,
    filename: moduleQuiz.filename,
  });
  assert.doesNotMatch(cardVisibleFields, /\b\d{1,3}%|\/\d+|@gmail\.com|98\d{8}/);

  const quickCheck = buildQuizPassSharePayload({
    levelId: 'basic',
    levelLabel: 'Basic',
    moduleIndex: 0,
    moduleTitle: 'AI Basics',
    topicTitle: 'AI Basics — परिचय',
    lessonId: 'm0_l0',
    contextKind: 'quick_check',
  });
  assert.match(quickCheck.kicker, /CHECKPOINT PASSED/);
});

test('Course completion share payload blends level artwork with up to 4 topic highlights', () => {
  const payload = buildCourseCompleteSharePayload({
    levelId: 'advanced',
    levelLabel: 'Advanced',
    courseTitleEnglish: 'Advanced – AI Integration & Educator Track',
    courseTitleNepali: 'उच्च तह: शिक्षक र व्यावसायिक एआई उपयोग',
    completedModulesCount: 4,
    totalModules: 4,
    topicTitles: [
      'Module 01: AI Pedagogy',
      'Module 02: NotebookLM',
      'Module 03: Classroom Workflows',
      'Module 04: Ethics & Assessment',
      'Module 05: Extra Ignored Topic',
    ],
    learnerName: 'Sita Sharma',
  });

  assert.equal(payload.kind, 'course_complete');
  assert.equal(payload.kicker, 'ADVANCED COURSE COMPLETED · 4/4 MODULES');
  assert.equal(payload.artworkPath, LEVEL_ARTWORK_FALLBACK_PATHS.advanced);
  assert.equal(payload.topicHighlights.length, 4);
  assert.equal(payload.topicHighlights[3], 'Module 04: Ethics & Assessment');
  assert.match(payload.shareText, /पूरा कोर्स सफलतापूर्वक सम्पन्न गरेँ/);
  assert.match(payload.shareText, /Learn AI\. Understand AI\. Apply AI\./);
  const visibleFields = JSON.stringify({
    kicker: payload.kicker,
    badgeLabel: payload.badgeLabel,
    lessonTitle: payload.lessonTitle,
    summaryExcerpt: payload.summaryExcerpt,
    topicHighlights: payload.topicHighlights,
    statusLine: payload.statusLine,
    shareText: payload.shareText,
  });
  assert.doesNotMatch(visibleFields, /\b\d{1,3}%|@gmail\.com|uid/i);
});

test('Certificate share payload selects verified link when synced and never leaks marks or PII', () => {
  const verifiedPayload = buildCertificateSharePayload({
    levelId: 'advanced',
    levelLabel: 'Advanced',
    certificateTitle: 'Master Educator in AI Integration',
    learnerName: 'Ram Bahadur',
    certificateId: 'ASW-RTBFIA-MXYS76LE',
    isCloudVerified: true,
  });

  assert.equal(verifiedPayload.kind, 'certificate');
  assert.equal(
    verifiedPayload.shareUrl,
    `${CANONICAL_HOME_URL}#verify/ASW-RTBFIA-MXYS76LE`
  );
  assert.match(verifiedPayload.statusLine, /Public Verify ID: ASW-RTBFIA-MXYS76LE/);
  assert.match(verifiedPayload.shareText, /ASW-RTBFIA-MXYS76LE/);
  assert.match(verifiedPayload.shareText, /अन्तिम मूल्याङ्कन उत्तीर्ण गरी/);
  const certVisibleFields = JSON.stringify({
    kicker: verifiedPayload.kicker,
    badgeLabel: verifiedPayload.badgeLabel,
    lessonTitle: verifiedPayload.lessonTitle,
    summaryExcerpt: verifiedPayload.summaryExcerpt,
    statusLine: verifiedPayload.statusLine,
    shareText: verifiedPayload.shareText,
  });
  assert.doesNotMatch(certVisibleFields, /\b\d{1,3}%|@gmail\.com|98\d{8}/);

  const localOnlyPayload = buildCertificateSharePayload({
    levelId: 'basic',
    levelLabel: 'Basic',
    certificateTitle: 'AI Literacy Foundation Certificate',
    certificateId: 'ASW-LOCAL1-0001',
    isCloudVerified: false,
  });
  assert.equal(localOnlyPayload.shareUrl, `${CANONICAL_HOME_URL}#verify`);
});

test('Milestone share triggers and editable post modal are wired across UI surfaces', () => {
  const modalSource = fs.readFileSync(
    path.join(ROOT_DIR, 'src/components/course/LessonShareModal.tsx'),
    'utf8'
  );
  assert.match(modalSource, /id="share-motivational-caption"/);
  assert.match(modalSource, /BUNDLED_LEVEL_ARTWORK/);
  assert.match(modalSource, /Download PNG/);

  const quizSource = fs.readFileSync(
    path.join(ROOT_DIR, 'src/components/quiz/QuizPrototypeWorkspace.tsx'),
    'utf8'
  );
  assert.match(quizSource, /buildQuizPassSharePayload/);
  assert.match(quizSource, /सफलता सेयर गर्नुहोस्/);

  const quickCheckSource = fs.readFileSync(
    path.join(ROOT_DIR, 'src/components/course/LearnBiteQuickCheck.tsx'),
    'utf8'
  );
  assert.match(quickCheckSource, /onSharePass/);

  const playerSource = fs.readFileSync(
    path.join(ROOT_DIR, 'src/components/CoursePlayer.tsx'),
    'utf8'
  );
  assert.match(playerSource, /buildCourseCompleteSharePayload/);
  assert.match(playerSource, /कोर्स सफलता सेयर गर्नुहोस्/);
  assert.match(playerSource, /t\('player\.shareQuizSuccess'\)/);
  assert.equal(TRANSLATIONS.ne['player.shareQuizSuccess'], 'क्विज सफलता सेयर गर्नुहोस्');

  const dashboardSource = fs.readFileSync(
    path.join(ROOT_DIR, 'src/components/LearnerDashboard.tsx'),
    'utf8'
  );
  assert.match(dashboardSource, /buildCourseCompleteSharePayload/);
  assert.match(dashboardSource, /कोर्स सेयर \(Share\)/);

  const workshopSource = fs.readFileSync(
    path.join(ROOT_DIR, 'src/components/WorkshopMVP.tsx'),
    'utf8'
  );
  assert.match(workshopSource, /buildCertificateSharePayload/);
  assert.match(workshopSource, /handleOpenCertificateShare/);
  assert.match(workshopSource, /सफलता सेयर गर्नुहोस्/);
});

test('NetworkStatusBar renders compact bottom update popup with short localized copy', () => {
  const source = fs.readFileSync(
    path.join(ROOT_DIR, 'src/components/pwa/NetworkStatusBar.tsx'),
    'utf8'
  );
  assert.match(source, /t\('pwa\.updateAvailable'\)/);
  assert.match(source, /t\('pwa\.reload'\)/);
  assert.match(source, /t\('pwa\.later'\)/);
  assert.equal(TRANSLATIONS.en['pwa.reload'], 'Update');
  assert.equal(TRANSLATIONS.en['pwa.later'], 'Later');
  assert.equal(TRANSLATIONS.ne['pwa.updateAvailable'], 'नयाँ संस्करण उपलब्ध छ।');
  assert.doesNotMatch(source, /नयाँ संस्करण तयार छ/);
  assert.doesNotMatch(source, /अद्यावधिक लागू गर्नुहोस्/);
});
