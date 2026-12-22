import { KeyboardEvent, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  Eye,
  Laptop,
  PenTool,
  Rocket,
  RotateCcw,
} from 'lucide-react';
import { LEARNING_METHOD_STEPS, MethodStepId } from '../data/platformContent';

const STEP_ICONS: Record<MethodStepId, typeof BookOpenCheck> = {
  learn: BookOpenCheck,
  watch: Eye,
  practice: PenTool,
  test: Laptop,
  apply: Rocket,
};

const STEP_ACCENTS: Record<MethodStepId, { iconBg: string; iconText: string; bar: string }> = {
  learn: { iconBg: 'bg-[#EFF6FF] border-[#BFDBFE]', iconText: 'text-[#2563EB]', bar: 'bg-[#2563EB]' },
  watch: { iconBg: 'bg-[#F0F9FF] border-[#BAE6FD]', iconText: 'text-[#0284C7]', bar: 'bg-[#0EA5E9]' },
  practice: { iconBg: 'bg-[#EEF2FF] border-[#C7D2FE]', iconText: 'text-[#4F46E5]', bar: 'bg-[#4F46E5]' },
  test: { iconBg: 'bg-[#F5F3FF] border-[#DDD6FE]', iconText: 'text-[#7C3AED]', bar: 'bg-[#8B5CF6]' },
  apply: { iconBg: 'bg-[#ECFDF5] border-[#A7F3D0]', iconText: 'text-[#059669]', bar: 'bg-[#10B981]' },
};

