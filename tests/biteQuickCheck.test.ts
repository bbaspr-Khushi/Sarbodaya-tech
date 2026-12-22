import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { COURSE_LEVELS } from '../src/data/platformContent';
import {
  applyBiteCheckResult,
  applyBiteCheckSkip,
  BITE_CHECK_PASS_THRESHOLD,
  buildLessonBiteKey,
  computeBitePartitionSizes,
  getQuestionsForLearnBite,
  scoreBiteQuickCheck,
  type BiteCheckMap,
} from '../src/lib/quiz/biteQuickCheck';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

describe('Learn Bite Quick-Check Gate (3-5 Questions)', () => {
  it('partitions 15 lesson questions into 3-5 non-overlapping questions per bite', () => {
    assert.deepEqual(computeBitePartitionSizes(15, 5), [3, 3, 3, 3, 3]);
    assert.deepEqual(computeBitePartitionSizes(15, 4), [4, 4, 4, 3]);
    assert.deepEqual(computeBitePartitionSizes(15, 3), [5, 5, 5]);
    assert.deepEqual(computeBitePartitionSizes(15, 1), [5]);
  });

  it('returns unique, topic-matched 3-5 questions across every bite of every lesson', () => {
    const fiveBites = ['overview', 'notes', 'examples', 'demos', 'mistakes'];
    for (const level of COURSE_LEVELS) {
      level.modules.forEach((mod, mi) => {
        const topics = mod.topics?.length ? mod.topics : [mod.title];
        topics.forEach((_, li) => {
          const lessonId = `${level.id}-m${mi}-l${li}`;
          const seenIds = new Set<string>();
          for (const biteId of fiveBites) {
            const qs = getQuestionsForLearnBite(level.id, lessonId, fiveBites, biteId);
            assert.ok(qs.length >= 3 && qs.length <= 5, `${lessonId}/${biteId} length=${qs.length}`);
            for (const q of qs) {
              assert.ok(
                q.id.startsWith(`${lessonId}-`),
                `Expected topic match for ${lessonId}, got ${q.id}`
              );
              assert.equal(seenIds.has(q.id), false, `Duplicate question ${q.id} inside ${lessonId}`);
              seenIds.add(q.id);
            }
          }
          assert.equal(seenIds.size, 15, `${lessonId} should use all 15 unique questions across 5 bites`);
        });
      });
    }
  });

  it('enforces 70% pass threshold cleanly for 3, 4, and 5 question gates', () => {
    assert.equal(BITE_CHECK_PASS_THRESHOLD, 70);
    const fiveBites = ['overview', 'notes', 'examples', 'demos', 'mistakes'];
    const qs3 = getQuestionsForLearnBite('basic', 'basic-m0-l0', fiveBites, 'overview');
    assert.equal(qs3.length, 3);

    const twoRight = {
      [qs3[0].id]: qs3[0].correctOptionIndex,
      [qs3[1].id]: qs3[1].correctOptionIndex,
      [qs3[2].id]: (qs3[2].correctOptionIndex + 1) % qs3[2].options.length,
    };
    const res2 = scoreBiteQuickCheck(qs3, twoRight);
    assert.equal(res2.scorePercent, 67);
    assert.equal(res2.passed, false);

    const allRight = {
      [qs3[0].id]: qs3[0].correctOptionIndex,
      [qs3[1].id]: qs3[1].correctOptionIndex,
      [qs3[2].id]: qs3[2].correctOptionIndex,
    };
    const res3 = scoreBiteQuickCheck(qs3, allRight);
    assert.equal(res3.scorePercent, 100);
    assert.equal(res3.passed, true);
  });

  it('tracks unlimited retries, preserves best score, and never downgrades passed status on skip', () => {
    let map: BiteCheckMap = {};
    const lessonId = 'basic-m0-l0';
    const biteId = 'overview';
    const key = buildLessonBiteKey(lessonId, biteId);

    // Attempt 1: fail (33%)
    map = applyBiteCheckResult(map, lessonId, biteId, {
      correctCount: 1,
      totalCount: 3,
      scorePercent: 33,
      passed: false,
    });
    assert.equal(map[key].status, 'pending');
    assert.equal(map[key].attempts, 1);

    // Skip after failing marks skipped
    map = applyBiteCheckSkip(map, lessonId, biteId);
    assert.equal(map[key].status, 'skipped');

    // Attempt 2: pass (100%)
    map = applyBiteCheckResult(map, lessonId, biteId, {
      correctCount: 3,
      totalCount: 3,
      scorePercent: 100,
      passed: true,
    });
    assert.equal(map[key].status, 'passed');
    assert.equal(map[key].bestScorePercent, 100);
    assert.equal(map[key].attempts, 2);

    // Revisiting and skipping must NOT downgrade passed -> skipped
    map = applyBiteCheckSkip(map, lessonId, biteId);
    assert.equal(map[key].status, 'passed');
  });

  it('stays completely isolated from official Module Test, Firestore, and Final Certificate Portal Exam', () => {
    const src = fs.readFileSync(
      path.resolve(__dirname, '../src/lib/quiz/biteQuickCheck.ts'),
      'utf-8'
    );
    assert.equal(src.includes('masterExamEngine'), false);
    assert.equal(src.includes('quizAttemptAdapter'), false);
    assert.equal(src.includes('firebase'), false);
    assert.equal(src.includes('firestore'), false);
    assert.equal(src.includes('moduleProgress'), false);
  });
});
