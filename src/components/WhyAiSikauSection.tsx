import { ArrowRight, Award, ShieldCheck } from 'lucide-react';
import { WHY_AI_SIKAU_PILLARS } from '../data/platformContent';
import { AiBrandMark } from './AiBrandMark';
import { ScrollReveal, SectionAtmosphere } from './motion/ScrollAtmosphere';

interface WhyAiSikauSectionProps {
  onOpenCertificate?: () => void;
  onOpenVerify?: () => void;
}

export function WhyAiSikauSection({ onOpenCertificate, onOpenVerify }: WhyAiSikauSectionProps) {
  return (
    <SectionAtmosphere
      bgClassName="bg-gradient-to-b from-[#F5F2FF] via-[#EAF1FC] to-[#F2F6FD]"
      borderClassName="border-b border-[#C6D5EE]/80"
      gridColor="rgba(37, 99, 235, 0.05)"
      orbPrimaryClass="bg-[#2563EB]/16"
      orbSecondaryClass="bg-[#7C3AED]/14"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10 sm:space-y-14">
        <div>
          <ScrollReveal className="max-w-2xl space-y-2 mb-7 sm:mb-12">
            <p className="text-sm font-semibold text-[#2563EB]">हाम्रो प्रतिबद्धता</p>
            <h2 className="font-display text-2xl sm:text-4xl font-bold text-[#172033] leading-tight">
              किन Ai Sikau नै रोज्ने?
            </h2>
            <p className="text-sm sm:text-lg text-[#64748B] leading-relaxed">
              नेपाली परिवेश, भाषा र वास्तविक आवश्यकतालाई केन्द्रमा राखेर तयार पारिएको सिकाइ अनुभव।
            </p>
          </ScrollReveal>

          <ScrollReveal delayMs={80}>
          <div className="rounded-2xl border border-[#CBD9EC] bg-white/85 divide-y divide-[#D7E3F3] md:rounded-none md:border-0 md:bg-transparent md:divide-y-0 md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-6 overflow-hidden">
            {WHY_AI_SIKAU_PILLARS.map((pillar, index) => (
              <div
                key={pillar.id}
                className={`p-5 sm:p-6 md:p-7 md:rounded-2xl md:border transition-colors ${
                  pillar.featured
                    ? 'bg-gradient-to-br from-[#DCEBFF] to-[#EDF4FF] md:border-[#2563EB]/30 md:shadow-xs'
                    : 'bg-white/88 md:bg-white/90 md:border-[#CBD9EC] md:hover:border-[#0EA5E9]/50 md:shadow-xs'
                }`}
              >
                <div className="flex items-center justify-between gap-3 mb-2 md:mb-4">
                  <span className="text-xs font-semibold text-[#2563EB] tabular-nums">
                    ०{index + 1} · {pillar.subtitle}
                  </span>
                </div>
                <h3 className="font-display text-lg md:text-xl font-semibold text-[#172033] mb-1.5 md:mb-2.5 leading-snug">
                  {pillar.title}
                </h3>
                <p className="text-sm md:text-base text-[#475569] leading-relaxed">
                  {pillar.description}
                </p>
              </div>
            ))}
          </div>
          </ScrollReveal>
        </div>

        {/* Certificate Showcase Band */}
        <ScrollReveal direction="scale" delayMs={100}>
        <div className="rounded-2xl border border-[#C6D6EC] bg-gradient-to-br from-[#E2ECFB]/95 via-white/95 to-[#E6E3FA]/95 backdrop-blur-xs p-5 sm:p-10 shadow-sm">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-center">
            <div className="lg:col-span-7 space-y-3">
              <p className="text-sm font-semibold text-[#8B5CF6] inline-flex items-center gap-2">
                <Award className="w-4 h-4" aria-hidden="true" />
                आधिकारिक प्रमाणपत्र (Verified Certificate)
              </p>
              <h3 className="font-display text-xl sm:text-3xl font-bold text-[#172033] leading-tight">
                प्रत्येक तह पूरा गरेपछि QR प्रमाणित प्रमाणपत्र प्राप्त गर्नुहोस्
              </h3>
              <p className="text-sm sm:text-base text-[#475569] leading-relaxed max-w-2xl">
                Basic, Intermediate र Advanced / Master तीनवटै तहमा ६०% वा सोभन्दा बढी अङ्क प्राप्त
                गरेपछि Sarbodaya Tech – Ai Sikau द्वारा जारी आधिकारिक डिजिटल प्रमाणपत्र डाउनलोड वा
                प्रिन्ट गर्न सक्नुहुन्छ।
              </p>
              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3 pt-2">
                {onOpenCertificate && (
                  <button
                    type="button"
                    onClick={onOpenCertificate}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors cursor-pointer active:scale-[0.98]"
                  >
                    <span>प्रमाणपत्र पोर्टल खोल्नुहोस्</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
                {onOpenVerify && (
                  <button
                    type="button"
                    onClick={onOpenVerify}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] rounded-xl bg-white hover:bg-[#F7F9FC] border border-[#E5EAF2] text-[#172033] text-sm font-semibold transition-colors cursor-pointer active:scale-[0.98]"
                  >
                    <ShieldCheck className="w-4 h-4 text-[#0EA5E9]" aria-hidden="true" />
                    <span>प्रमाणपत्र जाँच गर्नुहोस्</span>
                  </button>
                )}
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-2xl bg-white border border-[#E5EAF2] p-5 sm:p-6 shadow-md text-center space-y-2">
                <div className="mx-auto flex items-center justify-center py-1">
                  <AiBrandMark surface="light" className="h-9 w-auto" />
                </div>
                <p className="font-display text-xs font-semibold text-[#0D1B3E] tracking-wider">
                  SARBODAYA TECH · AI SIKAU
                </p>
                <p className="font-display text-lg sm:text-xl font-bold text-[#172033]">
                  Certificate of Completion
                </p>
                <p className="text-xs text-[#64748B]">
                  Basic · Intermediate · Advanced / Master
                </p>
                <div className="pt-3 border-t border-[#E5EAF2] flex items-center justify-between text-xs text-[#64748B]">
                  <span>QR Verifiable ID</span>
                  <span className="font-semibold text-[#15803D]">Official Seal</span>
                </div>
              </div>
            </div>
          </div>
        </div>
        </ScrollReveal>
      </div>
    </SectionAtmosphere>
  );
}
