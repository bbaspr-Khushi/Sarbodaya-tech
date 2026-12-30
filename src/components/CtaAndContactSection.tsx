import { FormEvent, useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, LogIn, Mail, MapPin, Send } from 'lucide-react';
import {
  AUDIENCE_GROUPS,
  BLUEPRINT_LIMITS,
  LearnerGroupId,
  LevelId,
  TrainingMode,
} from '../data/platformContent';
import { useAuth } from '../contexts/AuthContext';
import { useCmsContent } from '../contexts/CmsContentContext';
import { useLanguage } from '../contexts/LanguageContext';
import { DEFAULT_CMS_SITE_SETTINGS } from '../lib/cms/cmsTypes';
import { AUDIENCE_EN_COPY } from '../i18n/translations';
import { ScrollReveal, SectionAtmosphere } from './motion/ScrollAtmosphere';

interface CtaAndContactSectionProps {
  onExploreCourses: () => void;
}

export function CtaAndContactSection({ onExploreCourses }: CtaAndContactSectionProps) {
  const { user, profile, inquiries, authBusy, signInWithGoogle, submitInquiry } = useAuth();
  const { levels, siteSettings } = useCmsContent();
  const { t, pick } = useLanguage();

  const ctaHeading =
    siteSettings.ctaHeading && siteSettings.ctaHeading !== DEFAULT_CMS_SITE_SETTINGS.ctaHeading
      ? siteSettings.ctaHeading
      : t('cta.heading');
  const ctaDescription =
    siteSettings.ctaDescription &&
    siteSettings.ctaDescription !== DEFAULT_CMS_SITE_SETTINGS.ctaDescription
      ? siteSettings.ctaDescription
      : t('cta.description');
  const trainingNote =
    siteSettings.trainingLocationNote &&
    siteSettings.trainingLocationNote !== DEFAULT_CMS_SITE_SETTINGS.trainingLocationNote
      ? siteSettings.trainingLocationNote
      : t('contact.formatValue');

  const [senderName, setSenderName] = useState('');
  const [audienceRole, setAudienceRole] = useState<LearnerGroupId>('students');
  const [interestedLevel, setInterestedLevel] = useState<LevelId>('basic');
  const [trainingMode, setTrainingMode] = useState<TrainingMode>('hybrid');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setSenderName((prev) => prev || profile.displayName);
      setAudienceRole(profile.learnerGroup);
      setInterestedLevel(profile.activeLevel);
    }
  }, [profile]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    if (!user) {
      setFormError(t('contact.errLogin'));
      return;
    }

    const cleanName = senderName.trim();
    const cleanMsg = message.trim();

    if (cleanName.length < BLUEPRINT_LIMITS.SENDER_NAME_MIN) {
      setFormError(t('contact.errName'));
      return;
    }
    if (cleanMsg.length < BLUEPRINT_LIMITS.MESSAGE_MIN) {
      setFormError(t('contact.errMessage'));
      return;
    }

    setSubmitting(true);
    try {
      await submitInquiry({
        senderName: cleanName,
        audienceRole,
        interestedLevel,
        trainingMode,
        message: cleanMsg,
      });
      setMessage('');
      setFormSuccess(t('contact.success'));
    } catch (err) {
      setFormError(
        err instanceof Error && !err.message.startsWith('{')
          ? err.message
          : t('contact.errGeneric')
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SectionAtmosphere
      id="contact"
      bgClassName="bg-gradient-to-b from-[#F0F4FA] via-[#E6EEF9] to-[#DCE6F6]"
      borderClassName="border-b-0"
      gridColor="rgba(30, 64, 175, 0.055)"
      orbPrimaryClass="bg-[#0EA5E9]/18"
      orbSecondaryClass="bg-[#4F46E5]/15"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10 sm:space-y-16">
        {/* Main Call to Action Block (Deep Navy + Subtle Glow) */}
        <ScrollReveal direction="scale">
        <div className="relative overflow-hidden p-6 sm:p-12 rounded-2xl sm:rounded-3xl bg-gradient-to-r from-[#080E1C] via-[#0D1B3E] to-[#1E2B6B] text-white shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-6 sm:gap-8">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-[#0EA5E9]/20 blur-[90px]"
          />
          <div className="relative z-10 space-y-2.5 sm:space-y-3 max-w-2xl">
            <p className="font-label-nepali text-sm sm:text-[15px] font-semibold text-[#7DD3FC]">{t('cta.kicker')}</p>
            <h2 className="font-display text-2xl sm:text-4xl font-bold text-white leading-tight">
              {ctaHeading}
            </h2>
            <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
              {ctaDescription}
            </p>
          </div>

          <button
            type="button"
            onClick={onExploreCourses}
            className="relative z-10 w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-7 py-3.5 min-h-[48px] sm:min-h-[52px] text-sm sm:text-base font-semibold text-white bg-gradient-to-r from-[#2563EB] to-[#0EA5E9] hover:from-[#1D4ED8] hover:to-[#0284C7] rounded-xl shadow-lg transition-all active:scale-[0.98] sm:whitespace-nowrap shrink-0 cursor-pointer leading-snug focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <span>{t('cta.button')}</span>
            <ArrowRight className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
        </ScrollReveal>

        {/* Contact & Training Inquiry Area */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-10 items-start">
          <ScrollReveal direction="left" className="lg:col-span-5 space-y-6">
            <div className="space-y-2.5">
              <p className="font-label-nepali text-sm sm:text-[15px] font-semibold text-[#2563EB]">{t('contact.kicker')}</p>
              <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#172033] leading-tight">
                {t('contact.heading')}
              </h3>
              <p className="text-base text-[#64748B] leading-relaxed">
                {t('contact.subtitle')}
              </p>
            </div>

            <div className="space-y-4 pt-2 text-sm text-[#172033]">
              <div className="flex items-start gap-3">
                <Mail className="w-5 h-5 text-[#2563EB] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-[#172033]">{t('contact.emailLabel')}</p>
                  <p className="text-[#64748B]">{siteSettings.contactEmail}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-[#0EA5E9] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-[#172033]">{t('contact.formatLabel')}</p>
                  <p className="text-[#64748B]">{trainingNote}</p>
                </div>
              </div>
            </div>

            {/* User's Saved Inquiries */}
            {user && inquiries.length > 0 && (
              <div className="pt-4 border-t border-[#E5EAF2] space-y-3">
                <p className="text-sm font-semibold text-[#172033] tabular-nums">
                  {t('contact.savedInquiries', { count: inquiries.length })}
                </p>
                <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                  {inquiries.map((inq) => {
                    const lvl = levels.find((l) => l.id === inq.interestedLevel);
                    return (
                      <div
                        key={inq.id}
                        className="p-3.5 rounded-xl bg-white border border-[#E5EAF2] text-xs space-y-1 shadow-xs"
                      >
                        <div className="flex items-center justify-between gap-2 text-[#2563EB] font-medium">
                          <span>
                            {lvl
                              ? pick(lvl.nepaliTitle.split('—')[0].trim(), lvl.englishTitle.split('–')[0].trim())
                              : inq.interestedLevel}{' '}
                            · {inq.trainingMode}
                          </span>
                          <span className="text-[#15803D] font-semibold">{t('common.sent')}</span>
                        </div>
                        <p className="text-[#334155] leading-relaxed">{inq.message}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </ScrollReveal>

          <ScrollReveal direction="right" delayMs={90} className="lg:col-span-7 p-6 sm:p-8 rounded-2xl bg-white/95 backdrop-blur-xs border border-[#C7D7EE] shadow-sm">
            {!user ? (
              <div className="py-8 text-center space-y-5">
                <h4 className="font-display text-xl font-bold text-[#172033]">
                  {t('contact.loginHeading')}
                </h4>
                <p className="text-sm sm:text-base text-[#64748B] max-w-md mx-auto leading-relaxed">
                  {t('contact.loginDesc')}
                </p>
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  disabled={authBusy}
                  className="inline-flex items-center gap-2.5 px-6 py-3 min-h-[46px] text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl transition-colors cursor-pointer disabled:opacity-60 leading-snug shadow-xs"
                >
                  <LogIn className="w-4 h-4" aria-hidden="true" />
                  <span>{authBusy ? t('common.processing') : t('nav.loginWithGoogle')}</span>
                </button>
              </div>
            ) : (
              <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block space-y-1.5">
                    <span className="text-sm font-medium text-[#172033]">{t('contact.nameLabel')}</span>
                    <input
                      type="text"
                      required
                      minLength={BLUEPRINT_LIMITS.SENDER_NAME_MIN}
                      maxLength={BLUEPRINT_LIMITS.SENDER_NAME_MAX}
                      value={senderName}
                      onChange={(e) => setSenderName(e.target.value)}
                      placeholder={t('contact.namePlaceholder')}
                      className="w-full px-3.5 py-2.5 min-h-[44px] text-base sm:text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] text-[#172033] placeholder:text-[#64748B]/70 focus:outline-none focus:border-[#2563EB] focus:bg-white"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-sm font-medium text-[#172033]">{t('contact.groupLabel')}</span>
                    <select
                      value={audienceRole}
                      onChange={(e) => setAudienceRole(e.target.value as LearnerGroupId)}
                      className="w-full px-3.5 py-2.5 min-h-[44px] text-base sm:text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] text-[#172033] focus:outline-none focus:border-[#2563EB] focus:bg-white"
                    >
                      {AUDIENCE_GROUPS.map((g) => (
                        <option key={g.id} value={g.id}>
                          {pick(g.nepaliName, AUDIENCE_EN_COPY[g.id].name)}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block space-y-1.5">
                    <span className="text-sm font-medium text-[#172033]">{t('contact.levelLabel')}</span>
                    <select
                      value={interestedLevel}
                      onChange={(e) => setInterestedLevel(e.target.value as LevelId)}
                      className="w-full px-3.5 py-2.5 min-h-[44px] text-base sm:text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] text-[#172033] focus:outline-none focus:border-[#2563EB] focus:bg-white"
                    >
                      {levels.map((l) => (
                        <option key={l.id} value={l.id}>
                          {pick(l.nepaliTitle, l.englishTitle)}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-sm font-medium text-[#172033]">{t('contact.modeLabel')}</span>
                    <select
                      value={trainingMode}
                      onChange={(e) => setTrainingMode(e.target.value as TrainingMode)}
                      className="w-full min-h-[44px] px-3.5 py-2.5 text-base sm:text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] text-[#172033] focus:outline-none focus:border-[#2563EB] focus:bg-white"
                    >
                      <option value="hybrid">{t('contact.modeHybrid')}</option>
                      <option value="online">{t('contact.modeOnline')}</option>
                      <option value="offline">{t('contact.modeOffline')}</option>
                    </select>
                  </label>
                </div>

                <label className="block space-y-1.5">
                  <span className="text-sm font-medium text-[#172033]">
                    {t('contact.messageLabel')}
                  </span>
                  <textarea
                    required
                    rows={4}
                    minLength={BLUEPRINT_LIMITS.MESSAGE_MIN}
                    maxLength={BLUEPRINT_LIMITS.MESSAGE_MAX}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder={t('contact.messagePlaceholder')}
                    className="w-full px-3.5 py-2.5 text-base sm:text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] text-[#172033] placeholder:text-[#64748B]/70 focus:outline-none focus:border-[#2563EB] focus:bg-white"
                  />
                  <span className="block text-xs text-[#64748B] text-right tabular-nums">
                    {message.length}/{BLUEPRINT_LIMITS.MESSAGE_MAX}
                  </span>
                </label>

                {formError && (
                  <p role="alert" className="text-sm font-medium text-[#DC2626]">
                    {formError}
                  </p>
                )}

                {formSuccess && (
                  <div className="flex items-center gap-2 text-sm font-medium text-[#15803D]">
                    <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{formSuccess}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[46px] text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl transition-colors cursor-pointer disabled:opacity-60 leading-snug shadow-xs"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                  <span>{submitting ? t('contact.sendingBtn') : t('contact.sendBtn')}</span>
                </button>
              </form>
            )}
          </ScrollReveal>
        </div>
      </div>
    </SectionAtmosphere>
  );
}
