import { KeyboardEvent, useState } from 'react';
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
  COURSE_LEVELS,
  LEARNING_METHOD_STEPS,
  LevelId,
  MethodStepId,
} from '../data/platformContent';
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
  const [heroStepIndex, setHeroStepIndex] = useState(0);
  const totalSteps = LEARNING_METHOD_STEPS.length;
  const activeStep = LEARNING_METHOD_STEPS[heroStepIndex] ?? LEARNING_METHOD_STEPS[0];
  const ActiveStepIcon = HERO_STEP_ICONS[activeStep.id];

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
      id="home"
      className="relative overflow-hidden bg-gradient-to-b from-[#080E1C] via-[#0B1734] to-[#0D1B3E] text-white"
    >
      {/* Subtle Ambient Blue / Cyan / Violet Radials */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 -left-24 h-[460px] w-[460px] rounded-full bg-[#2563EB]/20 blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-10 right-[-6rem] h-[520px] w-[520px] rounded-full bg-[#0EA5E9]/18 blur-[130px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-16 left-1/3 h-[340px] w-[420px] rounded-full bg-[#8B5CF6]/16 blur-[110px]"
      />

      {/* Interactive HTML5 Canvas Neural Network */}
      <NeuralNetworkCanvas />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-7 sm:pt-20 lg:pt-24 pb-8 sm:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-center">
          {/* Left Content Column */}
          <div className="lg:col-span-6 flex flex-col justify-center space-y-4 sm:space-y-6">
            <p className="text-xs sm:text-sm font-medium text-[#7DD3FC] tracking-wide">
              Sarbodaya Tech · Ai Sikau Learning Platform
            </p>

            <h1 className="font-display text-[2rem] sm:text-5xl lg:text-[3.5rem] font-extrabold tracking-tight text-white leading-[1.12]">
              Learn AI. Understand AI.{' '}
              <span className="bg-gradient-to-r from-[#38BDF8] via-[#60A5FA] to-[#A78BFA] bg-clip-text text-transparent">
                Apply AI.
              </span>
            </h1>

            <div className="space-y-1.5 sm:space-y-2.5 max-w-xl">
              <p className="font-display text-base sm:text-xl font-medium text-slate-200 tracking-wide">
                Build AI Skills. Transform Learning. Create the Future.
              </p>
              <p className="text-sm sm:text-lg font-medium text-[#BAE6FD] leading-relaxed">
                AI सिकौँ, बुझौँ र प्रयोग गरौँ — कृत्रिम बुद्धिमत्तालाई बुझौँ, दैनिक जीवनमा प्रयोग गरौँ र भविष्यका अवसरका लागि तयार बनौँ।
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-4 pt-1 sm:pt-2">
              <button
                type="button"
                onClick={onStartLearning}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-3 min-h-[48px] text-sm sm:text-base font-semibold text-white bg-gradient-to-r from-[#2563EB] to-[#0EA5E9] hover:from-[#1D4ED8] hover:to-[#0284C7] rounded-xl shadow-lg shadow-[#2563EB]/25 transition-all active:scale-[0.98] sm:whitespace-nowrap shrink-0 cursor-pointer leading-snug focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
              >
                <span>Start Learning</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>

              <a
                href="#levels"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-3 min-h-[48px] text-sm sm:text-base font-semibold text-white bg-white/10 hover:bg-white/15 border border-white/20 backdrop-blur-sm rounded-xl transition-colors active:scale-[0.98] sm:whitespace-nowrap shrink-0 leading-snug focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
              >
                <BookOpen className="w-4 h-4 text-[#7DD3FC]" aria-hidden="true" />
                <span>Explore Courses</span>
              </a>
            </div>

            <div className="pt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm font-medium text-slate-300">
              <span>नेपाली भाषामा सहज सिकाइ</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span>Basic देखि Advanced</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span>Online र Offline</span>
            </div>
          </div>

          {/* Right Visual Column */}
          <div className="lg:col-span-6 flex items-center justify-center">
            <div className="relative w-full aspect-[16/10] sm:aspect-auto overflow-hidden rounded-2xl border border-white/15 bg-[#080E1C]/60 shadow-2xl shadow-[#0EA5E9]/15 backdrop-blur-xs">
              <ResilientImage
                src={REDESIGN_ASSETS.heroCompanion}
                alt="Ai Sikau को आधुनिक AI सिकाइ साथी र ज्ञान नेटवर्क"
                fallbackTitle="Ai Sikau — Learn AI. Understand AI. Apply AI."
                loading="eager"
                decoding="sync"
                fetchPriority="high"
                className="w-full h-full sm:min-h-[340px] lg:min-h-[380px] object-cover"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080E1C]/55 via-transparent to-[#080E1C]/15"
              />
            </div>
          </div>
        </div>

        {/* Full-Width Glass Summary Strip: Key Pillars + Interactive 5-Step Practice */}
        <div className="mt-6 sm:mt-12 grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-center rounded-2xl border border-white/12 bg-white/[0.05] backdrop-blur-md p-4 sm:p-6">
          <div className="lg:col-span-3 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#0EA5E9]/20 border border-[#38BDF8]/30 flex items-center justify-center shrink-0">
              <Layers className="w-5 h-5 text-[#7DD3FC]" aria-hidden="true" />
            </div>
            <div>
              <p className="font-display text-base sm:text-lg font-bold text-white tabular-nums leading-tight">
                3 Course Levels
              </p>
              <p className="text-xs text-slate-300">Basic · Intermediate · Advanced</p>
            </div>
          </div>

          {/* Interactive Step-by-Step 5-Step Practice Strip */}
          <div
            role="region"
            aria-label="5-Step Practice चरणहरू"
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
                    5-Step Practice · {heroStepIndex + 1}/{totalSteps}
                  </p>
                  <p className="font-display text-sm sm:text-base font-bold text-white leading-snug">
                    {activeStep.order}. {activeStep.englishLabel}{' '}
                    <span className="font-normal text-slate-300 text-xs sm:text-sm">
                      · {activeStep.nepaliLabel}
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={handlePrevStep}
                  aria-label="अघिल्लो चरण"
                  className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white transition-colors cursor-pointer active:scale-[0.95] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleNextStep}
                  aria-label="अर्को चरण"
                  className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white transition-colors cursor-pointer active:scale-[0.95] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-3">
              <p className="text-xs text-slate-300 leading-relaxed">{activeStep.modeDetail}</p>
              <div className="flex items-center justify-center sm:justify-end shrink-0" role="tablist" aria-label="चरण चयन">
                {LEARNING_METHOD_STEPS.map((step, idx) => {
                  const isActive = idx === heroStepIndex;
                  return (
                    <button
                      key={step.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-current={isActive ? 'step' : undefined}
                      aria-label={`चरण ${idx + 1}: ${step.englishLabel}`}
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
                Verified Certificate
              </p>
              <p className="text-xs text-slate-300">QR प्रमाणित आधिकारिक प्रमाणपत्र</p>
            </div>
          </div>
        </div>

        {/* 3-Level Quick Access: Hairline-grouped rows on mobile, 3-column glass cards on tablet/desktop */}
        <div className="mt-4 sm:mt-6 rounded-2xl border border-white/12 bg-white/[0.05] divide-y divide-white/10 md:rounded-none md:border-0 md:bg-transparent md:divide-y-0 md:grid md:grid-cols-3 md:gap-4 overflow-hidden">
          {COURSE_LEVELS.map((level) => {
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
                className={`group w-full text-left px-4 py-3.5 md:p-5 md:rounded-xl md:bg-white/[0.06] hover:bg-white/[0.11] md:border md:border-white/12 ${hoverBorder} backdrop-blur-md transition-colors cursor-pointer min-h-[56px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset md:focus-visible:ring-offset-0 focus-visible:ring-[#38BDF8]`}
              >
                <div className="flex items-center justify-between gap-3 mb-0.5 md:mb-1.5">
                  <span className={`text-xs font-semibold tabular-nums ${accentText}`}>
                    {level.code} · {level.englishTitle.split('–')[0].trim()}
                  </span>
                  <ArrowRight
                    className="w-4 h-4 text-slate-300 group-hover:text-white transition-transform group-hover:translate-x-0.5 shrink-0"
                    aria-hidden="true"
                  />
                </div>
                <p className="font-display text-sm md:text-base font-medium text-white leading-snug">
                  {level.nepaliTitle}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Smooth Dark-to-Light Transition Band */}
      <div
        aria-hidden="true"
        className="relative z-10 h-10 sm:h-20 w-full bg-gradient-to-b from-transparent via-[#0D1B3E]/40 to-[#FFFFFF]"
      />
    </section>
  );
}
