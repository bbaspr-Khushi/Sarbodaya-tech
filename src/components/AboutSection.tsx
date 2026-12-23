import { useCmsContent } from '../contexts/CmsContentContext';
import { ResilientImage } from './ResilientImage';
import { ScrollReveal, SectionAtmosphere } from './motion/ScrollAtmosphere';

export function AboutSection() {
  const { siteSettings } = useCmsContent();

  return (
    <SectionAtmosphere
      id="about"
      bgClassName="bg-gradient-to-b from-[#E6EEF9] via-[#EAF1FB] to-[#EEF4FC]"
      borderClassName="border-b border-[#CBD9EC]/75"
      gridColor="rgba(37, 99, 235, 0.055)"
      orbPrimaryClass="bg-[#0EA5E9]/16"
      orbSecondaryClass="bg-[#6366F1]/14"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-14 items-stretch">
          <ScrollReveal direction="left" className="lg:col-span-5 flex">
            <div className="w-full aspect-[16/10] lg:aspect-auto rounded-2xl overflow-hidden border border-[#C6D8F0] bg-white/80 shadow-md">
              <ResilientImage
                src="/src/assets/images/about_practical_ai_1797523234458.jpg"
                alt="नोटबुक र डिजिटल ट्याब्लेटमार्फत व्यावहारिक AI सिकाइको वातावरण"
                fallbackTitle="Ai Sikau — सरल र व्यावहारिक दृष्टिकोण"
                loading="lazy"
                decoding="async"
                className="w-full h-full lg:min-h-[260px] object-cover"
              />
            </div>
          </ScrollReveal>

          <ScrollReveal direction="right" delayMs={90} className="lg:col-span-7 flex flex-col justify-center space-y-6">
            <div className="space-y-2.5">
              <p className="text-sm font-semibold text-[#2563EB]">प्लेटफर्मको परिचय</p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#172033] leading-tight">
                {siteSettings.aboutHeading}
              </h2>
            </div>

            <p className="text-base sm:text-lg text-[#334155] leading-relaxed">
              {siteSettings.aboutPrimaryText}
            </p>

            <p className="text-base text-[#64748B] leading-relaxed">
              {siteSettings.aboutSecondaryText}
            </p>

            <div className="pt-6 border-t border-[#C6D8F0]/80 grid grid-cols-1 sm:grid-cols-3 gap-6">
              <div>
                <p className="text-xs font-semibold text-[#0EA5E9] tabular-nums mb-1">01</p>
                <h3 className="font-display text-base font-semibold text-[#172033] mb-1">
                  सरल व्याख्या
                </h3>
                <p className="text-sm text-[#64748B] leading-relaxed">
                  नेपाली भाषामा स्पष्ट र बोझरहित अवधारणा।
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-[#2563EB] tabular-nums mb-1">02</p>
                <h3 className="font-display text-base font-semibold text-[#172033] mb-1">
                  प्रत्यक्ष प्रदर्शन
                </h3>
                <p className="text-sm text-[#64748B] leading-relaxed">
                  हरेक पाठमा वास्तविक AI Tools चलाएर देखाइने अभ्यास।
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-[#8B5CF6] tabular-nums mb-1">03</p>
                <h3 className="font-display text-base font-semibold text-[#172033] mb-1">
                  व्यावहारिक सिकाइ
                </h3>
                <p className="text-sm text-[#64748B] leading-relaxed">
                  दैनिक जीवन र पेशासँग जोडिएका वास्तविक कार्यशाला।
                </p>
              </div>
            </div>
          </ScrollReveal>
        </div>
      </div>
    </SectionAtmosphere>
  );
}
