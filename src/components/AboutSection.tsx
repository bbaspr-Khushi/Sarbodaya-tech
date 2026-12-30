import { useCmsContent } from '../contexts/CmsContentContext';
import { useLanguage } from '../contexts/LanguageContext';
import { DEFAULT_CMS_SITE_SETTINGS } from '../lib/cms/cmsTypes';
import { ResilientImage } from './ResilientImage';
import { ScrollReveal, SectionAtmosphere } from './motion/ScrollAtmosphere';

export function AboutSection() {
  const { siteSettings } = useCmsContent();
  const { t } = useLanguage();

  const heading =
    siteSettings.aboutHeading &&
    siteSettings.aboutHeading !== DEFAULT_CMS_SITE_SETTINGS.aboutHeading
      ? siteSettings.aboutHeading
      : t('about.heading');
  const primaryText =
    siteSettings.aboutPrimaryText &&
    siteSettings.aboutPrimaryText !== DEFAULT_CMS_SITE_SETTINGS.aboutPrimaryText
      ? siteSettings.aboutPrimaryText
      : t('about.primary');
  const secondaryText =
    siteSettings.aboutSecondaryText &&
    siteSettings.aboutSecondaryText !== DEFAULT_CMS_SITE_SETTINGS.aboutSecondaryText
      ? siteSettings.aboutSecondaryText
      : t('about.secondary');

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
                alt={t('about.imgAlt')}
                fallbackTitle={t('about.imgFallback')}
                loading="lazy"
                decoding="async"
                className="w-full h-full lg:min-h-[260px] object-cover"
              />
            </div>
          </ScrollReveal>

          <ScrollReveal direction="right" delayMs={90} className="lg:col-span-7 flex flex-col justify-center space-y-6">
            <div className="space-y-2.5">
              <p className="font-label-nepali text-sm sm:text-[15px] font-semibold text-[#2563EB]">{t('about.kicker')}</p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#172033] leading-tight">
                {heading}
              </h2>
            </div>

            <p className="text-base sm:text-lg text-[#334155] leading-relaxed">
              {primaryText}
            </p>

            <p className="text-base text-[#64748B] leading-relaxed">
              {secondaryText}
            </p>

            <div className="pt-6 border-t border-[#C6D8F0]/80 grid grid-cols-1 sm:grid-cols-3 gap-6">
              <div>
                <p className="text-xs font-semibold text-[#0EA5E9] tabular-nums mb-1">01</p>
                <h3 className="font-display text-base font-semibold text-[#172033] mb-1">
                  {t('about.p1Title')}
                </h3>
                <p className="text-sm text-[#64748B] leading-relaxed">
                  {t('about.p1Body')}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-[#2563EB] tabular-nums mb-1">02</p>
                <h3 className="font-display text-base font-semibold text-[#172033] mb-1">
                  {t('about.p2Title')}
                </h3>
                <p className="text-sm text-[#64748B] leading-relaxed">
                  {t('about.p2Body')}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-[#8B5CF6] tabular-nums mb-1">03</p>
                <h3 className="font-display text-base font-semibold text-[#172033] mb-1">
                  {t('about.p3Title')}
                </h3>
                <p className="text-sm text-[#64748B] leading-relaxed">
                  {t('about.p3Body')}
                </p>
              </div>
            </div>
          </ScrollReveal>
        </div>
      </div>
    </SectionAtmosphere>
  );
}
