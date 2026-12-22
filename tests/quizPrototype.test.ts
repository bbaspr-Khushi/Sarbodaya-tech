import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  INITIAL_REVIEWER_DRAFTS,
  PROTOTYPE_ATTEMPT_HISTORY,
  PROTOTYPE_QUIZ_QUESTIONS,
  QUIZ_LEVEL_META,
  QUIZ_PROTOTYPE_MAX_RETRIES,
} from '../src/data/quizPrototypeData';
import { CLOUD_PRACTICE_SYNC_ENABLED } from '../src/lib/syncManager';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('Step 07C-01 Quiz prototype fixtures cover all 3 levels with MCQ and True/False items', () => {
  assert.equal(QUIZ_PROTOTYPE_MAX_RETRIES, 3);

  for (const levelId of ['basic', 'intermediate', 'advanced'] as const) {
    assert.ok(QUIZ_LEVEL_META[levelId].quizTitle.length > 0);
    const items = PROTOTYPE_QUIZ_QUESTIONS[levelId];
    assert.ok(items.length >= 5, `Expected at least 5 sample questions for ${levelId}`);
    assert.ok(items.some((q) => q.type === 'mcq'));
    assert.ok(items.some((q) => q.type === 'true_false'));
    for (const q of items) {
      assert.ok(q.correctOptionIndex >= 0 && q.correctOptionIndex < q.options.length);
      assert.ok(q.explanation.length > 10);
    }
  }

  // Advanced level prototype remains focused on teachers and education professionals
  assert.match(QUIZ_LEVEL_META.advanced.subtitle, /Teachers & Educators/);
  assert.match(QUIZ_LEVEL_META.advanced.instructions[0], /शिक्षक/);
});

test('Step 07C-01 Reviewer drafts include draft, approved, and rejected sample states and history fixtures', () => {
  assert.ok(INITIAL_REVIEWER_DRAFTS.some((d) => d.status === 'draft'));
  assert.ok(INITIAL_REVIEWER_DRAFTS.some((d) => d.status === 'approved'));
  assert.ok(INITIAL_REVIEWER_DRAFTS.some((d) => d.status === 'rejected'));
  assert.ok(PROTOTYPE_ATTEMPT_HISTORY.some((h) => h.syncPreview === 'pending_sync'));
});

test('Step 07C-01 documentation exists and Firestore/Step 07A boundaries remain untouched', () => {
  const docPath = path.join(ROOT_DIR, 'STEP_07C_01_UX_DATA_FLOW.md');
  assert.equal(fs.existsSync(docPath), true);
  const docText = fs.readFileSync(docPath, 'utf8');
  assert.match(docText, /Screen Inventory/);
  assert.match(docText, /Data Flow Design/);
  assert.match(docText, /Approved Question Bank/);

  assert.equal(CLOUD_PRACTICE_SYNC_ENABLED, false);
  const prodRules = fs.readFileSync(path.join(ROOT_DIR, 'firestore.rules'), 'utf8');
  assert.match(prodRules, /match \/users\/\{userId\}/);
  assert.match(prodRules, /match \/enrollments\/\{levelId\}/);
  assert.match(prodRules, /match \/contactInquiries\/\{inquiryId\}/);
});
