import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_CMS_SITE_SETTINGS,
  isValidCmsHttpsUrl,
  makeCmsModuleDocId,
  mergeCourseLevelsWithCms,
  mergeEnrichedLessonsWithCms,
  mergeSiteSettingsWithCms,
  sanitizeBoundedStringList,
  sanitizeModuleResources,
  sanitizeOptionalHttpsUrl,
} from '../src/lib/cms/cmsTypes';
import { isBootstrappedAdminEmail } from '../src/lib/exam/workshopFirestore';

describe('Admin CMS URL & Resource Sanitization', () => {
  it('accepts valid HTTPS URLs and rejects insecure or malformed URLs', () => {
    assert.equal(isValidCmsHttpsUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), true);
    assert.equal(isValidCmsHttpsUrl('https://cdn.sarbodaya.com.np/assets/hero.png'), true);
    assert.equal(isValidCmsHttpsUrl('http://example.com/video.mp4'), false);
    assert.equal(isValidCmsHttpsUrl('javascript:alert(1)'), false);
    assert.equal(isValidCmsHttpsUrl('data:text/html,<script>alert(1)</script>'), false);

    assert.equal(sanitizeOptionalHttpsUrl('  https://vimeo.com/123456  '), 'https://vimeo.com/123456');
    assert.equal(sanitizeOptionalHttpsUrl('http://insecure.example.com'), '');
    assert.equal(sanitizeOptionalHttpsUrl('   '), '');
  });

  it('sanitizes module resources to at most 6 valid HTTPS entries', () => {
    const cleaned = sanitizeModuleResources([
      { title: 'Valid PDF', url: 'https://sarbodaya.com.np/guide.pdf', type: 'pdf' },
      { title: 'Bad URL', url: 'http://sarbodaya.com.np/bad.pdf', type: 'pdf' },
      { title: '   ', url: 'https://sarbodaya.com.np/empty-title.pdf', type: 'guide' },
      { title: 'Valid Video', url: 'https://youtu.be/abc12345', type: 'video' },
      { title: 'Extra 3', url: 'https://example.com/3', type: 'reference' },
      { title: 'Extra 4', url: 'https://example.com/4', type: 'reference' },
      { title: 'Extra 5', url: 'https://example.com/5', type: 'reference' },
      { title: 'Extra 6', url: 'https://example.com/6', type: 'reference' },
      { title: 'Extra 7 Dropped', url: 'https://example.com/7', type: 'reference' },
    ]);

    assert.equal(cleaned.length, 6);
    assert.equal(cleaned[0].title, 'Valid PDF');
    assert.equal(cleaned[1].title, 'Valid Video');
    assert.equal(cleaned.some((r) => r.title === 'Extra 7 Dropped'), false);
  });

  it('trims and bounds string lists', () => {
    const items = sanitizeBoundedStringList(['  One  ', '', 'Two', 'Three'], 2, 10);
    assert.deepEqual(items, ['One', 'Two']);
  });
});

describe('Admin CMS Site Settings Merge', () => {
  it('returns default site settings when no override document exists', () => {
    const merged = mergeSiteSettingsWithCms(null);
    assert.deepEqual(merged, DEFAULT_CMS_SITE_SETTINGS);
  });

  it('applies CMS site overrides and strips unsafe heroImageUrl values', () => {
    const merged = mergeSiteSettingsWithCms({
      ...DEFAULT_CMS_SITE_SETTINGS,
      announcementEnabled: true,
      announcementBanner: 'नयाँ कार्यशाला दर्ता खुल्यो!',
      heroHeadline: 'Learn & Build with AI',
      aiPlannerEnabled: false,
      certificatePortalEnabled: true,
      heroImageUrl: 'http://unsafe.example.com/hero.jpg',
    });

    assert.equal(merged.announcementEnabled, true);
    assert.equal(merged.announcementBanner, 'नयाँ कार्यशाला दर्ता खुल्यो!');
    assert.equal(merged.heroHeadline, 'Learn & Build with AI');
    assert.equal(merged.aiPlannerEnabled, false);
    assert.equal(merged.heroImageUrl, '');

    const withSafeImage = mergeSiteSettingsWithCms({
      ...DEFAULT_CMS_SITE_SETTINGS,
      heroImageUrl: 'https://cdn.sarbodaya.com.np/hero-banner.webp',
    });
    assert.equal(withSafeImage.heroImageUrl, 'https://cdn.sarbodaya.com.np/hero-banner.webp');
  });
});

