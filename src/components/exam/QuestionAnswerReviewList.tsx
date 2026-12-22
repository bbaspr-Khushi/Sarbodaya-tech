import { useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, XCircle } from 'lucide-react';
import { LevelId } from '../../data/platformContent';
import { MasterExamQuestion, MasterExamQuestionType } from '../../data/masterExamData';
import {
  getIncludedLevelsForCertificateLevel,
  MasterExamQuestionResult,
} from '../../lib/exam/masterExamEngine';

export interface QuestionAnswerReviewListProps {
  level: LevelId;
  questions: MasterExamQuestion[];
  /** Supplied only for live in-session assessment feedback; omitted for reference Q&A review. */
  questionResults?: MasterExamQuestionResult[];
  /** Optional contextual helper text shown above the filter bar. */
  introNote?: string;
  /** Optional scrollable container classes (omitted for full natural page flow). */
  listMaxHeightClass?: string;
}

const QUESTION_TYPE_LABELS: Record<MasterExamQuestionType, string> = {
  single_choice: 'एक सही उत्तर',
  multiple_select: 'एकभन्दा बढी सही उत्तर',
  true_false: 'सत्य / असत्य',
};

const LEVEL_SECTION_LABELS: Record<LevelId, string> = {
  basic: 'Basic',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
};

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

