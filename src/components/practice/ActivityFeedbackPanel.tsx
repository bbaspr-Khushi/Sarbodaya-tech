import { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Lightbulb,
  RotateCcw,
} from 'lucide-react';
import { PracticeFeedback } from '../../lib/practiceStorage';

interface ActivityFeedbackPanelProps {
  feedback: PracticeFeedback | null;
  completed: boolean;
  onRetry: () => void;
}

export function ActivityFeedbackPanel({
  feedback,
  completed,
  onRetry,
}: ActivityFeedbackPanelProps) {
  const [showModel, setShowModel] = useState(false);

  if (!feedback) return null;

  const isStrong = feedback.status === 'strong';

  return (
    <div
      role="status"
      className={`rounded-xl border p-5 space-y-4 ${
        isStrong
          ? 'bg-[#F0FDF4] border-[#15803D]/35'
          : 'bg-[#FFFBEB] border-[#D97706]/35'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          {isStrong ? (
            <CheckCircle2
              className="w-5 h-5 text-[#15803D] shrink-0 mt-0.5"
              aria-hidden="true"
            />
          ) : (
            <Lightbulb
              className="w-5 h-5 text-[#D97706] shrink-0 mt-0.5"
              aria-hidden="true"
            />
          )}
          <div className="space-y-0.5">
            <p
              className={`text-xs font-semibold ${
                isStrong ? 'text-[#15803D]' : 'text-[#92400E]'
              }`}
            >
              {completed ? 'अभ्यास पूरा (Completed)' : 'सुझावसहित समीक्षा (Needs Polish)'} · निर्देशित मूल्याङ्कन
            </p>
            <h4 className="font-display text-base font-semibold text-[#142B4A]">
              {feedback.headline}
            </h4>
          </div>
        </div>

        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold text-[#142B4A] bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
          <span>सम्पादन / पुनः प्रयास (Retry)</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-[#15803D]">राम्रो पक्ष (What Worked Well)</p>
          <ul className="space-y-1 text-[#1E293B]">
            {feedback.strengths.map((item) => (
              <li key={item} className="flex items-start gap-2 leading-relaxed">
                <span className="text-[#15803D] font-bold" aria-hidden="true">
                  ·
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-[#92400E]">सुधार सुझाव (Suggested Improvement)</p>
          <ul className="space-y-1 text-[#1E293B]">
            {feedback.improvements.map((item) => (
              <li key={item} className="flex items-start gap-2 leading-relaxed">
                <span className="text-[#D97706] font-bold" aria-hidden="true">
                  ·
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <p className="text-xs sm:text-sm text-[#1E293B] pt-2.5 border-t border-[#E2E8F0]">
        <strong className="text-[#142B4A]">अर्को कदम:</strong> {feedback.nextStep}
      </p>

      {feedback.modelGuidance && (
        <div className="pt-1">
          <button
            type="button"
            onClick={() => setShowModel((prev) => !prev)}
            aria-expanded={showModel}
            className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F766E] hover:text-[#142B4A] cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {showModel ? 'नमुना मार्गदर्शन लुकाउनुहोस्' : 'नमुना मार्गदर्शन हेर्नुहोस् (Model Guidance)'}
            </span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform ${showModel ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>

          {showModel && (
            <div className="mt-2.5 p-3.5 rounded-lg bg-white border border-[#E2E8F0] text-xs sm:text-sm text-[#1E293B] leading-relaxed">
              {feedback.modelGuidance}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
