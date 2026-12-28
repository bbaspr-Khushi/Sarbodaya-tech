import { useEffect, useState } from 'react';
import { AlertTriangle, Megaphone, RefreshCw, RotateCcw, Save, Sliders } from 'lucide-react';
import { useCmsContent } from '../../contexts/CmsContentContext';
import {
  CmsSiteSettings,
  DEFAULT_CMS_SITE_SETTINGS,
  mergeSiteSettingsWithCms,
} from '../../lib/cms/cmsTypes';
import { resetCmsSiteSettings, saveCmsSiteSettings } from '../../lib/cms/cmsFirestore';

interface AdminSiteSettingsTabProps {
  uid: string;
}

export function AdminSiteSettingsTab({ uid }: AdminSiteSettingsTabProps) {
  const { snapshot, siteSettingsStatus, refreshCms } = useCmsContent();
  const [form, setForm] = useState<CmsSiteSettings>(() =>
    mergeSiteSettingsWithCms(snapshot.siteSettings)
  );
  const [saving, setSaving] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const isLoadBlocked =
    siteSettingsStatus === 'unavailable' || siteSettingsStatus === 'loading';

  useEffect(() => {
    setForm(mergeSiteSettingsWithCms(snapshot.siteSettings));
  }, [snapshot.siteSettings]);

  const handleRetryLoad = async () => {
    setRetrying(true);
    setStatus(null);
    try {
      await refreshCms();
    } finally {
      setRetrying(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoadBlocked) {
      setStatus({
        type: 'err',
        text: 'लाइभ सेटिङ लोड नभएसम्म सुरक्षित गर्न रोकिएको छ ताकि पुराना सेटिङहरू नबिग्रिऊन्। कृपया पहिले पुनः प्रयास (Retry) गर्नुहोस्।',
      });
      return;
    }
    setSaving(true);
    setStatus(null);
    try {
      const mergedToSave: CmsSiteSettings = {
        ...mergeSiteSettingsWithCms(snapshot.siteSettings),
        ...form,
      };
      await saveCmsSiteSettings(uid, mergedToSave);
      await refreshCms();
      setStatus({ type: 'ok', text: 'वेबसाइट सेटिङ र सूचना ब्यानर सुरक्षित गरियो।' });
    } catch (err) {
      setStatus({
        type: 'err',
        text: err instanceof Error ? err.message : 'सेटिङ सुरक्षित गर्न सकिएन।',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (isLoadBlocked) {
      setStatus({
        type: 'err',
        text: 'लाइभ सेटिङ लोड नभएसम्म रिसेट गर्न मिल्दैन। कृपया पहिले पुनः प्रयास गर्नुहोस्।',
      });
      return;
    }
    if (!snapshot.siteSettings) {
      setForm(DEFAULT_CMS_SITE_SETTINGS);
      return;
    }
    setSaving(true);
    setStatus(null);
    try {
      await resetCmsSiteSettings();
      await refreshCms();
      setStatus({ type: 'ok', text: 'साइट सेटिङ पूर्वनिर्धारित (Default) अवस्थामा फर्काइयो।' });
    } catch (err) {
      setStatus({
        type: 'err',
        text: err instanceof Error ? err.message : 'रिसेट गर्न सकिएन।',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSave(e)} className="space-y-6">
      {siteSettingsStatus === 'unavailable' && (
        <div
          role="alert"
          data-testid="site-settings-unavailable-warning"
          className="rounded-2xl bg-[#FEF2F2] border border-[#FECACA] p-4 sm:p-5 flex flex-wrap items-start justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 text-xs sm:text-sm text-[#991B1B]">
            <AlertTriangle className="w-5 h-5 shrink-0 text-[#DC2626] mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-bold">
                लाइभ साइट सेटिङ लोड गर्न सकिएन (Settings Unavailable — Save Disabled)
              </p>
              <p className="leading-relaxed">
                असफल लोडको अवस्थामा पूर्वनिर्धारित (DEFAULT) सेटिङले वास्तविक लाइभ सेटिङ नओभरराइट गरोस् भनी सुरक्षित र रिसेट बटनहरू रोकिएका छन्। कृपया पुनः प्रयास गर्नुहोस्।
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={retrying}
            onClick={() => void handleRetryLoad()}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-[#DC2626] hover:bg-[#B91C1C] rounded-xl cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${retrying ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{retrying ? 'लोड हुँदैछ...' : 'पुनः प्रयास (Retry)'}</span>
          </button>
        </div>
      )}

      {/* Announcement Banner + Feature Controls */}
      <div className="rounded-2xl bg-white border border-[#E5EAF2] p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5EAF2] pb-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#172033] flex items-center gap-2">
              <Megaphone className="w-5 h-5 text-[#2563EB]" aria-hidden="true" />
              <span>घोषणा ब्यानर र प्लेटफर्म सुविधा नियन्त्रण</span>
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              नयाँ कार्यशाला मिति, परीक्षा सूचना वा विशेष जानकारी साइटको शीर्ष भागमा देखाउनुहोस्।
            </p>
          </div>
          {snapshot.siteSettings && (
            <button
              type="button"
              onClick={() => void handleReset()}
              disabled={saving || isLoadBlocked}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-semibold text-[#64748B] hover:text-[#DC2626] bg-white border border-[#E5EAF2] rounded-xl cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Default फर्काउनुहोस्</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <label className="flex items-center gap-2.5 p-3.5 rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] cursor-pointer">
            <input
              type="checkbox"
              checked={form.announcementEnabled}
              onChange={(e) =>
                setForm((p) => ({ ...p, announcementEnabled: e.target.checked }))
              }
              className="w-4 h-4 accent-[#2563EB]"
            />
            <span className="text-xs sm:text-sm font-semibold text-[#172033]">
              शीर्ष सूचना ब्यानर देखाउनुहोस्
            </span>
          </label>
          <label className="flex items-center gap-2.5 p-3.5 rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] cursor-pointer">
            <input
              type="checkbox"
              checked={form.certificatePortalEnabled}
              onChange={(e) =>
                setForm((p) => ({ ...p, certificatePortalEnabled: e.target.checked }))
              }
              className="w-4 h-4 accent-[#2563EB]"
            />
            <span className="text-xs sm:text-sm font-semibold text-[#172033]">
              प्रमाणपत्र पोर्टल सक्रिय (Enabled)
            </span>
          </label>
          <label className="flex items-center gap-2.5 p-3.5 rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] cursor-pointer">
            <input
              type="checkbox"
              checked={form.aiPlannerEnabled}
              onChange={(e) =>
                setForm((p) => ({ ...p, aiPlannerEnabled: e.target.checked }))
              }
              className="w-4 h-4 accent-[#2563EB]"
            />
            <span className="text-xs sm:text-sm font-semibold text-[#172033]">
              AI Lesson Planner सक्रिय
            </span>
          </label>
        </div>

        <div className="pt-1 space-y-3">
          <label className="flex items-start gap-3 p-3.5 rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] cursor-pointer">
            <input
              type="checkbox"
              checked={form.regularCertificateEnabled !== false}
              onChange={(e) =>
                setForm((p) => ({ ...p, regularCertificateEnabled: e.target.checked }))
              }
              className="w-4 h-4 accent-[#0D1B3E] mt-0.5"
            />
            <div className="space-y-0.5">
              <span className="text-xs sm:text-sm font-semibold text-[#172033] block">
                Ai Sikau नियमित LMS प्रमाणपत्र सक्रिय (Regular LMS Certificate Enabled)
              </span>
              <span className="text-[11px] text-[#64748B] block leading-relaxed">
                LMS परीक्षा उत्तीर्ण शिक्षार्थीका लागि नियमित Ai Sikau प्रमाणपत्र जारी, PDF/PNG डाउनलोड र प्रिन्ट अन/अफ गर्नुहोस्। यो अफलाइन कार्यशाला वा वडा आधिकारिक प्रमाणपत्रबाट पूर्ण रूपमा स्वतन्त्र छ।
              </span>
            </div>
          </label>
          <label className="flex items-start gap-3 p-3.5 rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] cursor-pointer">
            <input
              type="checkbox"
              checked={form.certificatePrintDownloadEnabled}
              onChange={(e) =>
                setForm((p) => ({ ...p, certificatePrintDownloadEnabled: e.target.checked }))
              }
              className="w-4 h-4 accent-[#2563EB] mt-0.5"
            />
            <div className="space-y-0.5">
              <span className="text-xs sm:text-sm font-semibold text-[#172033] block">
                फाइनल प्रमाणपत्र प्रिन्ट र डाउनलोड सक्रिय (Final Certificate Print & Download Enabled)
              </span>
              <span className="text-[11px] text-[#64748B] block leading-relaxed">
                अफलाइन कार्यशाला सुरु नभईसकेको वा सम्पन्न नभएको अवस्थामा फाइनल सर्टिफिकेट प्रिन्ट/डाउनलोड बन्द गरी 'स्याम्पल प्रमाणपत्र' मात्र देखाउन अन/अफ गर्नुहोस्।
              </span>
            </div>
          </label>
        </div>

        <label className="block space-y-1.5">
          <span className="text-xs font-semibold text-[#172033]">
            सार्वजनिक सूचना सन्देश (Announcement Banner Text, max ३०० अक्षर)
          </span>
          <input
            type="text"
            maxLength={300}
            value={form.announcementBanner}
            onChange={(e) => setForm((p) => ({ ...p, announcementBanner: e.target.value }))}
            placeholder="उदाहरण: नयाँ शिक्षक AI कार्यशाला यस शनिबार बिहान ८ बजे अनलाइन सञ्चालन हुँदैछ!"
            className="w-full px-3.5 py-2.5 min-h-[44px] text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] focus:outline-none focus:border-[#2563EB] focus:bg-white"
          />
        </label>
      </div>

      {/* Hero & About Section Settings */}
      <div className="rounded-2xl bg-white border border-[#E5EAF2] p-5 sm:p-6 space-y-5">
        <div className="border-b border-[#E5EAF2] pb-3">
          <h3 className="font-display text-base font-bold text-[#172033] flex items-center gap-2">
            <Sliders className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
            <span>गृहपृष्ठ Hero, परिचय र सम्पर्क सामग्री</span>
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#172033]">Hero Tagline</span>
            <input
              type="text"
              required
              maxLength={120}
              value={form.heroTagline}
              onChange={(e) => setForm((p) => ({ ...p, heroTagline: e.target.value }))}
              className="w-full px-3.5 py-2.5 min-h-[44px] text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2]"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#172033]">Hero Headline</span>
            <input
              type="text"
              required
              maxLength={160}
              value={form.heroHeadline}
              onChange={(e) => setForm((p) => ({ ...p, heroHeadline: e.target.value }))}
              className="w-full px-3.5 py-2.5 min-h-[44px] text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2]"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#172033]">Hero Subheadline</span>
            <input
              type="text"
              required
              maxLength={240}
              value={form.heroSubheadline}
              onChange={(e) => setForm((p) => ({ ...p, heroSubheadline: e.target.value }))}
              className="w-full px-3.5 py-2.5 min-h-[44px] text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2]"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#172033]">
              Hero Companion Image URL (Optional HTTPS)
            </span>
            <input
              type="url"
              maxLength={500}
              value={form.heroImageUrl ?? ''}
              onChange={(e) => setForm((p) => ({ ...p, heroImageUrl: e.target.value }))}
              placeholder="https://... (खाली छोडेमा पूर्वनिर्धारित छवि)"
              className="w-full px-3.5 py-2.5 min-h-[44px] text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2]"
            />
          </label>
        </div>

        <label className="block space-y-1.5">
          <span className="text-xs font-semibold text-[#172033]">Hero नेपाली मुख्य वाक्य</span>
          <textarea
            rows={2}
            required
            maxLength={400}
            value={form.heroNepaliLead}
            onChange={(e) => setForm((p) => ({ ...p, heroNepaliLead: e.target.value }))}
            className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2]"
          />
        </label>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[#E5EAF2]">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#172033]">परिचय शीर्षक (About Heading)</span>
            <input
              type="text"
              required
              maxLength={120}
              value={form.aboutHeading}
              onChange={(e) => setForm((p) => ({ ...p, aboutHeading: e.target.value }))}
              className="w-full px-3.5 py-2.5 min-h-[44px] text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2]"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#172033]">सम्पर्क इमेल (Contact Email)</span>
            <input
              type="email"
              required
              maxLength={120}
              value={form.contactEmail}
              onChange={(e) => setForm((p) => ({ ...p, contactEmail: e.target.value }))}
              className="w-full px-3.5 py-2.5 min-h-[44px] text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2]"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#172033]">परिचय अनुच्छेद १</span>
            <textarea
              rows={3}
              required
              maxLength={800}
              value={form.aboutPrimaryText}
              onChange={(e) => setForm((p) => ({ ...p, aboutPrimaryText: e.target.value }))}
              className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2]"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#172033]">परिचय अनुच्छेद २</span>
            <textarea
              rows={3}
              required
              maxLength={800}
              value={form.aboutSecondaryText}
              onChange={(e) => setForm((p) => ({ ...p, aboutSecondaryText: e.target.value }))}
              className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2]"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[#E5EAF2]">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#172033]">CTA ब्यानर शीर्षक</span>
            <input
              type="text"
              required
              maxLength={160}
              value={form.ctaHeading}
              onChange={(e) => setForm((p) => ({ ...p, ctaHeading: e.target.value }))}
              className="w-full px-3.5 py-2.5 min-h-[44px] text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2]"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#172033]">प्रशिक्षण ढाँचा / स्थान विवरण</span>
            <input
              type="text"
              required
              maxLength={200}
              value={form.trainingLocationNote}
              onChange={(e) =>
                setForm((p) => ({ ...p, trainingLocationNote: e.target.value }))
              }
              className="w-full px-3.5 py-2.5 min-h-[44px] text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2]"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#172033]">CTA ब्यानर विवरण</span>
            <textarea
              rows={2}
              required
              maxLength={400}
              value={form.ctaDescription}
              onChange={(e) => setForm((p) => ({ ...p, ctaDescription: e.target.value }))}
              className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2]"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#172033]">फुटर ट्यागलाइन (Footer Tagline)</span>
            <textarea
              rows={2}
              required
              maxLength={240}
              value={form.footerTagline}
              onChange={(e) => setForm((p) => ({ ...p, footerTagline: e.target.value }))}
              className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2]"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E5EAF2]">
          <div>
            {status && (
              <p
                role={status.type === 'err' ? 'alert' : 'status'}
                className={`text-xs sm:text-sm font-medium ${
                  status.type === 'ok' ? 'text-[#15803D]' : 'text-[#DC2626]'
                }`}
              >
                {status.text}
              </p>
            )}
          </div>
          <button
            type="submit"
            disabled={saving || isLoadBlocked}
            className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl cursor-pointer whitespace-nowrap disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            <span>
              {saving
                ? 'सुरक्षित हुँदैछ...'
                : isLoadBlocked
                  ? 'सेटिङ लोड हुन बाँकी (Save Disabled)'
                  : 'सबै साइट सेटिङ सुरक्षित गर्नुहोस्'}
            </span>
          </button>
        </div>
      </div>
    </form>
  );
}
