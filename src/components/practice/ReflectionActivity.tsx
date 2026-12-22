import { useState } from 'react';
import { CheckCircle2, Lock, Save } from 'lucide-react';
import { BLUEPRINT_LIMITS } from '../../data/platformContent';
import { PracticeActivity } from '../../data/practiceActivities';
import {
  buildReflectionNoteSnippet,
  PracticeSubmissionPayload,
} from '../../lib/practiceStorage';
import { useAuth } from '../../contexts/AuthContext';

interface ReflectionActivityProps {
  activity: PracticeActivity;
  payload: PracticeSubmissionPayload;
  onChange: (next: PracticeSubmissionPayload) => void;
  onSubmit: () => void;
}

export function ReflectionActivity({
  activity,
  payload,
  onChange,
  onSubmit,
}: ReflectionActivityProps) {
  const { user, profile, profileLoading, enrollments, saveLevelNotes } = useAuth();
  const [noteBusy, setNoteBusy] = useState(false);
  const [noteMsg, setNoteMsg] = useState<string | null>(null);
  const [noteErr, setNoteErr] = useState<string | null>(null);

  const learned = payload.reflectionLearned ?? '';
  const applyPlan = payload.reflectionApply ?? '';
  const isVerifiedSignedIn = Boolean(user && user.emailVerified);

  const handleCopyToStudyNotes = async () => {
    if (!isVerifiedSignedIn) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setNoteErr('अफलाइन अवस्थामा क्लाउड अध्ययन नोटमा थप्न सकिँदैन।');
      return;
    }
    if (profileLoading || !profile) {
      setNoteErr('प्रोफाइल विवरण लोड नभएकोले अध्ययन नोटमा थप्न सकिएन।');
      return;
    }
    setNoteBusy(true);
    setNoteMsg(null);
    setNoteErr(null);
    try {
      const existing = enrollments[activity.levelId]?.savedNotes ?? '';
      const updated = buildReflectionNoteSnippet(activity.title, learned, applyPlan, existing);
      await saveLevelNotes(activity.levelId, updated);
      setNoteMsg(
        `तपाईँको अध्ययन नोटमा सुरक्षित गरियो (अधिकतम ${BLUEPRINT_LIMITS.SAVED_NOTES_MAX} अक्षर सीमाभित्र)।`
      );
    } catch (err) {
      setNoteErr(
        err instanceof Error && err.message && !err.message.startsWith('{')
          ? err.message
          : 'अध्ययन नोटमा थप्न सकिएन। कृपया पुनः प्रयास गर्नुहोस्।'
      );
    } finally {
      setNoteBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="p-4 rounded-xl bg-[#F0FDFA] border border-[#0F766E]/30 flex items-start gap-2.5 text-xs sm:text-sm text-[#142B4A]">
        <Lock className="w-4 h-4 text-[#0F766E] shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          {activity.privacyNote ??
            'तपाईँको सिकाइ चिन्तन निजी रहन्छ र अन्य कुनै प्रयोगकर्तालाई देखाइँदैन।'}
        </span>
      </div>

      {activity.reflectionHints && activity.reflectionHints.length > 0 && (
        <ul className="space-y-1 text-xs sm:text-sm text-[#1E293B]">
          {activity.reflectionHints.map((hint) => (
            <li key={hint} className="flex items-start gap-2">
              <span className="text-[#0F766E] font-bold" aria-hidden="true">
                ·
              </span>
              <span>{hint}</span>
            </li>
          ))}
        </ul>
      )}

      <div className="space-y-4">
        <label className="block space-y-1.5">
          <span className="text-sm font-semibold text-[#142B4A]">
            {activity.learnedPrompt ?? '१. आजको पाठबाट मैले के सिकेँ?'}
          </span>
          <textarea
            rows={3}
            value={learned}
            onChange={(e) => {
              setNoteMsg(null);
              onChange({ ...payload, reflectionLearned: e.target.value });
            }}
            placeholder="मुख्य अवधारणा वा सिकेको नयाँ कुरा संक्षेपमा लेख्नुहोस्..."
            className="w-full px-4 py-3 text-base sm:text-sm rounded-xl bg-[#F7F9FC] border border-[#E2E8F0] text-[#1E293B] placeholder:text-[#64748B]/70 focus:outline-none focus:border-[#2563EB] focus:bg-white leading-relaxed"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-sm font-semibold text-[#142B4A]">
            {activity.applyPrompt ?? '२. यो सीपलाई आफ्नो अध्ययन वा कक्षामा कसरी लागू गर्छु?'}
          </span>
          <textarea
            rows={3}
            value={applyPlan}
            onChange={(e) => {
              setNoteMsg(null);
              onChange({ ...payload, reflectionApply: e.target.value });
            }}
            placeholder="आगामी हप्ता प्रयोग गर्ने व्यावहारिक योजना लेख्नुहोस्..."
            className="w-full px-4 py-3 text-base sm:text-sm rounded-xl bg-[#F7F9FC] border border-[#E2E8F0] text-[#1E293B] placeholder:text-[#64748B]/70 focus:outline-none focus:border-[#2563EB] focus:bg-white leading-relaxed"
          />
        </label>
      </div>

      {noteMsg && (
        <p role="status" className="text-xs font-medium text-[#15803D] flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{noteMsg}</span>
        </p>
      )}
      {noteErr && (
        <p role="alert" className="text-xs font-medium text-[#DC2626]">
          {noteErr}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        {isVerifiedSignedIn ? (
          <button
            type="button"
            disabled={noteBusy || (learned.trim().length < 5 && applyPlan.trim().length < 5)}
            onClick={() => void handleCopyToStudyNotes()}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs sm:text-sm font-medium text-[#142B4A] bg-[#F7F9FC] hover:bg-[#F1F5F9] border border-[#E2E8F0] rounded-xl transition-colors sm:whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Save className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
            <span>
              {noteBusy
                ? 'थपिँदैछ...'
                : 'अध्ययन नोटमा थप्नुहोस् (Save to Study Notes)'}
            </span>
          </button>
        ) : (
          <span className="text-xs text-[#64748B]">
            लगइन गरेपछि सार अध्ययन नोटमा सुरक्षित गर्न मिल्छ।
          </span>
        )}

        <button
          type="button"
          onClick={onSubmit}
          disabled={learned.trim().length < 3 && applyPlan.trim().length < 3}
          className="inline-flex items-center justify-center px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-[#142B4A] hover:bg-[#0F223B] rounded-xl transition-colors sm:whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          चिन्तन सुरक्षित गर्नुहोस् (Submit Reflection)
        </button>
      </div>
    </div>
  );
}
