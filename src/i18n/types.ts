export type Locale = 'ne' | 'en';

export const DEFAULT_LOCALE: Locale = 'ne';
export const I18N_STORAGE_KEY = 'ai_sikau_lang';

export function isValidLocale(value: unknown): value is Locale {
  return value === 'ne' || value === 'en';
}

export function readStoredLocale(storage?: Pick<Storage, 'getItem'> | null): Locale {
  try {
    const target =
      storage !== undefined
        ? storage
        : typeof window !== 'undefined'
          ? window.localStorage
          : null;
    if (!target) return DEFAULT_LOCALE;
    const raw = target.getItem(I18N_STORAGE_KEY);
    return isValidLocale(raw) ? raw : DEFAULT_LOCALE;
  } catch {
    return DEFAULT_LOCALE;
  }
}

export function writeStoredLocale(
  locale: Locale,
  storage?: Pick<Storage, 'setItem'> | null
): void {
  try {
    const target =
      storage !== undefined
        ? storage
        : typeof window !== 'undefined'
          ? window.localStorage
          : null;
    target?.setItem(I18N_STORAGE_KEY, locale);
  } catch {
    // Ignore storage errors (private browsing, quota, or non-browser tests).
  }
}

const DEVANAGARI_DIGITS = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'];

/**
 * Converts Devanagari numerals (०-९) into English ASCII digits (0-9)
 * so counts, codes, scores, and dates remain consistent across NE and EN modes.
 */
export function normalizeAsciiDigits(input: string): string {
  return input.replace(/[०-९]/g, (ch) => {
    const idx = DEVANAGARI_DIGITS.indexOf(ch);
    return idx >= 0 ? String(idx) : ch;
  });
}

export function interpolate(
  template: string,
  vars?: Record<string, string | number>
): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, key: string) => {
    return key in vars ? String(vars[key]) : match;
  });
}