describe('Admin CMS Course Levels, Modules & Custom Modules Merge', () => {
  it('applies published level and module overrides while hiding unpublished drafts for learners', () => {
    const modDocId = makeCmsModuleDocId('basic', 0);
    const publishedSnapshot = {
      levelOverrides: {
        basic: {
          levelId: 'basic' as const,
          code: 'LEVEL 01',
          nepaliTitle: 'आधारभूत AI (Updated)',
          englishTitle: 'Basic AI Literacy',
          shortDescription: 'Updated short summary',
          detailedSummary: 'Updated detailed summary',
          formatLabel: 'Self-paced + Video',
          practicalOutcome: 'Updated outcome',
          imageUrl: 'https://cdn.sarbodaya.com.np/basic-cover.png',
          isPublished: false,
        },
      },
      moduleOverrides: {
        [modDocId]: {
          moduleDocId: modDocId,
          levelId: 'basic' as const,
          moduleIndex: 0,
          title: 'नयाँ मोड्युल शीर्षक',
          detail: 'नयाँ विवरण',
          videoUrl: 'https://www.youtube.com/watch?v=abcd1234',
          topics: ['विषय १', 'विषय २'],
          objectives: ['उद्देश्य १'],
          examples: ['उदाहरण १'],
          resources: [
            { title: 'Guide', url: 'https://sarbodaya.com.np/guide', type: 'guide' as const },
          ],
          isPublished: true,
        },
      },
    };

    const learnerView = mergeCourseLevelsWithCms(publishedSnapshot, false);
    const basicLearner = learnerView.find((l) => l.id === 'basic');
    assert.ok(basicLearner);
    // Level override is unpublished -> learner sees default title
    assert.notEqual(basicLearner.nepaliTitle, 'आधारभूत AI (Updated)');
    // Module override is published -> learner sees updated title & video
    assert.equal(basicLearner.modules[0].title, 'नयाँ मोड्युल शीर्षक');
    assert.equal(basicLearner.modules[0].videoUrl, 'https://www.youtube.com/watch?v=abcd1234');
    assert.deepEqual(basicLearner.modules[0].topics, ['विषय १', 'विषय २']);

    // Admin preview includes unpublished overrides
    const adminPreview = mergeCourseLevelsWithCms(publishedSnapshot, true);
    const basicAdmin = adminPreview.find((l) => l.id === 'basic');
    assert.ok(basicAdmin);
    assert.equal(basicAdmin.nepaliTitle, 'आधारभूत AI (Updated)');
    assert.equal(basicAdmin.imagePath, 'https://cdn.sarbodaya.com.np/basic-cover.png');
  });

  it('appends custom extra modules beyond the bundled module count in ascending order', () => {
    const customDocA = makeCmsModuleDocId('basic', 5);
    const customDocB = makeCmsModuleDocId('basic', 4);

    const merged = mergeCourseLevelsWithCms(
      {
        levelOverrides: {},
        moduleOverrides: {
          [customDocA]: {
            moduleDocId: customDocA,
            levelId: 'basic',
            moduleIndex: 5,
            title: 'Custom Module 6',
            detail: 'Sixth module detail',
            videoUrl: 'javascript:alert(1)',
            topics: ['Topic A'],
            objectives: [],
            examples: [],
            resources: [],
            isPublished: true,
          },
          [customDocB]: {
            moduleDocId: customDocB,
            levelId: 'basic',
            moduleIndex: 4,
            title: 'Custom Module 5',
            detail: 'Fifth module detail',
            videoUrl: 'https://vimeo.com/987654321',
            topics: ['Topic B'],
            objectives: ['Obj B'],
            examples: [],
            resources: [],
            isPublished: true,
          },
        },
      },
      false
    );

    const basic = merged.find((l) => l.id === 'basic');
    assert.ok(basic);
    assert.equal(basic.modules.length, 6);
    assert.equal(basic.modules[4].title, 'Custom Module 5');
    assert.equal(basic.modules[4].videoUrl, 'https://vimeo.com/987654321');
    assert.equal(basic.modules[5].title, 'Custom Module 6');
    assert.equal(basic.modules[5].videoUrl, undefined);
  });
});

