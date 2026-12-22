import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildLessonShareFilename,
  buildLessonSharePayload,
  buildLessonShareUrl,
} from '../src/lib/lessonShareCard';
import { CANONICAL_HOME_URL } from '../src/data/seoData';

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

test('NetworkStatusBar renders compact bottom update popup with short English copy', () => {
  const source = fs.readFileSync(
    path.join(ROOT_DIR, 'src/components/pwa/NetworkStatusBar.tsx'),
    'utf8'
  );
  assert.match(source, /Update available/);
  assert.match(source, /'Update'/);
  assert.match(source, />\s*Later\s*</);
  assert.doesNotMatch(source, /नयाँ संस्करण तयार छ/);
  assert.doesNotMatch(source, /अद्यावधिक लागू गर्नुहोस्/);
});
