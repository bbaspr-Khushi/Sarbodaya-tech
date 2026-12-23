import { useState } from 'react';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { SEO_FAQ_ITEMS } from '../data/seoData';
import { ScrollReveal, SectionAtmosphere } from './motion/ScrollAtmosphere';

interface FaqSectionProps {
  onExploreLevels?: () => void;
  onOpenVerify?: () => void;
  onOpenContact?: () => void;
  onOpenLegal?: (type: 'privacy' | 'terms') => void;
}

export function FaqSection({
  onExploreLevels,
  onOpenVerify,
  onOpenContact,
  onOpenLegal,
}: FaqSectionProps) {
  const [openId, setOpenId] = useState<string | null>(SEO_FAQ_ITEMS[0]?.id ?? null);

  const toggleItem = (id: string) => {
    setOpenId((prev) => (prev === id ? null : id));
  };

  return (
    <SectionAtmosphere
      id="faq"
      ariaLabelledBy="faq-heading"
      bgClassName="bg-gradient-to-b from-[#F2F6FD] via-[#EDF2F9] to-[#F0F4FA]"
      borderClassName="border-b border-[#CBD5E1]/75"
      gridColor="rgba(71, 85, 105, 0.045)"
      orbPrimaryClass="bg-[#60A5FA]/16"
      orbSecondaryClass="bg-[#94A3B8]/16"
    >
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <ScrollReveal className="max-w-2xl space-y-2 mb-8 sm:mb-12">
          <p className="text-sm font-semibold text-[#2563EB]">
            सामान्य प्रश्नहरू · Frequently Asked Questions
          </p>
          <h2
            id="faq-heading"
            className="font-display text-2xl sm:text-4xl font-bold text-[#172033] leading-tight text-balance"
          >
            Ai Sikau बारे अक्सर सोधिने प्रश्नहरू
          </h2>
          <p className="text-sm sm:text-base text-[#64748B] leading-relaxed">
            नेपाली भाषामा व्यावहारिक AI सिकाइ, तीन तहको पाठ्यक्रम, 5-Step विधि, प्रमाणपत्र जाँच र
            सम्पर्कसम्बन्धी स्पष्ट जानकारी।
          </p>
        </ScrollReveal>

        <ScrollReveal delayMs={80}>
        <div className="border-t border-[#CBD5E1]/80 divide-y divide-[#CBD5E1]/70 rounded-2xl bg-white/80 backdrop-blur-xs px-4 sm:px-7 border border-[#CBD5E1]/70 shadow-xs">
          {SEO_FAQ_ITEMS.map((item) => {
            const isOpen = openId === item.id;
            const panelId = `faq-panel-${item.id}`;
            const buttonId = `faq-btn-${item.id}`;

            return (
              <div key={item.id}>
                <h3>
                  <button
                    id={buttonId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => toggleItem(item.id)}
                    className="w-full py-5 text-left flex items-start justify-between gap-4 min-h-[48px] cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 rounded-lg"
                  >
                    <span className="space-y-0.5 pr-2">
                      <span className="block font-display text-base sm:text-lg font-semibold text-[#172033] group-hover:text-[#2563EB] transition-colors leading-snug">
                        {item.questionNe}
                      </span>
                      <span className="block text-xs sm:text-sm font-medium text-[#64748B]">
                        {item.questionEn}
                      </span>
                    </span>
                    <ChevronDown
                      className={`w-5 h-5 text-[#64748B] group-hover:text-[#2563EB] shrink-0 mt-1 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-[#2563EB]' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                </h3>

                {isOpen && (
                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={buttonId}
                    className="pb-5 pr-2 sm:pr-8 space-y-2.5 text-sm sm:text-base text-[#334155] leading-relaxed"
                  >
                    <p>{item.answerNe}</p>
                    <p className="text-sm text-[#475569]">{item.answerEn}</p>

                    {item.linkType === 'levels' && onExploreLevels && (
                      <button
                        type="button"
                        onClick={onExploreLevels}
                        className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-[#2563EB] hover:text-[#1D4ED8] transition-colors cursor-pointer min-h-[40px]"
                      >
                        <span>{item.linkLabel}</span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}

                    {item.linkType === 'verify' && onOpenVerify && (
                      <button
                        type="button"
                        onClick={onOpenVerify}
                        className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-[#2563EB] hover:text-[#1D4ED8] transition-colors cursor-pointer min-h-[40px]"
                      >
                        <span>{item.linkLabel}</span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}

                    {item.linkType === 'contact' && (
                      <div className="mt-1 flex flex-wrap items-center gap-x-5 gap-y-1">
                        {onOpenContact && (
                          <button
                            type="button"
                            onClick={onOpenContact}
                            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2563EB] hover:text-[#1D4ED8] transition-colors cursor-pointer min-h-[40px]"
                          >
                            <span>{item.linkLabel}</span>
                            <ArrowRight className="w-4 h-4" aria-hidden="true" />
                          </button>
                        )}
                        {onOpenLegal && (
                          <button
                            type="button"
                            onClick={() => onOpenLegal('privacy')}
                            className="inline-flex items-center gap-1 text-sm font-medium text-[#475569] hover:text-[#2563EB] underline underline-offset-4 transition-colors cursor-pointer min-h-[40px]"
                          >
                            Privacy Policy
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        </ScrollReveal>
      </div>
    </SectionAtmosphere>
  );
}
