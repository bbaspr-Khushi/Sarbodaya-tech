import { CSSProperties, KeyboardEvent, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  BookOpenCheck,
  ChevronLeft,
  ChevronRight,
  Eye,
  Laptop,
  Layers,
  PenTool,
  Rocket,
} from 'lucide-react';
import {
  LEARNING_METHOD_STEPS,
  LevelId,
  MethodStepId,
} from '../data/platformContent';
import { useCmsContent } from '../contexts/CmsContentContext';
import { useLanguage } from '../contexts/LanguageContext';
import { DEFAULT_CMS_SITE_SETTINGS } from '../lib/cms/cmsTypes';
import { LEVEL_CODES, METHOD_STEP_EN_COPY } from '../i18n/translations';
import { REDESIGN_ASSETS } from '../lib/visualAssets';
import { NeuralNetworkCanvas } from './NeuralNetworkCanvas';
import { ResilientImage } from './ResilientImage';

interface HeroSectionProps {
  onStartLearning: () => void;
  onSelectLevel: (levelId: LevelId) => void;
}

const HERO_STEP_ICONS: Record<MethodStepId, typeof BookOpenCheck> = {
  learn: BookOpenCheck,
  watch: Eye,
  practice: PenTool,
  test: Laptop,
  apply: Rocket,
};

