import { CheckSquare, Circle, Square } from 'lucide-react';
import { PracticeActivity } from '../../data/practiceActivities';
import { PracticeSubmissionPayload } from '../../lib/practiceStorage';

interface ScenarioActivityProps {
  activity: PracticeActivity;
  payload: PracticeSubmissionPayload;
  onChange: (next: PracticeSubmissionPayload) => void;
  onSubmit: () => void;
}

export function ScenarioActivity({
  activity,
  payload,
  onChange,
  onSubmit,
}: ScenarioActivityProps) {
  const selectedIds = payload.selectedOptionIds ?? [];
  const explanationText = payload.explanationText ?? '';
  const options = activity.options ?? [];

  const toggleOption = (optionId: string) => {
    if (activity.allowMultiple) {
      const next = selectedIds.includes(optionId)
        ? selectedIds.filter((id) => id !== optionId)
        : [...selectedIds, optionId];
      onChange({ ...payload, selectedOptionIds: next });
    } else {
      onChange({ ...payload, selectedOptionIds: [optionId] });
    }
  };

  return (
    <div className="space-y-5">
      {activity.scenarioContext && (
        <div className="p-4 sm:p-5 rounded-xl bg-[#F7F9FC] border border-[#E2E8F0] space-y-1.5">
          <p className="text-xs font-semibold text-[#0F766E]">परिस्थिति (Scenario)</p>
          <p className="text-sm sm:text-base text-[#1E293B] leading-relaxed">
            {activity.scenarioContext}
          </p>
        </div>
      )}

      <div className="space-y-2.5">
        <p className="text-xs font-medium text-[#64748B]">
          {activity.allowMultiple
            ? 'एक वा एकभन्दा बढी उपयुक्त विकल्प छान्नुहोस्:'
            : 'सबैभन्दा उपयुक्त एउटा विकल्प छान्नुहोस्:'}
        </p>

        <div className="space-y-2.5">
          {options.map((opt) => {
            const isSelected = selectedIds.includes(opt.id);
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => toggleOption(opt.id)}
                aria-pressed={isSelected}
                className={`w-full p-4 min-h-[48px] rounded-xl border text-left flex items-start gap-3 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] ${
                  isSelected
                    ? 'bg-[#F0FDFA] border-[#0F766E] text-[#142B4A] font-medium'
                    : 'bg-[#F7F9FC] border-[#E2E8F0] text-[#1E293B] hover:bg-white hover:border-[#0F766E]/45'
                }`}
              >
                {activity.allowMultiple ? (
                  isSelected ? (
                    <CheckSquare className="w-5 h-5 text-[#0F766E] shrink-0 mt-0.5" aria-hidden="true" />
                  ) : (
                    <Square className="w-5 h-5 text-[#64748B]/70 shrink-0 mt-0.5" aria-hidden="true" />
                  )
                ) : (
                  <Circle
                    className={`w-5 h-5 shrink-0 mt-0.5 ${
                      isSelected ? 'text-[#0F766E] fill-[#0F766E]/20' : 'text-[#64748B]/70'
                    }`}
                    aria-hidden="true"
                  />
                )}
                <span className="text-sm sm:text-base leading-snug">{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        <label
          htmlFor={`scenario-reason-${activity.id}`}
          className="text-xs font-medium text-[#142B4A] block"
        >
          वैकल्पिक टिप्पणी: तपाईँले यो विकल्प किन छान्नुभयो? (लेख्न अनिवार्य छैन)
        </label>
        <textarea
          id={`scenario-reason-${activity.id}`}
          rows={2}
          value={explanationText}
          onChange={(e) => onChange({ ...payload, explanationText: e.target.value })}
          placeholder="छोटोमा आफ्नो तर्क लेख्न सक्नुहुन्छ..."
          className="w-full px-4 py-2.5 text-base sm:text-sm rounded-xl bg-[#F7F9FC] border border-[#E2E8F0] text-[#1E293B] placeholder:text-[#64748B]/70 focus:outline-none focus:border-[#2563EB] focus:bg-white"
        />
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={onSubmit}
          disabled={selectedIds.length === 0}
          className="inline-flex items-center justify-center px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-[#142B4A] hover:bg-[#0F223B] rounded-xl transition-colors sm:whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          उत्तर जाँच गर्नुहोस् (Check Answer)
        </button>
      </div>
    </div>
  );
}
