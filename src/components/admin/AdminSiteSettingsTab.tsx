import { useEffect, useState } from 'react';
import { Megaphone, RotateCcw, Save, Sliders } from 'lucide-react';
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
  const { snapshot, refreshCms } = useCmsContent();
  const [form, setForm] = useState<CmsSiteSettings>(() =>
    mergeSiteSettingsWithCms(snapshot.siteSettings)
  );
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setForm(mergeSiteSettingsWithCms(snapshot.siteSettings));
  }, [snapshot.siteSettings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatus(null);
    try {
      await saveCmsSiteSettings(uid, form);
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
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-semibold text-[#64748B] hover:text-[#DC2626] bg-white border border-[#E5EAF2] rounded-xl cursor-pointer whitespace-nowrap"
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
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            <span>{saving ? 'सुरक्षित हुँदैछ...' : 'सबै साइट सेटिङ सुरक्षित गर्नुहोस्'}</span>
          </button>
        </div>
      </div>
    </form>
  );
}
