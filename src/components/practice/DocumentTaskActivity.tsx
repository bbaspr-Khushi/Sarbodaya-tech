import { CheckSquare, Square } from 'lucide-react';
import { PracticeActivity } from '../../data/practiceActivities';
import { PracticeSubmissionPayload } from '../../lib/practiceStorage';

interface DocumentTaskActivityProps {
  activity: PracticeActivity;
  payload: PracticeSubmissionPayload;
  onChange: (next: PracticeSubmissionPayload) => void;
  onSubmit: () => void;
}

export function DocumentTaskActivity({
  activity,
  payload,
  onChange,
  onSubmit,
}: DocumentTaskActivityProps) {
  const fields = activity.fields ?? [];
  const docValues = payload.documentFields ?? {};
  const checkedIds = payload.checkedChecklistIds ?? [];
  const checklistItems = activity.checklistItems ?? [];

  const updateField = (fieldId: string, val: string) => {
    onChange({
      ...payload,
      documentFields: {
        ...docValues,
        [fieldId]: val,
      },
    });
  };

  const toggleCheck = (item: string) => {
    const next = checkedIds.includes(item)
      ? checkedIds.filter((i) => i !== item)
      : [...checkedIds, item];
    onChange({ ...payload, checkedChecklistIds: next });
  };

  const hasAnyInput = fields.some((f) => (docValues[f.id] ?? '').trim().length >= 3);

  return (
    <div className="space-y-5">
      {activity.sourceDataItems && activity.sourceDataItems.length > 0 && (
        <div className="p-4 sm:p-5 rounded-xl bg-[#F7F9FC] border border-[#E2E8F0] space-y-2">
          <p className="text-xs font-semibold text-[#0F766E]">
            {activity.sourceDataTitle ?? 'आधारभूत नमुना विवरण'}
          </p>
          <ul className="space-y-1.5 text-sm text-[#1E293B]">
            {activity.sourceDataItems.map((line) => (
              <li key={line} className="flex items-start gap-2">
                <span className="text-[#0F766E] font-bold" aria-hidden="true">
                  ·
                </span>
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="space-y-4">
        {fields.map((field) => (
          <label key={field.id} className="block space-y-1.5">
            <span className="text-sm font-semibold text-[#142B4A]">{field.label}</span>
            <textarea
              rows={3}
              value={docValues[field.id] ?? ''}
              onChange={(e) => updateField(field.id, e.target.value)}
              placeholder={field.placeholder}
              className="w-full px-4 py-2.5 text-base sm:text-sm rounded-xl bg-[#F7F9FC] border border-[#E2E8F0] text-[#1E293B] placeholder:text-[#64748B]/70 focus:outline-none focus:border-[#2563EB] focus:bg-white leading-relaxed"
            />
          </label>
        ))}
      </div>

      {checklistItems.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-[#64748B]">सामग्री गुणस्तर जाँच:</p>
          <div className="space-y-2">
            {checklistItems.map((item) => {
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
          disabled={!hasAnyInput}
          className="inline-flex items-center justify-center px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-[#142B4A] hover:bg-[#0F223B] rounded-xl transition-colors sm:whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          कार्य सुरक्षित गरी जाँच गर्नुहोस् (Submit Task)
        </button>
      </div>
    </div>
  );
}