export function QuestionAnswerReviewList({
  level,
  questions,
  questionResults,
  introNote,
  listMaxHeightClass,
}: QuestionAnswerReviewListProps) {
  const includedLevels = useMemo(
    () => getIncludedLevelsForCertificateLevel(level),
    [level]
  );

  const [sectionFilter, setSectionFilter] = useState<'all' | LevelId>('all');
  const [outcomeFilter, setOutcomeFilter] = useState<'all' | 'incorrect_only'>('all');

  const isAttemptMode = Array.isArray(questionResults) && questionResults.length > 0;

  const resultByQuestionId = useMemo(() => {
    const map = new Map<string, MasterExamQuestionResult>();
    if (questionResults) {
      questionResults.forEach((r) => map.set(r.questionId, r));
    }
    return map;
  }, [questionResults]);

  const effectiveSectionFilter =
    sectionFilter === 'all' || includedLevels.includes(sectionFilter)
      ? sectionFilter
      : 'all';

  const indexedQuestions = useMemo(
    () =>
      questions.map((q, idx) => ({
        question: q,
        displayNumber: idx + 1,
        result: resultByQuestionId.get(q.id),
      })),
    [questions, resultByQuestionId]
  );

  const incorrectCount = useMemo(
    () =>
      indexedQuestions.filter(
        (item) => item.result && !item.result.isCarriedOver && !item.result.isCorrect
      ).length,
    [indexedQuestions]
  );

  const filteredQuestions = useMemo(() => {
    return indexedQuestions.filter((item) => {
      if (effectiveSectionFilter !== 'all' && item.question.levelId !== effectiveSectionFilter) {
        return false;
      }
      if (
        isAttemptMode &&
        outcomeFilter === 'incorrect_only' &&
        (!item.result || item.result.isCarriedOver || item.result.isCorrect)
      ) {
        return false;
      }
      return true;
    });
  }, [indexedQuestions, effectiveSectionFilter, isAttemptMode, outcomeFilter]);

  return (
    <div className="space-y-4">
      {introNote && (
        <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">{introNote}</p>
      )}

      {/* Filter & Count Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {includedLevels.length > 1 ? (
          <div
            role="group"
            aria-label="तहअनुसार प्रश्न छान्नुहोस्"
            className="flex flex-wrap items-center gap-1 p-1 bg-[#F1F5F9] rounded-xl border border-[#E2E8F0]"
          >
            <button
              type="button"
              onClick={() => setSectionFilter('all')}
              className={`px-3 py-1.5 min-h-[36px] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer tabular-nums ${
                effectiveSectionFilter === 'all'
                  ? 'bg-white text-[#172033] shadow-2xs'
                  : 'text-[#475569] hover:text-[#172033]'
              }`}
            >
              सबै ({questions.length})
            </button>
            {includedLevels.map((lvlId) => {
              const lvlCount = questions.filter((q) => q.levelId === lvlId).length;
              return (
                <button
                  key={lvlId}
                  type="button"
                  onClick={() => setSectionFilter(lvlId)}
                  className={`px-3 py-1.5 min-h-[36px] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer tabular-nums ${
                    effectiveSectionFilter === lvlId
                      ? 'bg-white text-[#2563EB] shadow-2xs'
                      : 'text-[#475569] hover:text-[#172033]'
                  }`}
                >
                  {LEVEL_SECTION_LABELS[lvlId]} ({lvlCount})
                </button>
              );
            })}
          </div>
        ) : (
          <span className="text-xs font-semibold text-[#475569] tabular-nums">
            जम्मा प्रश्न: {filteredQuestions.length}
          </span>
        )}

        {isAttemptMode && incorrectCount > 0 && (
          <div
            role="group"
            aria-label="नतिजाअनुसार छान्नुहोस्"
            className="flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-xl border border-[#E2E8F0]"
          >
            <button
              type="button"
              onClick={() => setOutcomeFilter('all')}
              className={`px-3 py-1.5 min-h-[36px] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer tabular-nums ${
                outcomeFilter === 'all'
                  ? 'bg-white text-[#172033] shadow-2xs'
                  : 'text-[#475569] hover:text-[#172033]'
              }`}
            >
              सबै प्रश्न ({questions.length})
            </button>
            <button
              type="button"
              onClick={() => setOutcomeFilter('incorrect_only')}
              className={`px-3 py-1.5 min-h-[36px] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer tabular-nums ${
                outcomeFilter === 'incorrect_only'
                  ? 'bg-white text-[#B91C1C] shadow-2xs'
                  : 'text-[#475569] hover:text-[#172033]'
              }`}
            >
              गलत मात्र ({incorrectCount})
            </button>
          </div>
        )}
      </div>

      {/* Question Cards List */}
      <div className={`space-y-3.5 ${listMaxHeightClass ?? ''}`}>
        {filteredQuestions.length === 0 ? (
          <div className="p-5 rounded-xl bg-[#F8FAFC] border border-[#E5EAF2] text-xs sm:text-sm text-[#475569] text-center">
            यो छनोटअनुसार देखाउनुपर्ने प्रश्न भेटिएन।
          </div>
        ) : (
          filteredQuestions.map(({ question: q, displayNumber, result }) => {
            const isCarried = Boolean(result?.isCarriedOver);
            const selectedSet = new Set(result?.selectedIndices ?? []);
            const correctSet = new Set(q.correctOptionIndices);

            const cardBorderClass = result
              ? result.isCarriedOver || result.isCorrect
                ? 'border-[#86EFAC]'
                : 'border-[#FCA5A5]'
              : 'border-[#E5EAF2]';

            return (
              <article
                key={q.id}
                className={`p-4 sm:p-5 rounded-xl border bg-white space-y-3 ${cardBorderClass}`}
              >
                {/* Clean unboxed typographic metadata + status */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5 text-[#475569] tabular-nums">
                    <span className="font-bold text-[#172033]">प्रश्न {displayNumber}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-[#2563EB]">
                      {LEVEL_SECTION_LABELS[q.levelId]}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{q.moduleTitle}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#64748B]">{QUESTION_TYPE_LABELS[q.type]}</span>
                  </div>

                  {result ? (
                    <span
                      className={`inline-flex items-center gap-1 font-bold shrink-0 ${
                        result.isCarriedOver || result.isCorrect
                          ? 'text-[#15803D]'
                          : 'text-[#B91C1C]'
                      }`}
                    >
                      {result.isCarriedOver ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>अघिल्लो उत्तीर्ण (स्वतः मान्य)</span>
                        </>
                      ) : result.isCorrect ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>सही</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>गलत</span>
                        </>
                      )}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-semibold text-[#15803D] shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>उत्तर कुञ्जी</span>
                    </span>
                  )}
                </div>

                <h4 className="font-semibold text-xs sm:text-sm text-[#172033] leading-relaxed">
                  {q.prompt}
                </h4>

                {isCarried && (
                  <p className="text-xs text-[#166534] bg-[#F0FDF4] border border-[#BBF7D0] px-3 py-2 rounded-lg leading-relaxed">
                    यो खण्ड पहिले नै उत्तीर्ण गरिसकिएकाले पुनः परीक्षा दिनु परेन र अघिल्लो उत्तीर्ण अङ्क स्वतः गणना गरिएको छ। तल आधिकारिक उत्तर र व्याख्या देखाइएको छ।
                  </p>
                )}

                {/* Full Options with explicit right & wrong indicators */}
                <ul className="space-y-2" aria-label={`प्रश्न ${displayNumber} का विकल्पहरू`}>
                  {q.options.map((optText, optIdx) => {
                    const isRight = correctSet.has(optIdx);
                    const wasPicked = !isCarried && selectedSet.has(optIdx);
                    const optionLetter = OPTION_LETTERS[optIdx] ?? String(optIdx + 1);

                    let containerStyle = 'bg-[#FEF2F2]/60 border-[#FECACA]/80 text-[#7F1D1D]';
                    let badgeText = 'गलत विकल्प';
                    let badgeTextStyle = 'text-[#991B1B]';

                    if (isRight) {
                      containerStyle =
                        'bg-[#F0FDF4] border-[#86EFAC] text-[#14532D] font-semibold';
                      badgeText = wasPicked ? 'सही उत्तर · तपाईँको छनोट' : 'सही उत्तर';
                      badgeTextStyle = 'text-[#15803D]';
                    } else if (wasPicked) {
                      containerStyle =
                        'bg-[#FEF2F2] border-[#F87171] text-[#7F1D1D] font-semibold';
                      badgeText = 'तपाईँको छनोट · गलत';
                      badgeTextStyle = 'text-[#B91C1C]';
                    }

                    return (
                      <li
                        key={`${q.id}-opt-${optIdx}`}
                        className={`px-3.5 py-2.5 rounded-lg border text-xs sm:text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${containerStyle}`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          {isRight ? (
                            <CheckCircle2
                              className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                          ) : (
                            <XCircle
                              className={`w-4 h-4 shrink-0 mt-0.5 ${
                                wasPicked ? 'text-[#B91C1C]' : 'text-[#DC2626]'
                              }`}
                              aria-hidden="true"
                            />
                          )}
                          <span className="leading-relaxed">
                            <span className="font-mono font-bold mr-1.5 tabular-nums">
                              {optionLetter}.
                            </span>
                            {optText}
                          </span>
                        </div>
                        <span
                          className={`text-[11px] font-bold whitespace-nowrap shrink-0 pl-6 sm:pl-0 ${badgeTextStyle}`}
                        >
                          {badgeText}
                        </span>
                      </li>
                    );
                  })}
                </ul>

                {/* Nepali Explanation */}
                <div className="bg-[#F8FAFC] border border-[#E5EAF2] rounded-lg px-3.5 py-2.5 text-xs text-[#334155] leading-relaxed flex items-start gap-2">
                  <BookOpen
                    className="w-3.5 h-3.5 text-[#2563EB] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <p>
                    <strong className="text-[#172033]">व्याख्या:</strong> {q.explanation}
                  </p>
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