describe('Admin CMS Enriched Lessons Merge', () => {
  it('merges videoUrl, notes, and safe illustration into existing and custom lessons', () => {
    const levels = mergeCourseLevelsWithCms({ levelOverrides: {}, moduleOverrides: {} }, true);

    const merged = mergeEnrichedLessonsWithCms(
      {
        'basic-m0-l0': {
          lessonId: 'basic-m0-l0',
          levelId: 'basic',
          moduleIndex: 0,
          title: 'Updated Lesson 1 Title',
          videoUrl: 'https://youtu.be/xyz98765',
          illustrationUrl: 'http://insecure.example.com/img.png',
          objectives: ['नयाँ उद्देश्य १'],
          detailedNotesMarkdown: '### अद्यावधिक नोट\nसरल व्याख्या।',
          applyTitle: 'नयाँ अभ्यास',
          isPublished: true,
        },
        'basic-m4-l0': {
          lessonId: 'basic-m4-l0',
          levelId: 'basic',
          moduleIndex: 4,
          title: 'Brand New Custom Lesson',
          videoUrl: 'https://cdn.sarbodaya.com.np/lesson5.mp4',
          introNepaliText: 'यो नयाँ कस्टम पाठ हो।',
          objectives: ['कस्टम उद्देश्य'],
          detailedNotesMarkdown: 'विस्तृत सामग्री यहाँ छ।',
          isPublished: true,
        },
      },
      levels,
      false
    );

    assert.equal(merged['basic-m0-l0'].title, 'Updated Lesson 1 Title');
    assert.equal(merged['basic-m0-l0'].videoUrl, 'https://youtu.be/xyz98765');
    assert.equal(merged['basic-m0-l0'].detailedNotesMarkdown, '### अद्यावधिक नोट\nसरल व्याख्या।');
    assert.equal(merged['basic-m0-l0'].applyTask.title, 'नयाँ अभ्यास');
    // Unsafe illustrationUrl was ignored so bundled illustration remains intact
    assert.notEqual(merged['basic-m0-l0'].illustrationUrl, 'http://insecure.example.com/img.png');

    assert.ok(merged['basic-m4-l0']);
    assert.equal(merged['basic-m4-l0'].title, 'Brand New Custom Lesson');
    assert.equal(merged['basic-m4-l0'].videoUrl, 'https://cdn.sarbodaya.com.np/lesson5.mp4');
    assert.equal(merged['basic-m4-l0'].introduction.nepaliText, 'यो नयाँ कस्टम पाठ हो।');
  });
});

describe('Admin Bootstrap Email Authorization', () => {
  it('authorizes verified bbaspr@gmail.com case-insensitively and blocks unverified or other emails', () => {
    assert.equal(isBootstrappedAdminEmail('bbaspr@gmail.com', true), true);
    assert.equal(isBootstrappedAdminEmail('  BBASPR@GMAIL.COM  ', true), true);
    assert.equal(isBootstrappedAdminEmail('bbaspr@gmail.com', false), false);
    assert.equal(isBootstrappedAdminEmail('bbaspr@gmail.com', undefined), false);
    assert.equal(isBootstrappedAdminEmail('learner@gmail.com', true), false);
    assert.equal(isBootstrappedAdminEmail(null, true), false);
  });
});
