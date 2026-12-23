import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FileCheck2,
  GraduationCap,
  Layers,
  Presentation,
  Video,
  Workflow,
} from 'lucide-react';
import { LevelId } from '../data/platformContent';
import { useAuth } from '../contexts/AuthContext';
import { useCmsContent } from '../contexts/CmsContentContext';
import { LEVEL_ACCENT_META, REDESIGN_ASSETS } from '../lib/visualAssets';
import { ResilientImage } from './ResilientImage';
import { ScrollReveal, SectionAtmosphere } from './motion/ScrollAtmosphere';

interface LearningLevelsSectionProps {
  onSelectLevel: (levelId: LevelId) => void;
}

const HIGHLIGHT_ICONS = {
  notebook: BookOpen,
  slides: Presentation,
  video: Video,
  assessment: FileCheck2,
  automation: Workflow,
};

export function LearningLevelsSection({ onSelectLevel }: LearningLevelsSectionProps) {
  const { enrollments } = useAuth();
  const { levels } = useCmsContent();

  return (
    <SectionAtmosphere
      id="courses"
      bgClassName="bg-gradient-to-b from-[#EEF4FC] via-[#EAF3FF] to-[#EEF0FF]"
      borderClassName="border-b border-[#C9D5F2]/75"
      gridColor="rgba(37, 99, 235, 0.05)"
      orbPrimaryClass="bg-[#0EA5E9]/18"
      orbSecondaryClass="bg-[#8B5CF6]/16"
      orbTertiaryClass="bg-[#2563EB]/12"
    >
      <div id="levels" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <ScrollReveal className="flex flex-col md:flex-row md:items-end justify-between gap-3 sm:gap-4 mb-7 sm:mb-12">
          <div className="max-w-2xl space-y-2">
            <p className="text-sm font-semibold text-[#2563EB]">Our AI Courses · संरचित सिकाइ यात्रा</p>
            <h2 className="font-display text-2xl sm:text-4xl font-bold text-[#172033] leading-tight">
              तीन सिकाइ तहहरू (Learning Levels)
            </h2>
            <p className="text-sm sm:text-lg text-[#64748B] leading-relaxed">
              आफ्नो वर्तमान ज्ञान र आवश्यकताअनुसार आधारभूत साक्षरतादेखि शिक्षण तथा शैक्षिक
              Automation सम्मको उपयुक्त तह छनोट गर्नुहोस्।
            </p>
          </div>
          <p className="font-display text-sm font-semibold text-[#64748B] whitespace-nowrap">
            Learn · Practice · Grow
          </p>
        </ScrollReveal>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 sm:gap-7">
          {levels.map((level, idx) => {
            const cardImageSrc = level.imagePath.startsWith('https://')
              ? level.imagePath
              : REDESIGN_ASSETS.levelCardImage[level.id];
            const enrollment = enrollments[level.id];
            const completedCount = enrollment?.completedSteps.length ?? 0;
            const progressPct = Math.min(100, Math.round((completedCount / 5) * 100));
            const accent = LEVEL_ACCENT_META[level.id];
            const isStarted = Boolean(enrollment && completedCount > 0);
            const actionText = isStarted ? 'Continue Learning' : 'Start Learning';

            return (
              <ScrollReveal
                key={level.id}
                delayMs={idx * 90}
                className="flex"
              >
                <article
                  className={`group flex flex-col w-full rounded-2xl border border-[#CBD9EC] ${accent.borderHover} bg-white/95 backdrop-blur-xs overflow-hidden shadow-sm transition-all duration-200 hover:shadow-lg hover:-translate-y-0.5`}
                >
                <button
                  type="button"
                  onClick={() => onSelectLevel(level.id)}
                  className={`text-left flex flex-col flex-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 ${accent.ringColor}`}
                >
                  <div className="relative aspect-[16/10] sm:aspect-[4/3] w-full overflow-hidden bg-[#0D1B3E] border-b border-[#E5EAF2]">
                    <ResilientImage
                      src={cardImageSrc}
                      alt={level.imageAlt}
                      fallbackTitle={level.englishTitle}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>

                  <div className="p-4 sm:p-7 flex flex-col flex-1 justify-between space-y-4 sm:space-y-5">
                    <div className="space-y-2.5 sm:space-y-3">
                      <div className="flex items-center justify-between gap-2 text-xs font-semibold tabular-nums">
                        <span className={accent.pillText}>
                          {accent.badgeLabel} · {level.code}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[#64748B] font-medium">
                          <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                          {level.modules.length} Modules
                        </span>
                      </div>

                      <h3 className="font-display text-lg sm:text-xl font-bold text-[#172033] leading-snug">
                        {level.englishTitle}
                      </h3>
                      <p className={`text-sm font-semibold ${accent.pillText}`}>
                        {level.nepaliTitle}
                      </p>

                      {level.audienceNote && (
                        <div
                          className={`flex items-start gap-2 text-xs font-medium text-[#172033] sm:rounded-xl sm:border sm:border-[#E5EAF2] sm:px-3 py-1 sm:py-2 leading-snug ${accent.surfaceTint} rounded-lg px-2.5 sm:bg-opacity-100`}
                        >
                          <GraduationCap
                            className={`w-4 h-4 ${accent.pillText} shrink-0 mt-0.5`}
                            aria-hidden="true"
                          />
                          <span>{level.audienceNote}</span>
                        </div>
                      )}

                      <p className="text-sm text-[#475569] leading-relaxed">
                        {level.shortDescription}
                      </p>

                      {level.highlights && level.highlights.length > 0 && (
                        <div className="pt-2 grid grid-cols-1 min-[380px]:grid-cols-2 gap-x-3 gap-y-2 text-xs text-[#64748B]">
                          {level.highlights.map((item) => {
                            const Icon = HIGHLIGHT_ICONS[item.icon];
                            return (
                              <div key={item.label} className="flex items-center gap-2 min-w-0">
                                <Icon
                                  className={`w-3.5 h-3.5 ${accent.pillText} shrink-0`}
                                  aria-hidden="true"
                                />
                                <span className="leading-snug py-0.5">{item.label}</span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div className="pt-4 border-t border-[#E5EAF2] space-y-4">
                      {enrollment && (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#15803D] tabular-nums">
                            <span className="inline-flex items-center gap-1.5">
                              <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0" aria-hidden="true" />
                              {enrollment.status === 'completed'
                                ? 'सम्पन्न'
                                : enrollment.status === 'in_progress'
                                  ? 'अध्ययनरत'
                                  : 'भर्ना भएको'}
                            </span>
                            <span>{completedCount}/5 चरण</span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-[#E5EAF2] overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${accent.barColor}`}
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>
                        </div>
                      )}

                      <div
                        className={`w-full inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[44px] rounded-xl text-sm font-semibold text-white ${accent.buttonBg} ${accent.buttonHover} transition-colors shadow-xs`}
                      >
                        <span>{actionText}</span>
                        <ArrowRight
                          className="w-4 h-4 transition-transform group-hover:translate-x-1"
                          aria-hidden="true"
                        />
                      </div>
                    </div>
                  </div>
                </button>
                </article>
              </ScrollReveal>
            );
          })}
        </div>
      </div>
    </SectionAtmosphere>
  );
}
