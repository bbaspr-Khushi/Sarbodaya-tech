import { useEffect, useState } from 'react';
import { LogIn, LogOut, Menu, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useCmsContent } from '../contexts/CmsContentContext';
import { useLanguage } from '../contexts/LanguageContext';
import { LanguageToggle } from './LanguageToggle';
import { PWAInstallButton } from './pwa/PWAInstallButton';
import { AiBrandMark } from './AiBrandMark';

export type HomeSectionTarget = 'home' | 'about' | 'courses' | 'levels' | 'contact';

interface NavbarProps {
  activeView:
    | 'home'
    | 'dashboard'
    | 'course'
    | 'practice'
    | 'quiz'
    | 'reviewer_preview'
    | 'unavailable'
    | 'workshop'
    | 'ai_planner'
    | 'verify'
    | 'admin';
  onNavigateHome: (section?: HomeSectionTarget) => void;
  onNavigateDashboard: () => void;
  onNavigateWorkshop: () => void;
  onNavigateAiPlanner?: () => void;
  onNavigateAdmin?: () => void;
}

const PUBLIC_NAV_IDS: HomeSectionTarget[] = ['home', 'about', 'courses', 'levels', 'contact'];
const SIGNED_IN_HOME_IDS: HomeSectionTarget[] = ['home', 'courses', 'levels', 'contact'];

