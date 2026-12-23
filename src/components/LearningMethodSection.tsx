import {
  BookOpenCheck,
  Eye,
  Laptop,
  PenTool,
  Rocket,
} from 'lucide-react';
import { LEARNING_METHOD_STEPS, MethodStepId } from '../data/platformContent';
import { ScrollReveal, SectionAtmosphere } from './motion/ScrollAtmosphere';

const STEP_ICONS: Record<MethodStepId, typeof BookOpenCheck> = {
  learn: BookOpenCheck,
  watch: Eye,
  practice: PenTool,
  test: Laptop,
  apply: Rocket,
};

const STEP_ACCENTS: Record<MethodStepId, { iconBg: string; iconText: string; border: string }> = {
  learn: { iconBg: 'bg-[#EFF6FF]', iconText: 'text-[#2563EB]', border: 'border-[#BFDBFE]' },
  watch: { iconBg: 'bg-[#F0F9FF]', iconText: 'text-[#0284C7]', border: 'border-[#BAE6FD]' },
  practice: { iconBg: 'bg-[#EEF2FF]', iconText: 'text-[#4F46E5]', border: 'border-[#C7D2FE]' },
  test: { iconBg: 'bg-[#F5F3FF]', iconText: 'text-[#7C3AED]', border: 'border-[#DDD6FE]' },
  apply: { iconBg: 'bg-[#ECFDF5]', iconText: 'text-[#059669]', border: 'border-[#A7F3D0]' },
};

export function LearningMethodSection() {
  return (
    <SectionAtmosphere
      className="py-12 sm:py-20"
      bgClassName="bg-gradient-to-b from-[#F0FAF9] via-[#F1F5FF] to-[#F5F2FF]"
      borderClassName="border-b border-[#D6D3F5]/75"
      gridColor="rgba(79, 70, 229, 0.055)"
      gridSizePx={36}
      orbPrimaryClass="bg-[#2563EB]/15"
      orbSecondaryClass="bg-[#8B5CF6]/16"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8 sm:space-y-12">
        <ScrollReveal className="text-center max-w-3xl mx-auto space-y-3">
          <p className="text-sm font-semibold text-[#2563EB]">सिकाइको संरचना · 5-Step Practice</p>
          <h2 className="font-display text-2xl sm:text-4xl font-bold text-[#172033] leading-tight">
            सिकाइको ५-चरण विधि
          </h2>
          <p className="text-sm sm:text-base text-[#64748B] leading-relaxed">
            <strong className="text-[#172033]">Learn → Watch → Practice → Test → Apply</strong>{' '}
            चरणहरू मार्फत Ai Sikau को व्यावहारिक सिकाइ यात्रा सहज रूपमा पूरा गर्नुहोस्।
          </p>
        </ScrollReveal>

        {/* Simple Clean 5-Step Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 sm:gap-6">
          {LEARNING_METHOD_STEPS.map((step, idx) => {
            const Icon = STEP_ICONS[step.id];
            const accent = STEP_ACCENTS[step.id];
            return (
              <ScrollReveal key={step.id} delayMs={idx * 70} className="flex">
              <div
                className="w-full bg-white/95 backdrop-blur-xs rounded-2xl border border-[#D4DAEF] p-5 sm:p-6 space-y-4 shadow-xs flex flex-col justify-between transition-all hover:border-[#4F46E5]/45 hover:shadow-md hover:-translate-y-0.5"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className={`w-12 h-12 rounded-xl border flex items-center justify-center ${accent.iconBg} ${accent.border}`}>
                      <Icon className={`w-6 h-6 ${accent.iconText}`} aria-hidden="true" />
                    </div>
                    <span className="text-xs font-bold text-[#64748B] bg-[#F7F9FC] px-2.5 py-1 rounded-lg tabular-nums border border-[#E5EAF2]">
                      {step.order}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <h3 className="font-display text-lg font-bold text-[#172033] flex items-center gap-2">
                      <span>{step.englishLabel}</span>
                      <span className="text-xs font-semibold text-[#2563EB]">· {step.nepaliLabel}</span>
                    </h3>
                    <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
                      {step.description}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#E5EAF2] text-[11px] font-medium text-[#64748B] flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#2563EB]" aria-hidden="true" />
                  <span>{step.modeDetail}</span>
                </div>
              </div>
              </ScrollReveal>
            );
          })}
        </div>
      </div>
    </SectionAtmosphere>
  );
}
