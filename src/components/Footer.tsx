import { OnlineStatusState } from '../hooks/useOnlineStatus';
import { useCmsContent } from '../contexts/CmsContentContext';
import { useLanguage } from '../contexts/LanguageContext';
import { DEFAULT_CMS_SITE_SETTINGS } from '../lib/cms/cmsTypes';
import { NetworkStatusBadge } from './pwa/NetworkStatusBar';
import { AiBrandMark } from './AiBrandMark';

interface FooterProps {
  onOpenLegal: (type: 'privacy' | 'terms') => void;
  onNavigateHome?: (section: 'about' | 'courses' | 'contact') => void;
  onOpenQuizPrototype?: () => void;
  onOpenReviewerPreview?: () => void;
  onOpenVerify?: () => void;
  onlineState?: OnlineStatusState;
}

export function Footer({
  onOpenLegal,
  onNavigateHome,
  onOpenQuizPrototype,
  onOpenReviewerPreview,
  onOpenVerify,
  onlineState,
}: FooterProps) {
  const { siteSettings } = useCmsContent();
  const { t } = useLanguage();

  const footerTagline =
    siteSettings.footerTagline &&
    siteSettings.footerTagline !== DEFAULT_CMS_SITE_SETTINGS.footerTagline
      ? siteSettings.footerTagline
      : t('footer.tagline');

  return (
    <footer className="border-t border-white/10 bg-[#080E1C] text-white pt-10 lg:pt-12 pb-8 lg:pb-[calc(3rem+env(safe-area-inset-bottom,0px))] safe-px print:hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 sm:gap-8 pb-6 sm:pb-8 border-b border-white/12">
          <div className="space-y-2.5 max-w-md">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-display text-base font-medium text-slate-300 leading-snug">
                {t('brand.orgPrefix')}
              </span>
              <span className="inline-flex items-center gap-1 font-display text-lg font-bold text-white leading-snug">
                <AiBrandMark surface="dark" className="h-6 w-auto" />
                <span className="sr-only">Ai </span>
                <span>Sikau</span>
              </span>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed">
              {footerTagline}
            </p>
          </div>

          <nav
            aria-label={t('footer.aria')}
            className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-slate-200"
          >
            <a
              href="#about"
              onClick={(e) => {
                if (onNavigateHome) {
                  e.preventDefault();
                  onNavigateHome('about');
                }
              }}
              className="inline-flex items-center min-h-[44px] hover:text-[#38BDF8] transition-colors whitespace-nowrap py-1"
            >
              {t('nav.about')}
            </a>
            <a
              href="#courses"
              onClick={(e) => {
                if (onNavigateHome) {
                  e.preventDefault();
                  onNavigateHome('courses');
                }
              }}
              className="inline-flex items-center min-h-[44px] hover:text-[#38BDF8] transition-colors whitespace-nowrap py-1"
            >
              {t('nav.courses')}
            </a>
            <a
              href="#contact"
              onClick={(e) => {
                if (onNavigateHome) {
                  e.preventDefault();
                  onNavigateHome('contact');
                }
              }}
              className="inline-flex items-center min-h-[44px] hover:text-[#38BDF8] transition-colors whitespace-nowrap py-1"
            >
              {t('nav.contact')}
            </a>
            <button
              type="button"
              onClick={() => onOpenLegal('privacy')}
              className="inline-flex items-center min-h-[44px] hover:text-[#38BDF8] transition-colors whitespace-nowrap py-1 cursor-pointer"
            >
              {t('footer.privacy')}
            </button>
            <button
              type="button"
              onClick={() => onOpenLegal('terms')}
              className="inline-flex items-center min-h-[44px] hover:text-[#38BDF8] transition-colors whitespace-nowrap py-1 cursor-pointer"
            >
              {t('footer.terms')}
            </button>
          </nav>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-slate-400">
          <p>{t('footer.copyright')}</p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            {onOpenQuizPrototype && (
              <a
                href="#quiz/basic"
                onClick={(e) => {
                  e.preventDefault();
                  onOpenQuizPrototype();
                }}
                className="inline-flex items-center min-h-[44px] text-slate-300 hover:text-[#38BDF8] transition-colors whitespace-nowrap"
              >
                {t('footer.quizPreview')}
              </a>
            )}
            {onOpenReviewerPreview && (
              <a
                href="#reviewer-preview"
                onClick={(e) => {
                  e.preventDefault();
                  onOpenReviewerPreview();
                }}
                className="inline-flex items-center min-h-[44px] text-[#93C5FD] hover:text-white transition-colors whitespace-nowrap"
              >
                {t('footer.reviewerPreview')}
              </a>
            )}
            {onOpenVerify && (
              <a
                href="#verify"
                onClick={(e) => {
                  e.preventDefault();
                  onOpenVerify();
                }}
                className="inline-flex items-center min-h-[44px] text-[#7DD3FC] hover:text-white transition-colors whitespace-nowrap"
              >
                {t('footer.verifyCert')}
              </a>
            )}
            {onlineState && <NetworkStatusBadge onlineState={onlineState} onDarkSurface />}
            <p>{t('footer.builtForNepal')}</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
