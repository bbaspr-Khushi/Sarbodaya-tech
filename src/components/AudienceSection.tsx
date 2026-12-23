import { useState } from 'react';
import {
  Briefcase,
  Check,
  GraduationCap,
  HeartHandshake,
  Sparkles,
  Users,
} from 'lucide-react';
import { AUDIENCE_GROUPS, LearnerGroupId, LevelId } from '../data/platformContent';
import { useAuth } from '../contexts/AuthContext';
import { ScrollReveal, SectionAtmosphere } from './motion/ScrollAtmosphere';

interface AudienceSectionProps {
  onSelectLevel: (levelId: LevelId) => void;
}

const AUDIENCE_ICONS: Record<LearnerGroupId, typeof GraduationCap> = {
  students: GraduationCap,
  teachers: Users,
  entrepreneurs: Sparkles,
  professionals: Briefcase,
  community: HeartHandshake,
};

export function AudienceSection({ onSelectLevel }: AudienceSectionProps) {
  const { user, profile, updateLearnerPreferences } = useAuth();
  const [selectedId, setSelectedId] = useState<LearnerGroupId>(
    profile?.learnerGroup ?? 'students'
  );
  const [savingGroup, setSavingGroup] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const activeGroupId = profile?.learnerGroup && !savedFeedback ? selectedId : selectedId;
  const activeGroup =
    AUDIENCE_GROUPS.find((g) => g.id === activeGroupId) ?? AUDIENCE_GROUPS[0];

  const handleSaveTrack = async (groupId: LearnerGroupId) => {
    setSelectedId(groupId);
    if (!user || !profile) return;
    setSavingGroup(true);
    setSavedFeedback(null);
    setSaveError(null);
    try {
      await updateLearnerPreferences({ learnerGroup: groupId });
      setSavedFeedback('तपाईँको सिकाइ समूह सुरक्षित गरियो।');
    } catch (err) {
      setSaveError(
        err instanceof Error && err.message && !err.message.startsWith('{')
          ? err.message
          : 'सिकाइ समूह सुरक्षित गर्न सकिएन। कृपया पुनः प्रयास गर्नुहोस्।'
      );
    } finally {
      setSavingGroup(false);
    }
  };

  return (
    <SectionAtmosphere
      bgClassName="bg-gradient-to-b from-[#EEF0FF] via-[#ECF7F7] to-[#F0FAF9]"
      borderClassName="border-b border-[#C7E2E2]/80"
      gridColor="rgba(13, 148, 136, 0.055)"
      orbPrimaryClass="bg-[#14B8A6]/18"
      orbSecondaryClass="bg-[#38BDF8]/14"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <ScrollReveal className="max-w-2xl space-y-2 mb-6 sm:mb-10">
          <p className="text-sm font-semibold text-[#2563EB]">सबैका लागि समावेशी शिक्षा</p>
          <h2 className="font-display text-2xl sm:text-4xl font-bold text-[#172033] leading-tight">
            को–को सिक्न सक्छन्?
          </h2>
          <p className="text-sm sm:text-lg text-[#64748B] leading-relaxed">
            शिक्षक, विद्यार्थी, उद्यमी र पेशाकर्मी — कुनै पनि क्षेत्रका व्यक्तिले आफ्नो दैनिक
            आवश्यकताअनुसार AI सिक्न र प्रयोग गर्न सक्छन्।
          </p>
        </ScrollReveal>

        <ScrollReveal delayMs={80}>
        <div className="flex overflow-x-auto snap-x snap-mandatory gap-3 pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 sm:pb-0 sm:grid sm:grid-cols-2 lg:grid-cols-5 sm:gap-4 no-scrollbar">
          {AUDIENCE_GROUPS.map((group) => {
            const Icon = AUDIENCE_ICONS[group.id];
            const isSelected = activeGroup.id === group.id;
            const isSavedProfileGroup = profile?.learnerGroup === group.id;

            return (
              <button
                key={group.id}
                type="button"
                onClick={() => {
                  setSelectedId(group.id);
                  setSavedFeedback(null);
                }}
                className={`snap-start shrink-0 w-[76vw] max-w-[260px] sm:w-auto sm:max-w-none text-left p-4 sm:p-5 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between space-y-3 sm:space-y-4 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                  isSelected
                    ? 'bg-[#E6F4FE] border-[#0EA5E9] shadow-sm'
                    : 'bg-white/85 border-[#CDE0E4] hover:bg-white hover:border-[#0EA5E9]/50'
                }`}
              >
                <div className="space-y-2.5 sm:space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className={`w-10 h-10 rounded-xl border flex items-center justify-center ${
                        isSelected
                          ? 'bg-[#2563EB] border-[#2563EB] text-white'
                          : 'bg-white border-[#E5EAF2] text-[#2563EB]'
                      }`}
                    >
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    {isSavedProfileGroup && (
                      <span className="text-xs text-[#15803D] font-semibold inline-flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        छानिएको
                      </span>
                    )}
                  </div>
                  <div>
                    <h3 className="font-display text-base font-semibold text-[#172033] leading-snug">
                      {group.nepaliName}
                    </h3>
                    <p className="text-xs text-[#64748B] mt-0.5">{group.englishName}</p>
                  </div>
                </div>
                <p className="text-sm text-[#475569] leading-relaxed">{group.summary}</p>
              </button>
            );
          })}
        </div>
        </ScrollReveal>

        {/* Focused Use-Case Detail Bar */}
        <ScrollReveal delayMs={140} direction="scale">
        <div className="mt-4 sm:mt-6 p-5 sm:p-7 rounded-2xl bg-white/90 backdrop-blur-xs border border-[#C7DFE3] shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-6">
          <div className="space-y-2 max-w-3xl">
            <p className="text-xs font-semibold text-[#2563EB]">
              {activeGroup.nepaliName} ({activeGroup.englishName}) का लागि व्यावहारिक उदाहरण
            </p>
            <p className="text-base sm:text-lg text-[#172033] font-medium leading-relaxed">
              {activeGroup.practicalExample}
            </p>
            {savedFeedback && (
              <p role="status" className="text-sm font-medium text-[#15803D]">
                {savedFeedback}
              </p>
            )}
            {saveError && (
              <p role="alert" className="text-sm font-medium text-[#DC2626]">
                {saveError}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {user && profile?.learnerGroup !== activeGroup.id && (
              <button
                type="button"
                onClick={() => void handleSaveTrack(activeGroup.id)}
                disabled={savingGroup}
                className="px-4 py-2.5 min-h-[44px] text-sm font-medium text-[#172033] bg-white hover:bg-[#F1F5FB] border border-[#E5EAF2] rounded-xl transition-colors sm:whitespace-nowrap cursor-pointer disabled:opacity-60 leading-snug"
              >
                {savingGroup ? 'सुरक्षित हुँदैछ...' : 'मेरो समूह बनाउनुहोस्'}
              </button>
            )}
            <button
              type="button"
              onClick={() => onSelectLevel(activeGroup.recommendedLevel)}
              className="px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl transition-colors sm:whitespace-nowrap cursor-pointer leading-snug shadow-xs"
            >
              सुझाव गरिएको तह हेर्नुहोस्
            </button>
          </div>
        </div>
        </ScrollReveal>
      </div>
    </SectionAtmosphere>
  );
}
