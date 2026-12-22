import { ArrowRight, Award, ShieldCheck } from 'lucide-react';
import { WHY_AI_SIKAU_PILLARS } from '../data/platformContent';

interface WhyAiSikauSectionProps {
  onOpenCertificate?: () => void;
  onOpenVerify?: () => void;
}

export function WhyAiSikauSection({ onOpenCertificate, onOpenVerify }: WhyAiSikauSectionProps) {
  return (
    <section className="py-16 sm:py-24 border-b border-[#E5EAF2] bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
        <div>
          <div className="max-w-2xl space-y-2.5 mb-12">
            <p className="text-sm font-semibold text-[#2563EB]">हाम्रो प्रतिबद्धता</p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#172033] leading-tight">
              किन Ai Sikau नै रोज्ने?
            </h2>
            <p className="text-base sm:text-lg text-[#64748B] leading-relaxed">
              नेपाली परिवेश, भाषा र वास्तविक आवश्यकतालाई केन्द्रमा राखेर तयार पारिएको सिकाइ अनुभव।
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {WHY_AI_SIKAU_PILLARS.map((pillar, index) => (
              <div
                key={pillar.id}
                className={`p-6 sm:p-7 rounded-2xl border transition-colors ${
                  pillar.featured
                    ? 'bg-[#EFF6FF] border-[#2563EB]/30 shadow-xs'
                    : 'bg-[#F7F9FC] border-[#E5EAF2] hover:border-[#2563EB]/30'
                }`}
              >
                <div className="flex items-center justify-between gap-3 mb-4">
                  <span className="text-xs font-semibold text-[#2563EB] tabular-nums">
                    ०{index + 1} · {pillar.subtitle}
                  </span>
                </div>
                <h3 className="font-display text-xl font-semibold text-[#172033] mb-2.5 leading-snug">
                  {pillar.title}
                </h3>
                <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
                  {pillar.description}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Certificate Showcase Band */}
        <div className="rounded-2xl border border-[#E5EAF2] bg-gradient-to-br from-[#F7F9FC] via-white to-[#EFF6FF] p-7 sm:p-10 shadow-xs">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-3">
              <p className="text-sm font-semibold text-[#8B5CF6] inline-flex items-center gap-2">
                <Award className="w-4 h-4" aria-hidden="true" />
                आधिकारिक प्रमाणपत्र (Verified Certificate)
              </p>
              <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#172033] leading-tight">
                प्रत्येक तह पूरा गरेपछि QR प्रमाणित प्रमाणपत्र प्राप्त गर्नुहोस्
              </h3>
              <p className="text-sm sm:text-base text-[#475569] leading-relaxed max-w-2xl">
                Basic, Intermediate र Advanced / Master तीनवटै तहमा ६०% वा सोभन्दा बढी अङ्क प्राप्त
                गरेपछि Sarbodaya Tech – Ai Sikau द्वारा जारी आधिकारिक डिजिटल प्रमाणपत्र डाउनलोड वा
                प्रिन्ट गर्न सक्नुहुन्छ।
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                {onOpenCertificate && (
                  <button
                    type="button"
                    onClick={onOpenCertificate}
                    className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    <span>प्रमाणपत्र पोर्टल खोल्नुहोस्</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
                {onOpenVerify && (
                  <button
                    type="button"
                    onClick={onOpenVerify}
                    className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-white hover:bg-[#F7F9FC] border border-[#E5EAF2] text-[#172033] text-sm font-semibold transition-colors cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4 text-[#0EA5E9]" aria-hidden="true" />
                    <span>प्रमाणपत्र जाँच गर्नुहोस्</span>
                  </button>
                )}
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-2xl bg-white border border-[#E5EAF2] p-6 shadow-md text-center space-y-2.5">
                <div className="mx-auto w-12 h-12 rounded-2xl bg-gradient-to-br from-[#2563EB] via-[#0EA5E9] to-[#8B5CF6] text-white flex items-center justify-center shadow-sm">
                  <Award className="w-6 h-6" aria-hidden="true" />
                </div>
                <p className="font-display text-xs font-semibold text-[#2563EB] tracking-wider">
                  SARBODAYA TECH · AI SIKAU
                </p>
                <p className="font-display text-xl font-bold text-[#172033]">
                  Certificate of Completion
                </p>
                <p className="text-xs text-[#64748B]">
                  Basic · Intermediate · Advanced / Master
                </p>
                <div className="pt-3 border-t border-[#E5EAF2] flex items-center justify-between text-[11px] text-[#64748B]">
                  <span>QR Verifiable ID</span>
                  <span className="font-semibold text-[#15803D]">Official Seal</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
