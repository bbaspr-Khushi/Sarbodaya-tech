import { useLanguage } from '../contexts/LanguageContext';

interface LanguageToggleProps {
  surface?: 'light' | 'dark';
  compact?: boolean;
  className?: string;
}

/**
 * Compact segmented NE / EN language switcher.
 * Defaults to Nepali ('ne') and updates <html lang> + localStorage immediately.
 */
export function LanguageToggle({
  surface = 'light',
  compact = false,
  className = '',
}: LanguageToggleProps) {
  const { locale, setLocale, t } = useLanguage();

  const shellClass =
    surface === 'dark'
      ? 'bg-white/10 border-white/20 text-slate-200'
      : 'bg-[#F1F5FB] border-[#CBD5E1]/80 text-[#334155]';

  const activeClass =
    surface === 'dark'
      ? 'bg-white text-[#080E1C] shadow-xs font-bold'
      : 'bg-[#2563EB] text-white shadow-xs font-bold';

  const inactiveClass =
    surface === 'dark'
      ? 'text-slate-200 hover:text-white hover:bg-white/10'
      : 'text-[#475569] hover:text-[#172033] hover:bg-white/70';

  const btnPadding = compact ? 'px-2.5 py-1.5 min-h-[36px] text-xs' : 'px-3 py-2 min-h-[40px] text-xs sm:text-sm';

  return (
    <div
      role="group"
      aria-label={t('common.switchLanguage')}
      className={`inline-flex items-center rounded-xl border p-0.5 shrink-0 ${shellClass} ${className}`}
    >
      <button
        type="button"
        onClick={() => setLocale('ne')}
        aria-pressed={locale === 'ne'}
        aria-label="नेपाली भाषा"
        className={`rounded-[9px] leading-none transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9] ${btnPadding} ${
          locale === 'ne' ? activeClass : inactiveClass
        }`}
      >
        NE
      </button>
      <button
        type="button"
        onClick={() => setLocale('en')}
        aria-pressed={locale === 'en'}
        aria-label="English language"
        className={`rounded-[9px] leading-none transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9] ${btnPadding} ${
          locale === 'en' ? activeClass : inactiveClass
        }`}
      >
        EN
      </button>
    </div>
  );
}