export function HeroSection({ onStartLearning, onSelectLevel }: HeroSectionProps) {
  const { levels, siteSettings } = useCmsContent();
  const { locale, t, pick } = useLanguage();
  const [heroStepIndex, setHeroStepIndex] = useState(0);
  const heroRef = useRef<HTMLElement | null>(null);
  const totalSteps = LEARNING_METHOD_STEPS.length;
  const activeStep = LEARNING_METHOD_STEPS[heroStepIndex] ?? LEARNING_METHOD_STEPS[0];
  const ActiveStepIcon = HERO_STEP_ICONS[activeStep.id];
  const heroVisualUrl = siteSettings.heroImageUrl?.trim() || REDESIGN_ASSETS.heroCompanion;

  const isCustomTagline =
    siteSettings.heroTagline && siteSettings.heroTagline !== DEFAULT_CMS_SITE_SETTINGS.heroTagline;
  const isCustomHeadline =
    siteSettings.heroHeadline &&
    siteSettings.heroHeadline !== DEFAULT_CMS_SITE_SETTINGS.heroHeadline;
  const isCustomSubheadline =
    siteSettings.heroSubheadline &&
    siteSettings.heroSubheadline !== DEFAULT_CMS_SITE_SETTINGS.heroSubheadline;
  const isCustomLead =
    siteSettings.heroNepaliLead &&
    siteSettings.heroNepaliLead !== DEFAULT_CMS_SITE_SETTINGS.heroNepaliLead;

  const heroTagline = isCustomTagline ? siteSettings.heroTagline : t('hero.tagline');
  const heroHeadline = isCustomHeadline ? siteSettings.heroHeadline : t('hero.headline');
  const heroSubheadline = isCustomSubheadline ? siteSettings.heroSubheadline : t('hero.subheadline');
  const heroLead = isCustomLead ? siteSettings.heroNepaliLead : t('hero.lead');

  useEffect(() => {
    const el = heroRef.current;
    if (!el) return;
    const mq =
      typeof window !== 'undefined' && window.matchMedia
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    if (mq?.matches) {
      el.style.setProperty('--hero-p', '0');
      return;
    }

    let rafId: number | null = null;
    const update = () => {
      rafId = null;
      const node = heroRef.current;
      if (!node) return;
      const h = Math.max(1, node.offsetHeight);
      const p = Math.min(1, Math.max(0, window.scrollY / h));
      node.style.setProperty('--hero-p', p.toFixed(4));
    };

    const onScroll = () => {
      if (rafId === null) rafId = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  const handlePrevStep = () => {
    setHeroStepIndex((prev) => (prev === 0 ? totalSteps - 1 : prev - 1));
  };

  const handleNextStep = () => {
    setHeroStepIndex((prev) => (prev === totalSteps - 1 ? 0 : prev + 1));
  };

  const handleStepperKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      handlePrevStep();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      handleNextStep();
    }
  };

  return (
    <section
      ref={heroRef}
      id="home"
      className="relative overflow-hidden bg-gradient-to-b from-[#040B1B] via-[#081326] to-[#0B1A3A] text-white"
      style={{ '--hero-p': '0' } as CSSProperties}
    >
      {/* Full-Bleed Right-Anchored Hero AI Companion Backdrop */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
        <div
          className="h-full w-full"
          style={{
            transform: 'translate3d(0, calc(var(--hero-p, 0) * 84px), 0) scale(calc(1.01 + var(--hero-p, 0) * 0.05))',
            willChange: 'transform',
          }}
        >
          <ResilientImage
            src={heroVisualUrl}
            alt=""
            fallbackTitle=""
            loading="eager"
            decoding="sync"
            fetchPriority="high"
            className="h-full w-full object-cover object-[76%_42%] sm:object-[72%_center] lg:object-[78%_center] opacity-95"
          />
        </div>

        {/* Subtle Ambient Cyan / Cobalt / Violet Horizon Glows */}
        <div
          className="holo-glow-pulse absolute -top-28 right-[8%] h-[420px] w-[420px] sm:h-[520px] sm:w-[520px] rounded-full bg-[#0EA5E9]/22 blur-[120px]"
        />
        <div
          className="absolute -bottom-24 right-[14%] h-[340px] w-[520px] rounded-full bg-[#2563EB]/24 blur-[110px]"
        />
        <div
          className="absolute top-12 left-[-5rem] h-[360px] w-[360px] rounded-full bg-[#1E3A8A]/28 blur-[120px]"
        />

        {/* Orbiting Holographic Rings over the Right Focal Companion Zone */}
        <div
          className="absolute right-[-18%] sm:right-[-6%] lg:right-[2%] top-[4%] sm:top-[-4%] h-[420px] w-[420px] sm:h-[600px] sm:w-[600px] lg:h-[680px] lg:w-[680px] opacity-65 sm:opacity-80"
          style={{
            transform: 'translate3d(0, calc(var(--hero-p, 0) * -60px), 0)',
            willChange: 'transform',
          }}
        >
          <svg
            viewBox="0 0 600 600"
            className="h-full w-full"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <linearGradient id="holoRingCyan" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.85" />
                <stop offset="45%" stopColor="#0EA5E9" stopOpacity="0.18" />
                <stop offset="75%" stopColor="#8B5CF6" stopOpacity="0.55" />
                <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.05" />
              </linearGradient>
              <linearGradient id="holoRingSoft" x1="100%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#BAE6FD" stopOpacity="0.65" />
                <stop offset="50%" stopColor="#2563EB" stopOpacity="0.12" />
                <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.5" />
              </linearGradient>
            </defs>

            {/* Perspective tilted outer orbital ring */}
            <g transform="translate(300 300) rotate(-18) scale(1 0.42)">
              <g className="holo-orbit-cw">
                <circle
                  r="250"
                  stroke="url(#holoRingCyan)"
                  strokeWidth="1.75"
                  strokeDasharray="110 32 18 28 160 44"
                />
                <circle cx="250" cy="0" r="5" fill="#7DD3FC" />
                <circle cx="-177" cy="177" r="3.5" fill="#C4B5FD" />
              </g>
            </g>

            {/* Counter-rotating inner orbital ring */}
            <g transform="translate(300 300) rotate(22) scale(1 0.56)">
              <g className="holo-orbit-ccw">
                <circle
                  r="185"
                  stroke="url(#holoRingSoft)"
                  strokeWidth="1.35"
                  strokeDasharray="72 24 8 20"
                />
                <circle cx="0" cy="-185" r="4" fill="#38BDF8" />
                <circle cx="131" cy="131" r="2.8" fill="#E0F2FE" />
              </g>
            </g>

            {/* Delicate vertical halo ring behind companion */}
            <g transform="translate(300 300)">
              <circle
                r="142"
                stroke="#38BDF8"
                strokeOpacity="0.14"
                strokeWidth="1"
                strokeDasharray="4 10"
              />
            </g>
          </svg>
        </div>

        {/* Scanline Shimmer Sweep */}
        <div className="absolute inset-0 overflow-hidden opacity-75">
          <div className="holo-scanline absolute inset-x-0 top-0 h-[40%] w-full bg-gradient-to-b from-transparent via-[#38BDF8]/[0.11] to-transparent" />
        </div>

        {/* Subtle Fine Horizontal Scanline Texture */}
        <div
          className="absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              'repeating-linear-gradient(to bottom, #7DD3FC 0px, #7DD3FC 1px, transparent 1px, transparent 5px)',
          }}
        />

        {/* Directional Contrast Scrims for WCAG AA Copy Legibility */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#040B1B]/95 via-[#07132B]/78 to-[#040B1B]/30 sm:via-[#07132B]/66 sm:to-[#040B1B]/18" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#040B1B]/65 via-transparent to-[#0B1A3A]/85" />
      </div>

      {/* Interactive HTML5 Canvas Neural Network (Subtle Blend Over Backdrop) */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[1] opacity-55">
        <NeuralNetworkCanvas />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-20 lg:pt-28 pb-10 sm:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-center min-h-[340px] sm:min-h-[420px]">
          {/* Left Content Column breathing over calm left space of full-bleed image */}
          <div className="lg:col-span-7 flex flex-col justify-center space-y-4 sm:space-y-6">
            <p className="text-xs sm:text-sm font-semibold text-[#7DD3FC] tracking-wide drop-shadow-xs">
              {heroTagline}
            </p>

            <h1
              className={`${
                locale === 'ne'
                  ? 'font-hero-nepali font-medium tracking-[0.005em] leading-[1.26] text-[2.15rem] sm:text-5xl lg:text-[3.5rem]'
                  : 'font-hero-en font-normal tracking-[0.015em] leading-[1.18] text-[clamp(1.85rem,3.6vw,3.1rem)]'
              } text-white drop-shadow-sm`}
            >
              {heroHeadline}
            </h1>

            <div className="space-y-1.5 sm:space-y-2.5 max-w-xl">
              <p className="text-base sm:text-xl font-medium text-slate-100 tracking-wide leading-relaxed">
                {heroSubheadline}
              </p>
              <p className="text-sm sm:text-lg font-medium text-[#BAE6FD] leading-relaxed">
                {heroLead}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-4 pt-1 sm:pt-2">
              <button
                type="button"
                onClick={onStartLearning}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-3 min-h-[48px] text-sm sm:text-base font-semibold text-white bg-gradient-to-r from-[#2563EB] to-[#0EA5E9] hover:from-[#1D4ED8] hover:to-[#0284C7] rounded-xl shadow-lg shadow-[#0EA5E9]/25 transition-all active:scale-[0.98] sm:whitespace-nowrap shrink-0 cursor-pointer leading-snug focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
              >
                <span>{t('hero.ctaStart')}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>

              <a
                href="#levels"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-3 min-h-[48px] text-sm sm:text-base font-semibold text-white bg-[#0B1734]/60 hover:bg-white/15 border border-[#7DD3FC]/30 backdrop-blur-md rounded-xl transition-colors active:scale-[0.98] sm:whitespace-nowrap shrink-0 leading-snug focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
              >
                <BookOpen className="w-4 h-4 text-[#7DD3FC]" aria-hidden="true" />
                <span>{t('hero.ctaExplore')}</span>
              </a>
            </div>

            <div className="pt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm font-medium text-slate-200/90">
              <span>{t('hero.meta1')}</span>
              <span aria-hidden="true" className="text-[#7DD3FC]/60">·</span>
              <span>{t('hero.meta2')}</span>
              <span aria-hidden="true" className="text-[#7DD3FC]/60">·</span>
              <span>{t('hero.meta3')}</span>
            </div>
          </div>

          {/* Right Open Focal Window letting the full-bleed AI companion & orbiting rings shine */}
          <div aria-hidden="true" className="hidden lg:block lg:col-span-5 min-h-[340px]" />
        </div>

        {/* Full-Width Glass Summary Strip: Key Pillars + Interactive 5-Step Practice */}
        <div className="mt-6 sm:mt-12 grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-center rounded-2xl border border-[#7DD3FC]/20 bg-[#050F26]/65 backdrop-blur-md p-4 sm:p-6 shadow-lg shadow-[#040B1B]/40">
          <div className="lg:col-span-3 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#0EA5E9]/20 border border-[#38BDF8]/30 flex items-center justify-center shrink-0">
              <Layers className="w-5 h-5 text-[#7DD3FC]" aria-hidden="true" />
            </div>
            <div>
              <p className="font-display text-base sm:text-lg font-bold text-white tabular-nums leading-tight">
                {t('hero.levelsCountTitle')}
              </p>
              <p className="text-xs text-slate-300">{t('hero.levelsCountSub')}</p>
            </div>
          </div>

          {/* Interactive Step-by-Step 5-Step Practice Strip */}
          <div
            role="region"
            aria-label={t('hero.practiceRegionAria')}
            onKeyDown={handleStepperKeyDown}
            className="lg:col-span-6 pt-3 sm:pt-0 border-t border-white/10 lg:border-t-0 lg:rounded-xl lg:border lg:border-white/12 lg:bg-white/[0.06] lg:px-4 lg:py-3 flex flex-col gap-2"
          >
            <div className="flex items-start sm:items-center justify-between gap-2.5">
              <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-[#2563EB]/30 border border-[#60A5FA]/35 flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
                  <ActiveStepIcon className="w-4.5 h-4.5 text-[#BAE6FD]" aria-hidden="true" />
                </div>
                <div key={activeStep.id} aria-live="polite" className="min-w-0 step-fade-in">
                  <p className="text-xs font-semibold text-[#7DD3FC] tabular-nums leading-tight">
                    {t('hero.practiceLabel', { current: heroStepIndex + 1, total: totalSteps })}
                  </p>
                  <p className="font-display text-sm sm:text-base font-bold text-white leading-snug">
                    {activeStep.order}. {pick(activeStep.nepaliLabel, activeStep.englishLabel)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={handlePrevStep}
                  aria-label={t('hero.prevStep')}
                  className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white transition-colors cursor-pointer active:scale-[0.95] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleNextStep}
                  aria-label={t('hero.nextStep')}
                  className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white transition-colors cursor-pointer active:scale-[0.95] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-3">
              <p className="text-xs text-slate-300 leading-relaxed">
                {pick(activeStep.modeDetail, METHOD_STEP_EN_COPY[activeStep.id].modeDetail)}
              </p>
              <div className="flex items-center justify-center sm:justify-end shrink-0" role="tablist" aria-label={t('hero.stepSelectAria')}>
                {LEARNING_METHOD_STEPS.map((step, idx) => {
                  const isActive = idx === heroStepIndex;
                  const stepLabel = pick(step.nepaliLabel, step.englishLabel);
                  return (
                    <button
                      key={step.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-current={isActive ? 'step' : undefined}
                      aria-label={t('hero.stepIndexAria', { index: idx + 1, label: stepLabel })}
                      onClick={() => setHeroStepIndex(idx)}
                      className="inline-flex items-center justify-center min-w-[36px] min-h-[44px] sm:min-w-[28px] px-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] rounded-full"
                    >
                      <span
                        className={`block h-2 rounded-full transition-all ${
                          isActive
                            ? 'w-6 bg-[#38BDF8]'
                            : 'w-2 bg-white/30 hover:bg-white/55'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="lg:col-span-3 pt-3 sm:pt-0 border-t border-white/10 lg:border-t-0 flex items-center lg:justify-end gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#8B5CF6]/25 border border-[#A78BFA]/30 flex items-center justify-center shrink-0">
              <Award className="w-5 h-5 text-[#C4B5FD]" aria-hidden="true" />
            </div>
            <div>
              <p className="font-display text-base sm:text-lg font-bold text-white leading-tight">
                {t('hero.certTitle')}
              </p>
              <p className="text-xs text-slate-300">{t('hero.certSub')}</p>
            </div>
          </div>
        </div>

        {/* 3-Level Quick Access: Hairline-grouped rows on mobile, 3-column glass cards on tablet/desktop */}
        <div className="mt-4 sm:mt-6 rounded-2xl border border-[#7DD3FC]/20 bg-[#050F26]/65 divide-y divide-white/10 md:rounded-none md:border-0 md:bg-transparent md:divide-y-0 md:grid md:grid-cols-3 md:gap-4 overflow-hidden">
          {levels.map((level) => {
            const accentText =
              level.id === 'basic'
                ? 'text-[#7DD3FC]'
                : level.id === 'intermediate'
                  ? 'text-[#93C5FD]'
                  : 'text-[#C4B5FD]';
            const hoverBorder =
              level.id === 'basic'
                ? 'md:hover:border-[#38BDF8]/60'
                : level.id === 'intermediate'
                  ? 'md:hover:border-[#60A5FA]/60'
                  : 'md:hover:border-[#A78BFA]/60';
            return (
              <button
                key={level.id}
                type="button"
                onClick={() => onSelectLevel(level.id)}
                className={`group w-full text-left px-4 py-3.5 md:p-5 md:rounded-xl md:bg-[#050F26]/65 hover:bg-[#0A1A3D]/80 md:border md:border-[#7DD3FC]/20 ${hoverBorder} backdrop-blur-md transition-colors cursor-pointer min-h-[56px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset md:focus-visible:ring-offset-0 focus-visible:ring-[#38BDF8]`}
              >
                <div className="flex items-center justify-between gap-3 mb-0.5 md:mb-1.5">
                  <span className={`text-xs font-semibold tabular-nums ${accentText}`}>
                    {LEVEL_CODES[locale][level.id]}
                  </span>
                  <ArrowRight
                    className="w-4 h-4 text-slate-300 group-hover:text-white transition-transform group-hover:translate-x-0.5 shrink-0"
                    aria-hidden="true"
                  />
                </div>
                <p className="font-display text-sm md:text-base font-medium text-white leading-snug">
                  {pick(level.nepaliTitle, level.englishTitle)}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Smooth Dark-to-Slate-Blue Transition Band */}
      <div
        aria-hidden="true"
        className="relative z-10 h-14 sm:h-24 w-full bg-gradient-to-b from-transparent via-[#0B1A3A]/55 to-[#E6EEF9]"
      />
    </section>
  );
}