export function LearningMethodSection() {
  const [activeIndex, setActiveIndex] = useState(0);
  const totalSteps = LEARNING_METHOD_STEPS.length;
  const activeStep = LEARNING_METHOD_STEPS[activeIndex] ?? LEARNING_METHOD_STEPS[0];
  const ActiveIcon = STEP_ICONS[activeStep.id];
  const accent = STEP_ACCENTS[activeStep.id];
  const isFirst = activeIndex === 0;
  const isLast = activeIndex === totalSteps - 1;
  const progressPercent = ((activeIndex + 1) / totalSteps) * 100;

  const handlePrev = () => {
    setActiveIndex((prev) => Math.max(0, prev - 1));
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev < totalSteps - 1 ? prev + 1 : 0));
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      if (activeIndex > 0) setActiveIndex(activeIndex - 1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (activeIndex < totalSteps - 1) setActiveIndex(activeIndex + 1);
    }
  };

  return (
    <section className="py-12 sm:py-24 border-b border-[#E5EAF2] bg-[#F7F9FC]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-7 sm:space-y-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-8 items-end">
          <div className="lg:col-span-7 space-y-2">
            <p className="text-sm font-semibold text-[#2563EB]">सिकाइको संरचना · 5-Step Practice</p>
            <h2 className="font-display text-2xl sm:text-4xl font-bold text-[#172033] leading-tight">
              सिकाइको व्यावहारिक विधि
            </h2>
            <p className="text-sm sm:text-lg text-[#64748B] leading-relaxed">
              <strong className="text-[#172033]">Learn → Watch → Practice → Test → Apply</strong>{' '}
              चरणहरूलाई एक–एक गरी हेर्नुहोस् र Ai Sikau को व्यावहारिक सिकाइ यात्रा बुझ्नुहोस्।
            </p>
          </div>

          <div className="lg:col-span-5 p-4 sm:p-5 rounded-2xl bg-white border border-[#E5EAF2] text-sm text-[#475569] leading-relaxed shadow-xs">
            <span className="font-display font-semibold text-[#172033] block mb-1">
              Online + Offline समन्वय
            </span>
            घरमै बसेर डिजिटल पाठ र डेमो हेर्नुहोस्, अनि विद्यालय, समुदाय वा कार्यशालामा प्रशिक्षकको
            प्रत्यक्ष मार्गदर्शनमा अभ्यास पूरा गर्नुहोस्।
          </div>
        </div>

        {/* Focused One-Step-at-a-Time Interactive Carousel */}
        <div
          role="region"
          aria-roledescription="carousel"
          aria-label="5-Step Practice चरणबद्ध मार्गदर्शिका"
          onKeyDown={handleKeyDown}
          className="max-w-4xl mx-auto rounded-2xl sm:rounded-3xl bg-white border border-[#E5EAF2] shadow-sm overflow-hidden"
        >
          {/* Progress Header Bar */}
          <div className="px-4 sm:px-8 pt-4 sm:pt-6 pb-3 sm:pb-4 space-y-2.5 border-b border-[#E5EAF2] bg-[#F7F9FC]/60">
            <div className="flex items-center justify-between gap-4 text-xs sm:text-sm font-semibold tabular-nums">
              <span className="text-[#2563EB]">
                चरण {activeStep.order} / ०५ · {activeStep.englishLabel}
              </span>
              <span className="text-[#64748B]">
                {Math.round(progressPercent)}% यात्रा
              </span>
            </div>
            <div
              role="progressbar"
              aria-valuenow={activeIndex + 1}
              aria-valuemin={1}
              aria-valuemax={totalSteps}
              aria-label="5-Step Practice प्रगति"
              className="h-2 w-full rounded-full bg-[#E5EAF2] overflow-hidden"
            >
              <div
                className={`h-full rounded-full transition-all duration-300 ${accent.bar}`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          {/* Single Active Step Content Stage */}
          <div
            key={activeStep.id}
            aria-live="polite"
            className="px-4 sm:px-10 py-6 sm:py-10 min-h-[200px] sm:min-h-[220px] flex flex-col justify-center step-fade-in"
          >
            <div className="flex flex-col sm:flex-row sm:items-start gap-4 sm:gap-6">
              <div
                className={`w-12 h-12 sm:w-16 sm:h-16 rounded-2xl border flex items-center justify-center shrink-0 ${accent.iconBg}`}
              >
                <ActiveIcon className={`w-6 h-6 sm:w-8 sm:h-8 ${accent.iconText}`} aria-hidden="true" />
              </div>

              <div className="space-y-2 sm:space-y-3 flex-1 min-w-0">
                <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                  <h3 className="font-display text-xl sm:text-3xl font-bold text-[#172033]">
                    {activeStep.order}. {activeStep.englishLabel}
                  </h3>
                  <span className="text-sm sm:text-lg font-semibold text-[#2563EB]">
                    {activeStep.nepaliLabel}
                  </span>
                </div>

                <p className="text-sm sm:text-lg text-[#334155] leading-relaxed max-w-2xl">
                  {activeStep.description}
                </p>

                <div className="pt-1 sm:pt-2 flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs sm:text-sm text-[#64748B]">
                  <span className="font-medium text-[#172033]">प्रशिक्षण माध्यम:</span>
                  <span>{activeStep.modeDetail}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Manual Previous / Clickable Dots / Next Controls */}
          <div className="px-4 sm:px-8 py-3.5 sm:py-4 border-t border-[#E5EAF2] bg-[#F7F9FC]/60 flex flex-wrap items-center justify-between gap-2.5 sm:gap-4">
            <button
              type="button"
              onClick={handlePrev}
              disabled={isFirst}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl border border-[#E5EAF2] bg-white hover:bg-[#F1F5FB] text-sm font-semibold text-[#172033] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>अघिल्लो चरण</span>
            </button>

            <div className="flex items-center justify-center gap-0.5 order-first w-full sm:order-none sm:w-auto" role="tablist" aria-label="सिकाइ चरण चयन">
              {LEARNING_METHOD_STEPS.map((step, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={step.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-current={isActive ? 'step' : undefined}
                    aria-label={`चरण ${idx + 1}: ${step.englishLabel} (${step.nepaliLabel})`}
                    onClick={() => setActiveIndex(idx)}
                    className="inline-flex items-center justify-center min-h-[44px] min-w-[40px] px-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-full"
                  >
                    <span
                      className={`block h-2.5 rounded-full transition-all duration-200 ${
                        isActive
                          ? `w-8 ${accent.bar}`
                          : 'w-2.5 bg-[#CBD5E1] hover:bg-[#93C5FD]'
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-sm font-semibold text-white transition-colors cursor-pointer shadow-xs whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
            >
              {isLast ? (
                <>
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  <span>पुनः सुरु</span>
                </>
              ) : (
                <>
                  <span>अर्को चरण</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
