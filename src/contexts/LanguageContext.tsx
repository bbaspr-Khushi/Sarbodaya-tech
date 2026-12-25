import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  DEFAULT_LOCALE,
  interpolate,
  Locale,
  normalizeAsciiDigits,
  readStoredLocale,
  writeStoredLocale,
} from '../i18n/types';
import { TranslationKey, TRANSLATIONS } from '../i18n/translations';

interface LanguageContextValue {
  locale: Locale;
  isNepali: boolean;
  isEnglish: boolean;
  setLocale: (next: Locale) => void;
  toggleLocale: () => void;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
  pick: (ne: string, en: string) => string;
  digits: (value: string | number) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

function syncDocumentLocale(locale: Locale) {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = locale;
  document.documentElement.dataset.lang = locale;
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(() => readStoredLocale());

  useEffect(() => {
    syncDocumentLocale(locale);
  }, [locale]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    writeStoredLocale(next);
    syncDocumentLocale(next);
  }, []);

  const toggleLocale = useCallback(() => {
    setLocaleState((prev) => {
      const next: Locale = prev === 'ne' ? 'en' : 'ne';
      writeStoredLocale(next);
      syncDocumentLocale(next);
      return next;
    });
  }, []);

  const t = useCallback(
    (key: TranslationKey, vars?: Record<string, string | number>) => {
      const dict = TRANSLATIONS[locale] ?? TRANSLATIONS[DEFAULT_LOCALE];
      const template = dict[key] ?? TRANSLATIONS.ne[key] ?? key;
      return normalizeAsciiDigits(interpolate(template, vars));
    },
    [locale]
  );

  const pick = useCallback(
    (ne: string, en: string) => (locale === 'en' ? en : normalizeAsciiDigits(ne)),
    [locale]
  );

  const digits = useCallback((value: string | number) => normalizeAsciiDigits(String(value)), []);

  const value = useMemo<LanguageContextValue>(
    () => ({
      locale,
      isNepali: locale === 'ne',
      isEnglish: locale === 'en',
      setLocale,
      toggleLocale,
      t,
      pick,
      digits,
    }),
    [locale, setLocale, toggleLocale, t, pick, digits]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

const FALLBACK_CONTEXT: LanguageContextValue = {
  locale: DEFAULT_LOCALE,
  isNepali: true,
  isEnglish: false,
  setLocale: () => {},
  toggleLocale: () => {},
  t: (key, vars) => normalizeAsciiDigits(interpolate(TRANSLATIONS.ne[key] ?? key, vars)),
  pick: (ne) => normalizeAsciiDigits(ne),
  digits: (value) => normalizeAsciiDigits(String(value)),
};

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext) ?? FALLBACK_CONTEXT;
}