export function Navbar({
  activeView,
  onNavigateHome,
  onNavigateDashboard,
  onNavigateWorkshop,
  onNavigateAdmin,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const { user, profile, authBusy, authNotice, clearAuthNotice, signInWithGoogle, signOutUser } =
    useAuth();
  const { isAdmin, siteSettings } = useCmsContent();
  const { t } = useLanguage();

  useEffect(() => {
    const onScroll = () => {
      setIsScrolled(window.scrollY > 48);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileOpen]);

  const isDarkHeroHeader = activeView === 'home' && !isScrolled && !mobileOpen;
  const isVerifiedSignedIn = Boolean(user && user.emailVerified);
  const homeLinkIds = isVerifiedSignedIn ? SIGNED_IN_HOME_IDS : PUBLIC_NAV_IDS;
  const homeLinks = homeLinkIds.map((id) => ({
    id,
    label: t(`nav.${id}`),
  }));

  const displayName = profile?.displayName || user?.displayName || t('common.learner');
  const userInitials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => Array.from(part)[0] ?? '')
    .join('')
    .toUpperCase() || 'AS';

  const handleHomeClick = (section: HomeSectionTarget) => {
    setMobileOpen(false);
    onNavigateHome(section);
  };

  const handleDashboardClick = () => {
    setMobileOpen(false);
    onNavigateDashboard();
  };

  const handleWorkshopClick = () => {
    setMobileOpen(false);
    onNavigateWorkshop();
  };

  const handleAdminClick = () => {
    setMobileOpen(false);
    onNavigateAdmin?.();
  };

  return (
    <header
      className={`sticky top-0 z-40 border-b backdrop-blur-md transition-colors duration-200 safe-pt safe-px print:hidden ${
        isDarkHeroHeader
          ? 'bg-[#080E1C]/88 border-white/10 text-white'
          : 'bg-white/95 border-[#E5EAF2] text-[#172033] shadow-xs'
      }`}
    >
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 min-h-[52px] lg:min-h-16 py-1 lg:py-2 flex items-center justify-between gap-2 sm:gap-4 lg:gap-8">
        {/* Zone 1: Single-line Brand Wordmark (compact on phones, full on tablet/desktop) */}
        <a
          href="#home"
          onClick={(e) => {
            e.preventDefault();
            handleHomeClick('home');
          }}
          className={`flex items-center gap-2 sm:gap-2.5 font-bold tracking-tight whitespace-nowrap min-w-0 shrink focus-visible:outline-none focus-visible:ring-2 rounded-md py-1 ${
            isDarkHeroHeader
              ? 'text-white focus-visible:ring-[#38BDF8]'
              : 'text-[#172033] focus-visible:ring-[#2563EB]'
          }`}
        >
          <span
            className={`font-display text-base sm:text-lg font-bold leading-snug tracking-tight truncate inline-flex items-center gap-1.5 ${
              isDarkHeroHeader ? 'text-white' : 'text-[#172033]'
            }`}
          >
            <span className="hidden sm:inline font-semibold opacity-90">Sarbodaya Tech –</span>
            <span className="inline-flex items-center gap-1">
              <AiBrandMark
                surface={isDarkHeroHeader ? 'dark' : 'light'}
                className="h-[22px] sm:h-6 w-auto"
              />
              <span className="sr-only">Ai </span>
              <span>Sikau</span>
            </span>
          </span>
        </a>

        {/* Zone 2: Concise single-line navigation links */}
        <nav aria-label={t('nav.ariaMain')} className="hidden lg:flex items-center gap-5">
          {homeLinks.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              onClick={(e) => {
                e.preventDefault();
                handleHomeClick(item.id);
              }}
              className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 py-1.5 border-b-2 border-transparent focus-visible:outline-none focus-visible:ring-2 rounded-sm leading-snug ${
                isDarkHeroHeader
                  ? 'text-slate-200 hover:text-white hover:border-[#38BDF8] focus-visible:ring-[#38BDF8]'
                  : 'text-[#475569] hover:text-[#2563EB] hover:border-[#2563EB] focus-visible:ring-[#2563EB]'
              }`}
            >
              {item.label}
            </a>
          ))}
          <button
            type="button"
            onClick={handleDashboardClick}
            className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 py-1.5 border-b-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 rounded-sm leading-snug ${
              activeView === 'dashboard'
                ? 'text-[#2563EB] border-[#2563EB] font-semibold'
                : isDarkHeroHeader
                  ? 'text-slate-200 border-transparent hover:text-white hover:border-[#38BDF8] focus-visible:ring-[#38BDF8]'
                  : 'text-[#475569] border-transparent hover:text-[#2563EB] hover:border-[#2563EB] focus-visible:ring-[#2563EB]'
            }`}
          >
            {t('nav.dashboard')}
          </button>
          {(siteSettings.certificatePortalEnabled || isAdmin) && (
            <button
              type="button"
              onClick={handleWorkshopClick}
              className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 py-1.5 border-b-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 rounded-sm leading-snug ${
                activeView === 'workshop'
                  ? 'text-[#2563EB] border-[#2563EB] font-semibold'
                  : isDarkHeroHeader
                    ? 'text-slate-200 border-transparent hover:text-white hover:border-[#38BDF8] focus-visible:ring-[#38BDF8]'
                    : 'text-[#475569] border-transparent hover:text-[#2563EB] hover:border-[#2563EB] focus-visible:ring-[#2563EB]'
              }`}
            >
              {t('nav.certificate')}
            </button>
          )}
          {isAdmin && onNavigateAdmin && (
            <button
              type="button"
              onClick={handleAdminClick}
              className={`inline-flex items-center gap-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 py-1.5 border-b-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 rounded-sm leading-snug ${
                activeView === 'admin'
                  ? 'text-[#2563EB] border-[#2563EB] font-semibold'
                  : isDarkHeroHeader
                    ? 'text-[#7DD3FC] border-transparent hover:text-white hover:border-[#38BDF8] focus-visible:ring-[#38BDF8]'
                    : 'text-[#2563EB] border-transparent hover:text-[#1D4ED8] hover:border-[#2563EB] focus-visible:ring-[#2563EB]'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t('nav.admin')}</span>
            </button>
          )}
        </nav>

        {/* Zone 3: Language Switcher + Single Primary Action + PWA Install + Mobile Menu Toggle */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <div className="hidden sm:block">
            <LanguageToggle surface={isDarkHeroHeader ? 'dark' : 'light'} compact />
          </div>
          <div className="hidden md:block">
            <PWAInstallButton compact />
          </div>
          {user ? (
            <>
              {/* Compact mobile avatar trigger */}
              <button
                type="button"
                onClick={handleDashboardClick}
                aria-label={t('nav.openDashboardAria', { name: displayName })}
                className="sm:hidden inline-flex items-center justify-center w-11 h-11 rounded-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
              >
                <span
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border ${
                    isDarkHeroHeader
                      ? 'bg-[#2563EB]/35 border-[#60A5FA]/50 text-white'
                      : 'bg-[#EFF6FF] border-[#BFDBFE] text-[#2563EB]'
                  }`}
                >
                  {userInitials}
                </span>
              </button>
              <div className="hidden sm:flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleDashboardClick}
                  className={`text-sm font-medium max-w-[140px] truncate py-2 min-h-[44px] inline-flex items-center cursor-pointer transition-colors ${
                    isDarkHeroHeader
                      ? 'text-slate-100 hover:text-[#38BDF8]'
                      : 'text-[#172033] hover:text-[#2563EB]'
                  }`}
                  title={t('nav.openDashboard')}
                >
                  {displayName}
                </button>
                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  disabled={authBusy}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 min-h-[44px] text-sm font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 ${
                    isDarkHeroHeader
                      ? 'text-white bg-white/10 hover:bg-white/15 border-white/20 focus-visible:ring-[#38BDF8]'
                      : 'text-[#172033] bg-white hover:bg-[#F7F9FC] border-[#E5EAF2] focus-visible:ring-[#2563EB]'
                  }`}
                >
                  <LogOut
                    className={`w-4 h-4 ${isDarkHeroHeader ? 'text-[#38BDF8]' : 'text-[#2563EB]'}`}
                    aria-hidden="true"
                  />
                  <span>{t('nav.logout')}</span>
                </button>
              </div>
            </>
          ) : (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              disabled={authBusy}
              className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 min-h-[44px] text-xs sm:text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
            >
              <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{authBusy ? t('common.processing') : t('nav.login')}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? t('nav.closeMenu') : t('nav.openMenu')}
            className={`lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-xl border transition-colors cursor-pointer active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 ${
              isDarkHeroHeader
                ? 'bg-white/10 border-white/15 text-white hover:bg-white/20 focus-visible:ring-[#38BDF8]'
                : 'bg-[#F7F9FC] border-[#E5EAF2] text-[#172033] hover:bg-white hover:text-[#2563EB] focus-visible:ring-[#2563EB]'
            }`}
          >
            {mobileOpen ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Auth Notice Banner (only when needed) */}
      {authNotice && (
        <div className="bg-[#EFF6FF] border-b border-[#BFDBFE] px-4 py-2">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-xs sm:text-sm text-[#1E3A8A]">
            <span className="break-words leading-relaxed">{authNotice}</span>
            <button
              type="button"
              onClick={clearAuthNotice}
              className="inline-flex items-center justify-center self-end sm:self-auto px-3 py-1.5 min-h-[44px] text-xs font-semibold text-[#2563EB] hover:text-[#172033] underline whitespace-nowrap cursor-pointer shrink-0"
            >
              {t('common.close')}
            </button>
          </div>
        </div>
      )}

      {/* Mobile Backdrop & Slide-Down Sheet Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-x-0 top-[calc(52px+env(safe-area-inset-top,0px))] bottom-0 z-50 flex flex-col">
          <div
            aria-hidden="true"
            onClick={() => setMobileOpen(false)}
            className="absolute inset-0 bg-[#080E1C]/45 backdrop-blur-xs"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t('nav.ariaMobileDialog')}
            className="relative z-10 bg-white border-b border-[#E5EAF2] rounded-b-3xl px-4 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] space-y-3 shadow-2xl text-[#172033] max-h-[82dvh] overflow-y-auto overscroll-contain safe-px"
          >
            <div aria-hidden="true" className="w-10 h-1 rounded-full bg-[#E5EAF2] mx-auto mb-1" />
            <div className="sm:hidden flex items-center justify-between gap-3 py-1">
              <span className="text-xs font-semibold text-[#64748B]">
                {t('common.switchLanguage')}
              </span>
              <LanguageToggle surface="light" />
            </div>
            {/* Quick Install Action at top of drawer on mobile */}
            <div className="md:hidden empty:hidden">
              <PWAInstallButton fullWidth onAction={() => setMobileOpen(false)} />
            </div>
            <nav aria-label={t('nav.ariaMobile')} className="flex flex-col divide-y divide-[#F1F5FB]">
              {homeLinks.map((item) => (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    handleHomeClick(item.id);
                  }}
                  className="px-2 py-3 min-h-[48px] flex items-center text-base font-medium text-[#172033] hover:text-[#2563EB] active:bg-[#F7F9FC] transition-colors leading-snug"
                >
                  {item.label}
                </a>
              ))}
              <button
                type="button"
                onClick={handleDashboardClick}
                className={`px-2 py-3 min-h-[48px] flex items-center text-left text-base font-medium transition-colors cursor-pointer leading-snug ${
                  activeView === 'dashboard'
                    ? 'text-[#2563EB] font-semibold'
                    : 'text-[#172033] hover:text-[#2563EB] active:bg-[#F7F9FC]'
                }`}
              >
                {t('nav.dashboard')}
              </button>
              {(siteSettings.certificatePortalEnabled || isAdmin) && (
                <button
                  type="button"
                  onClick={handleWorkshopClick}
                  className={`px-2 py-3 min-h-[48px] flex items-center text-left text-base font-medium transition-colors cursor-pointer leading-snug ${
                    activeView === 'workshop'
                      ? 'text-[#2563EB] font-semibold'
                      : 'text-[#172033] hover:text-[#2563EB] active:bg-[#F7F9FC]'
                  }`}
                >
                  {t('nav.certificatePortal')}
                </button>
              )}
              {isAdmin && onNavigateAdmin && (
                <button
                  type="button"
                  onClick={handleAdminClick}
                  className={`px-2 py-3 min-h-[48px] flex items-center gap-2 text-left text-base font-medium transition-colors cursor-pointer leading-snug ${
                    activeView === 'admin'
                      ? 'text-[#2563EB] font-semibold'
                      : 'text-[#2563EB] hover:text-[#1D4ED8] active:bg-[#F7F9FC]'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{t('nav.adminPanel')}</span>
                </button>
              )}
            </nav>
            <div className="pt-3 border-t border-[#E5EAF2] space-y-2.5">
              {user ? (
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={handleDashboardClick}
                    className="flex items-center gap-2.5 min-w-0 text-left py-1 cursor-pointer"
                  >
                    <span className="w-9 h-9 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[#2563EB] text-xs font-bold flex items-center justify-center shrink-0">
                      {userInitials}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-[#172033] truncate">
                        {displayName}
                      </span>
                      <span className="block text-xs text-[#64748B] truncate">
                        {user.email}
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void signOutUser();
                      setMobileOpen(false);
                    }}
                    disabled={authBusy}
                    className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium text-[#172033] bg-[#F7F9FC] border border-[#E5EAF2] rounded-xl cursor-pointer shrink-0"
                  >
                    <LogOut className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                    <span>{t('nav.logout')}</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    void signInWithGoogle();
                    setMobileOpen(false);
                  }}
                  disabled={authBusy}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[48px] text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl transition-colors cursor-pointer active:scale-[0.98]"
                >
                  <LogIn className="w-4 h-4" aria-hidden="true" />
                  <span>{t('nav.loginWithGoogle')}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}