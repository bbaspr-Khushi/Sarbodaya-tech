import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_LOCALE,
  I18N_STORAGE_KEY,
  interpolate,
  normalizeAsciiDigits,
  readStoredLocale,
  writeStoredLocale,
} from '../src/i18n/types';
import {
  getMissingTranslationKeys,
  LEVEL_BADGE_LABELS,
  LEVEL_CODES,
  LEVEL_EN_COPY,
  TRANSLATIONS,
} from '../src/i18n/translations';
import { COURSE_LEVELS, LEARNING_METHOD_STEPS } from '../src/data/platformContent';

describe('i18n Nepali-first configuration & parity', () => {
  it('defaults to Nepali locale when storage is absent or invalid', () => {
    assert.equal(DEFAULT_LOCALE, 'ne');
    assert.equal(I18N_STORAGE_KEY, 'ai_sikau_lang');

    const prevWindow = (globalThis as { window?: unknown }).window;
    try {
      delete (globalThis as { window?: unknown }).window;
      assert.equal(readStoredLocale(), 'ne');

      const store = new Map<string, string>();
      (globalThis as { window?: unknown }).window = {
        localStorage: {
          getItem: (k: string) => store.get(k) ?? null,
          setItem: (k: string, v: string) => {
            store.set(k, v);
          },
        },
      };

      assert.equal(readStoredLocale(), 'ne');
      store.set(I18N_STORAGE_KEY, 'fr');
      assert.equal(readStoredLocale(), 'ne');

      writeStoredLocale('en');
      assert.equal(readStoredLocale(), 'en');
      writeStoredLocale('ne');
      assert.equal(readStoredLocale(), 'ne');
    } finally {
      if (prevWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        (globalThis as { window?: unknown }).window = prevWindow;
      }
    }
  });

  it('has 100% key parity between Nepali and English dictionaries', () => {
    const missing = getMissingTranslationKeys();
    assert.deepEqual(missing, []);
    assert.ok(Object.keys(TRANSLATIONS.ne).length > 100);
  });

  it('normalizes Devanagari digits (0-9) cleanly and interpolates placeholders', () => {
    assert.equal(normalizeAsciiDigits('तह ०१–०३ · मोड्युल ४/५/६ (२६ प्रश्न)'), 'तह 01–03 · मोड्युल 4/5/6 (26 प्रश्न)');
    assert.equal(normalizeAsciiDigits('९८७६५४३२१०'), '9876543210');
    assert.equal(interpolate('Hello {name}, {done}/5', { name: 'Sita', done: 3 }), 'Hello Sita, 3/5');
    assert.equal(interpolate('No vars {keep}', {}), 'No vars {keep}');
  });

  it('keeps English 0-9 digits in level metadata and method steps', () => {
    const devanagariDigit = /[०-९]/;
    for (const level of COURSE_LEVELS) {
      assert.ok(!devanagariDigit.test(level.code), `Found Devanagari digit in code: ${level.code}`);
      assert.ok(
        !devanagariDigit.test(level.formatLabel),
        `Found Devanagari digit in formatLabel: ${level.formatLabel}`
      );
      assert.ok(LEVEL_BADGE_LABELS.ne[level.id]);
      assert.ok(LEVEL_BADGE_LABELS.en[level.id]);
      assert.ok(!devanagariDigit.test(LEVEL_CODES.ne[level.id]));
      assert.ok(!devanagariDigit.test(LEVEL_CODES.en[level.id]));
      assert.ok(LEVEL_EN_COPY[level.id].shortDescription.length > 10);
    }
    for (const step of LEARNING_METHOD_STEPS) {
      assert.ok(!devanagariDigit.test(step.order), `Found Devanagari digit in order: ${step.order}`);
    }
  });
});
