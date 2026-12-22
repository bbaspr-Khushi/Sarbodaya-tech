import { CheckSquare, Square } from 'lucide-react';
import { PracticeActivity } from '../../data/practiceActivities';
import { PracticeSubmissionPayload } from '../../lib/practiceStorage';

interface ShortAnswerActivityProps {
  activity: PracticeActivity;
  payload: PracticeSubmissionPayload;
  onChange: (next: PracticeSubmissionPayload) => void;
  onSubmit: () => void;
}

export function ShortAnswerActivity({
  activity,
  payload,
  onChange,
  onSubmit,
}: ShortAnswerActivityProps) {
  const explanationText = payload.explanationText ?? '';
  const checkedIds = payload.checkedChecklistIds ?? [];
  const rubricChecklist = activity.rubricChecklist ?? [];
  const wordCount = explanationText.trim().split(/\s+/).filter(Boolean).length;

  const toggleCheck = (item: string) => {
    const next = checkedIds.includes(item)
      ? checkedIds.filter((i) => i !== item)
      : [...checkedIds, item];
    onChange({ ...payload, checkedChecklistIds: next });
  };

  return (
    <div className="space-y-5">
      {activity.referenceMaterial && (
        <div className="p-4 sm:p-5 rounded-xl bg-[#F7F9FC] border border-[#E2E8F0] space-y-1.5">
          <p className="text-xs font-semibold text-[#0F766E]">सन्दर्भ सामग्री (Reference Sample)</p>
          <p className="text-sm text-[#1E293B] leading-relaxed">{activity.referenceMaterial}</p>
        </div>
      )}

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor={`short-answer-${activity.id}`}
            className="text-sm font-semibold text-[#142B4A]"
          >
            {activity.questionPrompt ?? 'आफ्नो व्याख्या लेख्नुहोस्'}
          </label>
          <span className="text-xs text-[#64748B] tabular-nums">{wordCount} शब्द</span>
        </div>

        <textarea
          id={`short-answer-${activity.id}`}
          rows={4}
          value={explanationText}
          onChange={(e) => onChange({ ...payload, explanationText: e.target.value })}
          placeholder="आफ्नै सरल शब्दमा उत्तर लेख्नुहोस् (फरक शब्दमा लेखिएको सही उत्तर पनि मान्य हुन्छ)..."
          className="w-full px-4 py-3 text-sm sm:text-base rounded-xl bg-[#F7F9FC] border border-[#E2E8F0] text-[#1E293B] placeholder:text-[#64748B]/70 focus:outline-none focus:border-[#0F766E] focus:bg-white leading-relaxed"
        />
      </div>

      {rubricChecklist.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-[#64748B]">
            स्व-समीक्षा जाँचसूची (तपाईँको उत्तरमा समेटिएका बुँदा छान्नुहोस्):
          </p>
          <div className="space-y-2">
            {rubricChecklist.map((item) => {
              const checked = checkedIds.includes(item);
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => toggleCheck(item)}
                  aria-pressed={checked}
                  className={`w-full px-3.5 py-2.5 min-h-[42px] rounded-lg border text-left flex items-start gap-2.5 text-xs sm:text-sm transition-colors cursor-pointer ${
                    checked
                      ? 'bg-[#F0FDFA] border-[#0F766E] text-[#142B4A] font-medium'
                      : 'bg-[#F7F9FC] border-[#E2E8F0] text-[#1E293B] hover:bg-white hover:border-[#0F766E]/45'
                  }`}
                >
                  {checked ? (
                    <CheckSquare className="w-4 h-4 text-[#0F766E] shrink-0 mt-0.5" aria-hidden="true" />
                  ) : (
                    <Square className="w-4 h-4 text-[#64748B]/70 shrink-0 mt-0.5" aria-hidden="true" />
                  )}
                  <span>{item}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="button"
          onClick={onSubmit}
          disabled={explanationText.trim().length < 3}
          className="inline-flex items-center justify-center px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-[#142B4A] hover:bg-[#0F223B] rounded-xl transition-colors sm:whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          उत्तर समीक्षा गर्नुहोस् (Submit Answer)
        </button>
      </div>
    </div>
  );
}
