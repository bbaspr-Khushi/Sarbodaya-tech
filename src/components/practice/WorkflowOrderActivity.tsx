import { ArrowDown, ArrowUp, RotateCcw } from 'lucide-react';
import { PracticeActivity } from '../../data/practiceActivities';
import { PracticeSubmissionPayload } from '../../lib/practiceStorage';

interface WorkflowOrderActivityProps {
  activity: PracticeActivity;
  payload: PracticeSubmissionPayload;
  onChange: (next: PracticeSubmissionPayload) => void;
  onSubmit: () => void;
}

export function WorkflowOrderActivity({
  activity,
  payload,
  onChange,
  onSubmit,
}: WorkflowOrderActivityProps) {
  const steps = activity.steps ?? [];
  const defaultOrder = activity.initialOrder ?? steps.map((s) => s.id);
  const currentOrder =
    payload.workflowOrder && payload.workflowOrder.length === steps.length
      ? payload.workflowOrder
      : defaultOrder;

  const moveStep = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= currentOrder.length) return;
    const nextOrder = [...currentOrder];
    const [moved] = nextOrder.splice(index, 1);
    nextOrder.splice(targetIndex, 0, moved);
    onChange({ ...payload, workflowOrder: nextOrder });
  };

  const resetOrder = () => {
    onChange({ ...payload, workflowOrder: [...defaultOrder] });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium text-[#64748B]">
          माथि / तल सार्ने बटन प्रयोग गरी चरणहरूलाई १ देखि {steps.length} सम्म तार्किक क्रममा मिलाउनुहोस्:
        </p>
        <button
          type="button"
          onClick={resetOrder}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E] hover:text-[#142B4A] cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>सुरुको क्रममा फर्काउनुहोस्</span>
        </button>
      </div>

      <ol className="space-y-2.5">
        {currentOrder.map((stepId, idx) => {
          const stepDef = steps.find((s) => s.id === stepId);
          if (!stepDef) return null;
          return (
            <li
              key={stepId}
              className="p-3.5 sm:p-4 rounded-xl bg-[#F7F9FC] border border-[#E2E8F0] flex items-center justify-between gap-3"
            >
              <div className="flex items-start gap-3 min-w-0">
                <span className="text-xs font-semibold text-[#0F766E] tabular-nums mt-0.5 shrink-0">
                  चरण {idx + 1}
                </span>
                <span className="text-sm sm:text-base text-[#142B4A] font-medium leading-snug">
                  {stepDef.label.replace(/^\d+\.\s*|^[१२३४५६७८९०]+\.\s*/, '')}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => moveStep(idx, -1)}
                  aria-label={`${stepDef.label} माथि सार्नुहोस्`}
                  className="w-10 h-10 rounded-lg bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#142B4A] flex items-center justify-center cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                >
                  <ArrowUp className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={idx === currentOrder.length - 1}
                  onClick={() => moveStep(idx, 1)}
                  aria-label={`${stepDef.label} तल सार्नुहोस्`}
                  className="w-10 h-10 rounded-lg bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#142B4A] flex items-center justify-center cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                >
                  <ArrowDown className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </li>
          );
        })}
      </ol>

      <div className="flex justify-end pt-1">
        <button
          type="button"
          onClick={onSubmit}
          className="inline-flex items-center justify-center px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-[#142B4A] hover:bg-[#0F223B] rounded-xl transition-colors sm:whitespace-nowrap cursor-pointer"
        >
          क्रम जाँच गर्नुहोस् (Check Sequence)
        </button>
      </div>
    </div>
  );
}
