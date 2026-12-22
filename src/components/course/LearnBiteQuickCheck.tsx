import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FastForward,
  HelpCircle,
  RotateCcw,
  Share2,
} from 'lucide-react';
import type { PrototypeQuizQuestion } from '../../data/quizPrototypeData';
import {
  BITE_CHECK_PASS_THRESHOLD,
  scoreBiteQuickCheck,
  type BiteCheckRecord,
  type BiteCheckScoreResult,
} from '../../lib/quiz/biteQuickCheck';

interface LearnBiteQuickCheckProps {
  biteTitle: string;
  questions: PrototypeQuizQuestion[];
  previousRecord?: BiteCheckRecord | null;
  nextLabel: string;
  onCompleteResult: (result: BiteCheckScoreResult) => void;
  onSkipAndProceed: () => void;
  onBackToReading: () => void;
  onProceedNext: () => void;
  onSharePass?: () => void;
}

export function LearnBiteQuickCheck({
  biteTitle,
  questions,
  previousRecord,
  nextLabel,
  onCompleteResult,
  onSkipAndProceed,
  onBackToReading,
  onProceedNext,
  onSharePass,
}: LearnBiteQuickCheckProps) {
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [showResult, setShowResult] = useState(false);

  const totalQuestions = questions.length;
  const currentQuestion = questions[questionIndex];
  const selectedForCurrent = currentQuestion ? selectedAnswers[currentQuestion.id] : undefined;
  const isAnswered = selectedForCurrent !== undefined;
  const isCorrect = isAnswered && currentQuestion
    ? selectedForCurrent === currentQuestion.correctOptionIndex
    : false;
  const isLastQuestion = questionIndex >= totalQuestions - 1;

  const scoreResult = useMemo(
    () => scoreBiteQuickCheck(questions, selectedAnswers),
    [questions, selectedAnswers]
  );

  if (totalQuestions === 0 || !currentQuestion) {
    return (
      <div className="step-fade-in p-5 rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] space-y-4">
        <p className="text-sm text-[#172033]">
          यस भागका लागि द्रुत जाँच प्रश्न हाल उपलब्ध छैनन्। सिधै अर्को भागमा जान सक्नुहुन्छ।
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onBackToReading}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs sm:text-sm font-medium text-[#172033] bg-white border border-[#E5EAF2] rounded-xl cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
          >
            <ArrowLeft className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
            <span>पाठमा फर्कनुहोस्</span>
          </button>
          <button
            type="button"
            onClick={onSkipAndProceed}
            className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-xs sm:text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
          >
            <span>{nextLabel}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  const handleSelectOption = (optionIdx: number) => {
    if (isAnswered) return;
    setSelectedAnswers((prev) => ({ ...prev, [currentQuestion.id]: optionIdx }));
  };

  const handleNextOrFinish = () => {
    if (isLastQuestion) {
      const finalScore = scoreBiteQuickCheck(questions, selectedAnswers);
      onCompleteResult(finalScore);
      setShowResult(true);
    } else {
      setQuestionIndex((prev) => prev + 1);
    }
  };

  const handleRetry = () => {
    setSelectedAnswers({});
    setQuestionIndex(0);
    setShowResult(false);
  };

  if (showResult) {
    const passed = scoreResult.passed;
    return (
      <div
        className={`step-fade-in rounded-xl border p-5 sm:p-6 space-y-5 ${
          passed
            ? 'bg-[#F0FDF4] border-[#15803D]/35'
            : 'bg-[#FFFBEB] border-[#D97706]/35'
        }`}
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <p
              className={`text-xs font-semibold flex items-center gap-1.5 tabular-nums ${
                passed ? 'text-[#15803D]' : 'text-[#92400E]'
              }`}
            >
              {passed ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>
                {passed ? 'विषय बुझाइ जाँच उत्तीर्ण!' : 'अझै एकपटक प्रयास गरौं'} ·{' '}
                {scoreResult.correctCount}/{scoreResult.totalCount} ({scoreResult.scorePercent}%)
              </span>
            </p>
            <h4 className="font-display text-lg font-semibold text-[#172033]">
              {passed
                ? `शाबास! "${biteTitle}" भागको मुख्य अवधारणा स्पष्ट भयो।`
                : `"${biteTitle}" भाग बुझ्न कम्तीमा ${BITE_CHECK_PASS_THRESHOLD}% आवश्यक छ।`}
            </h4>
            <p className="text-xs sm:text-sm text-[#64748B] leading-relaxed">
              {passed
                ? 'यो द्रुत जाँच स्थानीय सिकाइ अभ्यासका लागि मात्र हो — अन्तिम प्रमाणपत्र परीक्षा र औपचारिक Test अलग छन्।'
                : 'तपाईँ फेरि प्रयास गर्न सक्नुहुन्छ, पाठ पुनः पढ्न सक्नुहुन्छ, वा छोडेर सिधै अघि बढ्न सक्नुहुन्छ।'}
            </p>
          </div>

          <div
            className={`px-3.5 py-2 rounded-xl border text-center shrink-0 tabular-nums ${
              passed
                ? 'bg-white border-[#15803D]/30 text-[#15803D]'
                : 'bg-white border-[#D97706]/30 text-[#92400E]'
            }`}
          >
            <p className="text-xl font-bold leading-none">{scoreResult.scorePercent}%</p>
            <p className="text-xs font-medium mt-1">उत्तीर्ण: {BITE_CHECK_PASS_THRESHOLD}%</p>
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-between gap-3 pt-3 border-t border-black/5">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleRetry}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-xs sm:text-sm font-semibold text-[#172033] bg-white hover:bg-[#F7F9FC] border border-[#E5EAF2] rounded-xl cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
            >
              <RotateCcw className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
              <span>फेरि प्रयास गर्नुहोस् (Try Again)</span>
            </button>

            <button
              type="button"
              onClick={onBackToReading}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-xs sm:text-sm font-medium text-[#64748B] hover:text-[#172033] bg-transparent rounded-xl cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>पाठ पुनः पढ्नुहोस्</span>
            </button>
          </div>

          {passed ? (
            <div className="flex flex-wrap items-center gap-2.5">
              {onSharePass && (
                <button
                  type="button"
                  onClick={onSharePass}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-xs sm:text-sm font-semibold text-[#15803D] bg-white hover:bg-[#F0FDF4] border border-[#15803D]/35 rounded-xl cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D]"
                >
                  <Share2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>सेयर (Share)</span>
                </button>
              )}
              <button
                type="button"
                onClick={onProceedNext}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] text-xs sm:text-sm font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded-xl cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
              >
                <span>{nextLabel}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onSkipAndProceed}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] text-xs sm:text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
            >
              <FastForward className="w-4 h-4" aria-hidden="true" />
              <span>छोडेर अघि बढ्नुहोस् (Skip)</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="step-fade-in rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] p-4 sm:p-6 space-y-4 sm:space-y-5">
      {/* Compact Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5EAF2]">
        <div className="space-y-0.5">
          <p className="text-xs font-semibold text-[#2563EB] flex items-center gap-1.5 tabular-nums">
            <HelpCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              विषय बुझाइ जाँच · प्रश्न {questionIndex + 1} / {totalQuestions}
            </span>
          </p>
          <p className="text-xs text-[#64748B] tabular-nums">
            {currentQuestion.type === 'true_false' ? 'सही/गलत (True/False)' : 'बहुविकल्पीय (MCQ)'} ·{' '}
            उत्तीर्ण {BITE_CHECK_PASS_THRESHOLD}%+ · अनगिन्ती प्रयास वा Skip
            {previousRecord?.attempts ? ` · उत्कृष्ट: ${previousRecord.bestScorePercent}%` : ''}
          </p>
        </div>

        <button
          type="button"
          onClick={onBackToReading}
          className="inline-flex items-center min-h-[44px] px-2.5 text-xs font-semibold text-[#64748B] hover:text-[#172033] underline cursor-pointer rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
        >
          पाठ हेर्नुहोस्
        </button>
      </div>

      {/* Mini Question Dots */}
      <div className="flex items-center gap-1.5" aria-hidden="true">
        {questions.map((q, idx) => {
          const ans = selectedAnswers[q.id];
          const isDone = ans !== undefined;
          const isRight = isDone && ans === q.correctOptionIndex;
          const isCurrentDot = idx === questionIndex;
          return (
            <span
              key={q.id}
              className={`h-1.5 flex-1 rounded-full transition-colors ${
                isCurrentDot
                  ? 'bg-[#2563EB]'
                  : isDone
                    ? isRight
                      ? 'bg-[#15803D]'
                      : 'bg-[#D97706]'
                    : 'bg-[#E5EAF2]'
              }`}
            />
          );
        })}
      </div>

      {/* Question Prompt & Options */}
      <div key={currentQuestion.id} className="step-fade-in space-y-4">
        <p className="font-display text-sm sm:text-base font-semibold text-[#172033] leading-relaxed">
          {currentQuestion.prompt}
        </p>

        <div className="space-y-2.5">
          {currentQuestion.options.map((optionText, optIdx) => {
            const isPicked = selectedForCurrent === optIdx;
            const isRightOption = optIdx === currentQuestion.correctOptionIndex;

            let cardStyle =
              'bg-white border-[#E5EAF2] text-[#172033] hover:border-[#2563EB]/60 hover:bg-[#EFF6FF]/40 cursor-pointer';
            if (isAnswered) {
              if (isRightOption) {
                cardStyle = 'bg-[#F0FDF4] border-[#15803D] text-[#172033] font-medium cursor-default';
              } else if (isPicked && !isRightOption) {
                cardStyle = 'bg-[#FEF2F2] border-[#DC2626] text-[#172033] cursor-default';
              } else {
                cardStyle = 'bg-white border-[#E5EAF2] text-[#64748B] opacity-75 cursor-default';
              }
            }

            return (
              <button
                key={`${currentQuestion.id}-opt-${optIdx}`}
                type="button"
                disabled={isAnswered}
                onClick={() => handleSelectOption(optIdx)}
                className={`w-full min-h-[48px] px-3.5 sm:px-4 py-3 rounded-xl border text-left text-sm leading-relaxed flex items-start gap-3 transition-all active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] ${cardStyle}`}
              >
                <span
                  className={`mt-0.5 w-6 h-6 rounded-full border shrink-0 flex items-center justify-center text-xs font-semibold tabular-nums ${
                    isAnswered && isRightOption
                      ? 'bg-[#15803D] border-[#15803D] text-white'
                      : isAnswered && isPicked && !isRightOption
                        ? 'bg-[#DC2626] border-[#DC2626] text-white'
                        : 'border-[#CBD5E1] text-[#64748B]'
                  }`}
                >
                  {optIdx + 1}
                </span>
                <span className="flex-1">{optionText}</span>
              </button>
            );
          })}
        </div>

        {/* Instant Explanation */}
        {isAnswered && (
          <div
            role="status"
            aria-live="polite"
            aria-atomic="true"
            className={`step-fade-in p-3.5 rounded-xl border text-xs sm:text-sm space-y-1 ${
              isCorrect
                ? 'bg-[#F0FDF4] border-[#15803D]/30 text-[#15803D]'
                : 'bg-[#FEF2F2] border-[#DC2626]/30 text-[#DC2626]'
            }`}
          >
            <p className="font-semibold flex items-center gap-1.5">
              {isCorrect ? (
                <>
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>सही उत्तर!</span>
                </>
              ) : (
                <>
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>सही उत्तर विकल्प {currentQuestion.correctOptionIndex + 1} हो।</span>
                </>
              )}
            </p>
            <p className="text-[#172033] leading-relaxed">{currentQuestion.explanation}</p>
          </div>
        )}
      </div>

      {/* Bottom Gate Controls */}
      <div className="pt-3 border-t border-[#E5EAF2] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <button
          type="button"
          onClick={onSkipAndProceed}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-xs sm:text-sm font-medium text-[#64748B] hover:text-[#172033] bg-white hover:bg-[#F1F5FB] border border-[#E5EAF2] rounded-xl cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
        >
          <FastForward className="w-4 h-4" aria-hidden="true" />
          <span>छोडेर अघि बढ्नुहोस् (Skip)</span>
        </button>

        <button
          type="button"
          disabled={!isAnswered}
          onClick={handleNextOrFinish}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] text-xs sm:text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl cursor-pointer transition-colors disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
        >
          <span>{isLastQuestion ? 'नतिजा हेर्नुहोस्' : 'अर्को प्रश्न'}</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
