import { CheckCircle2, Circle } from 'lucide-react';
import { PracticeActivity } from '../../data/practiceActivities';
import { PracticeSubmissionPayload } from '../../lib/practiceStorage';

interface PromptWritingActivityProps {
  activity: PracticeActivity;
  payload: PracticeSubmissionPayload;
  onChange: (next: PracticeSubmissionPayload) => void;
  onSubmit: () => void;
}

export function PromptWritingActivity({
  activity,
  payload,
  onChange,
  onSubmit,
}: PromptWritingActivityProps) {
  const promptText = payload.promptText ?? '';
  const lower = promptText.toLowerCase();
  const checklist = activity.structureChecklist ?? [];
  const wordCount = promptText.trim().split(/\s+/).filter(Boolean).length;

  return (
    <div className="space-y-5">
      {activity.weakPromptExample && (
        <div className="p-4 rounded-xl bg-[#FFFBEB] border border-[#D97706]/35 space-y-1">
          <p className="text-xs font-semibold text-[#92400E]">सुधार गर्नुपर्ने कमजोर उदाहरण</p>
          <p className="text-sm text-[#1E293B]">{activity.weakPromptExample}</p>
        </div>
      )}

      {/* Live Prompt Structure Checklist */}
      <div className="space-y-2">
        <p className="text-xs font-semibold text-[#0F766E]">
          Prompt संरचना जाँचसूची (Role · Context · Task · Format)
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {checklist.map((item) => {
            const matched = item.keywords.some((kw) => lower.includes(kw.toLowerCase()));
            return (
              <div
                key={item.id}
                className={`p-3 rounded-lg border text-xs flex items-start gap-2 transition-colors ${
                  matched
                    ? 'bg-[#F0FDF4] border-[#15803D]/40 text-[#142B4A] font-medium'
                    : 'bg-[#F7F9FC] border-[#E2E8F0] text-[#1E293B]'
                }`}
              >
                {matched ? (
                  <CheckCircle2
                    className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                ) : (
                  <Circle
                    className="w-4 h-4 text-[#64748B]/60 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                )}
                <span className="leading-snug">{item.label}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Prompt Input Area */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor={`prompt-input-${activity.id}`}
            className="text-sm font-semibold text-[#142B4A]"
          >
            तपाईँको Prompt यहाँ लेख्नुहोस्
          </label>
          <span className="text-xs text-[#64748B] tabular-nums">{wordCount} शब्द</span>
        </div>
        <textarea
          id={`prompt-input-${activity.id}`}
          rows={5}
          value={promptText}
          onChange={(e) => onChange({ ...payload, promptText: e.target.value })}
          placeholder={
            activity.starterHint ??
            'भूमिका, सन्दर्भ, स्पष्ट कार्य र नतिजाको ढाँचा समेटेर नेपाली वा अङ्ग्रेजी Prompt लेख्नुहोस्...'
          }
          className="w-full px-4 py-3 text-sm sm:text-base rounded-xl bg-[#F7F9FC] border border-[#E2E8F0] text-[#1E293B] placeholder:text-[#64748B]/70 focus:outline-none focus:border-[#0F766E] focus:bg-white leading-relaxed"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[#64748B]">
          संकेत: स्पष्ट Prompt ले अनावश्यक अनुमान घटाउँछ।
        </p>
        <button
          type="button"
          onClick={onSubmit}
          disabled={promptText.trim().length < 3}
          className="inline-flex items-center justify-center px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-[#142B4A] hover:bg-[#0F223B] rounded-xl transition-colors sm:whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Prompt जाँच गर्नुहोस् (Check Prompt)
        </button>
      </div>
    </div>
  );
}
