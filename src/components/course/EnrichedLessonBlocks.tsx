import { Fragment, ReactNode, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  Eye,
  FileCheck2,
  HelpCircle,
  Lightbulb,
  ListOrdered,
  Sparkles,
  TerminalSquare,
} from 'lucide-react';
import type { EnrichedLessonContent } from '../../data/enrichedLessonContent';
import { copyTextToClipboard, selectElementText } from '../../lib/clipboard';

function renderInlineMarkdown(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const tokenRegex = /(\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={`b-${keyIdx++}`} className="font-semibold text-[#172033]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={`i-${keyIdx++}`} className="italic text-[#172033]">
          {token.slice(1, -1)}
        </em>
      );
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

export function EnrichedNotesRenderer({ markdown }: { markdown: string }) {
  const lines = markdown.split(/\r?\n/);
  const blocks: ReactNode[] = [];
  let bulletItems: string[] = [];
  let numberedItems: string[] = [];
  let blockKey = 0;

  const flushLists = () => {
    if (bulletItems.length > 0) {
      const items = [...bulletItems];
      bulletItems = [];
      blocks.push(
        <ul key={`ul-${blockKey++}`} className="space-y-2 pl-1 text-sm sm:text-[15px] text-[#172033] leading-relaxed">
          {items.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2.5">
              <span className="text-[#2563EB] font-bold mt-0.5 shrink-0" aria-hidden="true">
                ·
              </span>
              <span>{renderInlineMarkdown(item)}</span>
            </li>
          ))}
        </ul>
      );
    }

    if (numberedItems.length > 0) {
      const items = [...numberedItems];
      numberedItems = [];
      blocks.push(
        <ol key={`ol-${blockKey++}`} className="space-y-2 pl-1 text-sm sm:text-[15px] text-[#172033] leading-relaxed">
          {items.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2.5">
              <span className="font-semibold text-[#2563EB] tabular-nums shrink-0 min-w-[1.25rem]">
                {idx + 1}.
              </span>
              <span>{renderInlineMarkdown(item)}</span>
            </li>
          ))}
        </ol>
      );
    }
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      flushLists();
      continue;
    }

    if (trimmed.startsWith('### ')) {
      flushLists();
      blocks.push(
        <h5
          key={`h3-${blockKey++}`}
          className="font-display text-base sm:text-lg font-semibold text-[#172033] pt-3 border-t border-[#E5EAF2] first:pt-0 first:border-t-0"
        >
          {trimmed.slice(4)}
        </h5>
      );
      continue;
    }

    if (trimmed.startsWith('#### ')) {
      flushLists();
      blocks.push(
        <h6
          key={`h4-${blockKey++}`}
          className="font-display text-sm sm:text-base font-semibold text-[#2563EB] pt-2"
        >
          {trimmed.slice(5)}
        </h6>
      );
      continue;
    }

    if (trimmed.startsWith('- ') || trimmed.startsWith('• ')) {
      if (numberedItems.length > 0) flushLists();
      bulletItems.push(trimmed.slice(2).trim());
      continue;
    }

    const numberedMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
    if (numberedMatch) {
      if (bulletItems.length > 0) flushLists();
      numberedItems.push(numberedMatch[2].trim());
      continue;
    }

    flushLists();
    blocks.push(
      <p key={`p-${blockKey++}`} className="text-sm sm:text-[15px] text-[#172033] leading-relaxed">
        {renderInlineMarkdown(trimmed)}
      </p>
    );
  }

  flushLists();

  return <div className="space-y-3">{blocks}</div>;
}

export function EnrichedDetailedNotesBlock({ enriched }: { enriched: EnrichedLessonContent }) {
  if (enriched.detailedNotesMarkdown.trim().length === 0) return null;
  return (
    <div className="p-5 sm:p-6 rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] space-y-4">
      <div className="flex items-center gap-2">
        <BookOpen className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />
        <h4 className="font-display text-base font-semibold text-[#172033]">
          विस्तृत पाठ व्याख्या (Detailed Study Material)
        </h4>
      </div>
      <EnrichedNotesRenderer markdown={enriched.detailedNotesMarkdown} />
    </div>
  );
}

export function EnrichedExamplesAndStepsBlock({ enriched }: { enriched: EnrichedLessonContent }) {
  if (enriched.examples.length === 0 && enriched.stepByStepGuide.length === 0) return null;
  return (
    <div className="space-y-6">
      {/* Examples Section */}
      {enriched.examples.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Lightbulb className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />
            <h4 className="font-display text-base font-semibold text-[#172033]">
              व्यावहारिक उदाहरणहरू ({enriched.examples.length})
            </h4>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {enriched.examples.map((ex) => (
              <div
                key={ex.title}
                className="p-4 rounded-xl bg-white border border-[#E5EAF2] space-y-2.5 text-xs sm:text-sm"
              >
                <p className="font-display font-semibold text-[#172033]">{ex.title}</p>
                <div className="space-y-1.5 text-[#172033] leading-relaxed">
                  <p>
                    <strong className="text-[#2563EB]">अवस्था:</strong> {ex.situation}
                  </p>
                  <p>
                    <strong className="text-[#172033]">चुनौती:</strong> {ex.problem}
                  </p>
                  <p>
                    <strong className="text-[#172033]">AI प्रयोग:</strong> {ex.aiHelp}
                  </p>
                  <p>
                    <strong className="text-[#15803D]">अपेक्षित नतिजा:</strong> {ex.expectedResult}
                  </p>
                  <p className="text-xs text-[#92400E] bg-[#FFFBEB] border border-[#D97706]/25 rounded-lg p-2">
                    <strong>सावधानी:</strong> {ex.precautions}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Step-by-Step Guide */}
      {enriched.stepByStepGuide.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <ListOrdered className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />
            <h4 className="font-display text-base font-semibold text-[#172033]">
              चरणबद्ध कार्यविधि (Step-by-Step Guide)
            </h4>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {enriched.stepByStepGuide.map((step) => (
              <div
                key={step.stepNumber}
                className="p-4 rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] space-y-1"
              >
                <p className="text-xs font-semibold text-[#2563EB] tabular-nums">
                  चरण {step.stepNumber} · {step.title}
                </p>
                <p className="text-xs sm:text-sm text-[#172033] leading-relaxed">
                  {step.instruction}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function EnrichedDemosAndCasesBlock({ enriched }: { enriched: EnrichedLessonContent }) {
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [copyFeedback, setCopyFeedback] = useState<{
    index: number;
    ok: boolean;
    message: string;
  } | null>(null);
  const promptBoxRefs = useRef<Record<number, HTMLDivElement | null>>({});

  const handleCopyPrompt = async (prompt: string, index: number) => {
    const result = await copyTextToClipboard(prompt);
    if (result.ok) {
      setCopiedIndex(index);
      setCopyFeedback({ index, ok: true, message: result.message });
      window.setTimeout(() => {
        setCopiedIndex((prev) => (prev === index ? null : prev));
        setCopyFeedback((prev) => (prev?.index === index ? null : prev));
      }, 2500);
    } else {
      setCopiedIndex(null);
      setCopyFeedback({ index, ok: false, message: result.message });
      // Automatically select the text in the prompt box as an ergonomic fallback
      const box = promptBoxRefs.current[index];
      if (box) {
        selectElementText(box);
      }
    }
  };

  const handleManualSelect = (index: number) => {
    const box = promptBoxRefs.current[index];
    if (box) {
      selectElementText(box);
    }
  };

  if (enriched.practicalDemonstrations.length === 0 && enriched.caseStudies.length === 0) {
    return null;
  }

  return (
    <div className="space-y-6">
      {/* Practical Demonstrations with Copyable Prompts */}
      {enriched.practicalDemonstrations.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <TerminalSquare className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />
            <h4 className="font-display text-base font-semibold text-[#172033]">
              प्रयोगात्मक अभ्यास र नमुना Prompt (Practical Demonstrations)
            </h4>
          </div>
          <div className="space-y-4">
            {enriched.practicalDemonstrations.map((demo, idx) => {
              const feedback = copyFeedback?.index === idx ? copyFeedback : null;
              return (
                <div
                  key={demo.title}
                  className="p-4 sm:p-5 rounded-xl bg-[#EFF6FF]/50 border border-[#2563EB]/30 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-[#172033]">{demo.title}</p>
                      <p className="text-xs text-[#2563EB] mt-0.5">
                        {demo.toolFeature} · लक्ष्य: {demo.goal}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleCopyPrompt(demo.copyPastePrompt, idx)}
                      aria-label={`Prompt ${idx + 1} कपी गर्नुहोस्`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] text-xs font-semibold text-[#172033] bg-white hover:bg-[#F7F9FC] border border-[#E5EAF2] rounded-lg cursor-pointer shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:ring-offset-2"
                    >
                      {copiedIndex === idx ? (
                        <Fragment>
                          <Check className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />
                          <span className="text-[#15803D]">कपी भयो</span>
                        </Fragment>
                      ) : (
                        <Fragment>
                          <Copy className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                          <span>Prompt कपी गर्नुहोस्</span>
                        </Fragment>
                      )}
                    </button>
                  </div>

                  <div
                    ref={(el) => {
                      promptBoxRefs.current[idx] = el;
                    }}
                    tabIndex={0}
                    aria-label={`नमुना Prompt ${idx + 1}: ${demo.title}`}
                    className="p-3.5 rounded-lg bg-white border border-[#E5EAF2] text-xs sm:text-sm text-[#172033] font-mono leading-relaxed break-words select-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
                  >
                    {demo.copyPastePrompt}
                  </div>

                  {feedback && (
                    <div
                      role={feedback.ok ? 'status' : 'alert'}
                      aria-live={feedback.ok ? 'polite' : 'assertive'}
                      aria-atomic="true"
                      className={`p-2.5 rounded-lg text-xs font-medium flex flex-wrap items-center justify-between gap-2 ${
                        feedback.ok
                          ? 'bg-[#F0FDF4] border border-[#15803D]/30 text-[#15803D]'
                          : 'bg-[#FEF2F2] border border-[#DC2626]/30 text-[#DC2626]'
                      }`}
                    >
                      <span>{feedback.message}</span>
                      {!feedback.ok && (
                        <button
                          type="button"
                          onClick={() => handleManualSelect(idx)}
                          className="underline font-semibold hover:text-[#172033] cursor-pointer"
                        >
                          म्यानुअल चयन गर्नुहोस् (Select All)
                        </button>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-[#172033]">
                    <p>
                      <strong className="text-[#172033]">अपेक्षित नतिजा:</strong>{' '}
                      {demo.expectedOutput}
                    </p>
                    <p>
                      <strong className="text-[#2563EB]">जाँच विधि:</strong> {demo.evaluationTip}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Illustrative Case Studies */}
      {enriched.caseStudies.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />
            <h4 className="font-display text-base font-semibold text-[#172033]">
              केस स्टडी र परिस्थिति विश्लेषण (Case Studies)
            </h4>
          </div>
          <div className="space-y-3">
            {enriched.caseStudies.map((cs) => (
              <div
                key={cs.title}
                className="p-4 sm:p-5 rounded-xl bg-white border border-[#E5EAF2] space-y-2 text-xs sm:text-sm text-[#172033] leading-relaxed"
              >
                <p className="font-display font-semibold text-[#172033]">{cs.title}</p>
                <p>
                  <strong className="text-[#172033]">पृष्ठभूमि:</strong> {cs.background}
                </p>
                <p>
                  <strong className="text-[#172033]">समस्या:</strong> {cs.problem}
                </p>
                <p>
                  <strong className="text-[#2563EB]">समाधान अभ्यास:</strong> {cs.aiHelp}
                </p>
                <p>
                  <strong className="text-[#15803D]">परिणाम:</strong> {cs.result}
                </p>
                <p>
                  <strong className="text-[#172033]">मुख्य सिकाइ:</strong> {cs.learningPoints}
                </p>
                <p className="text-xs text-[#64748B] border-t border-[#E5EAF2] pt-2">
                  <strong>दृष्टान्त टिप्पणी र सीमा:</strong> {cs.limitations}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function EnrichedMistakesBlock({ enriched }: { enriched: EnrichedLessonContent }) {
  if (enriched.commonMistakes.length === 0) return null;
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <AlertCircle className="w-4 h-4 text-[#D97706] shrink-0" aria-hidden="true" />
        <h4 className="font-display text-base font-semibold text-[#172033]">
          सामान्य गल्ती र सुधारका उपाय (Common Mistakes to Avoid)
        </h4>
      </div>
      <div className="divide-y divide-[#E5EAF2] rounded-xl border border-[#E5EAF2] bg-[#F7F9FC]">
        {enriched.commonMistakes.map((item) => (
          <div key={item.mistake} className="p-3.5 sm:p-4 space-y-1 text-xs sm:text-sm">
            <p className="font-semibold text-[#92400E]">गल्ती: {item.mistake}</p>
            <p className="text-[#172033]">किन अनुचित छ: {item.whyWrong}</p>
            <p className="text-[#15803D] font-medium">सही अभ्यास: {item.correctPractice}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function EnrichedLearnDetails({ enriched }: { enriched: EnrichedLessonContent }) {
  return (
    <div className="space-y-6 pt-4 border-t border-[#E5EAF2]">
      <EnrichedDetailedNotesBlock enriched={enriched} />
      <EnrichedExamplesAndStepsBlock enriched={enriched} />
      <EnrichedDemosAndCasesBlock enriched={enriched} />
      <EnrichedMistakesBlock enriched={enriched} />
    </div>
  );
}

export function EnrichedTestSupplement({ enriched }: { enriched: EnrichedLessonContent }) {
  const shortAnswerQuestions = enriched.assessmentQuestions.filter(
    (q) => q.type === 'short_answer'
  );
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [draftAnswers, setDraftAnswers] = useState<Record<string, string>>({});

  return (
    <div className="space-y-5 pt-3 border-t border-[#E5EAF2]">
      {/* Revision Summary */}
      {enriched.revisionSummary.length > 0 && (
        <div className="p-4 rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] space-y-2">
          <p className="text-xs font-semibold text-[#2563EB] flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>मुख्य पुनरावलोकन बुँदा (Key Takeaways)</span>
          </p>
          <ul className="space-y-1.5 text-xs sm:text-sm text-[#172033]">
            {enriched.revisionSummary.map((point) => (
              <li key={point} className="flex items-start gap-2">
                <span className="text-[#2563EB] font-bold" aria-hidden="true">
                  ·
                </span>
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Interactive Short Answer Self-Check */}
      {shortAnswerQuestions.length > 0 && (
        <div className="p-4 sm:p-5 rounded-xl bg-[#EFF6FF]/60 border border-[#2563EB]/30 space-y-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#2563EB] flex items-center gap-1.5">
              <HelpCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>छोटो उत्तर आत्म-मूल्याङ्कन अभ्यास ({shortAnswerQuestions.length} प्रश्न)</span>
            </p>
            <p className="text-xs text-[#64748B]">
              औपचारिक MCQ/True-False क्विज सुरु गर्नुअघि तलको अभ्यासमा आफ्नो शब्दमा उत्तर लेखी नमुना उत्तरसँग दाँज्नुहोस्।
            </p>
          </div>

          <div className="space-y-3">
            {shortAnswerQuestions.map((sq, idx) => {
              const isShown = Boolean(revealedIds[sq.id]);
              return (
                <div
                  key={sq.id}
                  className="p-3.5 rounded-xl bg-white border border-[#E5EAF2] space-y-2.5"
                >
                  <p className="text-xs sm:text-sm font-semibold text-[#172033]">
                    अभ्यास प्रश्न {idx + 1}: {sq.prompt}
                  </p>
                  <textarea
                    rows={2}
                    value={draftAnswers[sq.id] ?? ''}
                    onChange={(e) =>
                      setDraftAnswers((prev) => ({ ...prev, [sq.id]: e.target.value }))
                    }
                    placeholder="तपाईँको छोटो उत्तर यहाँ अभ्यासका लागि लेख्नुहोस्..."
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg bg-[#F7F9FC] border border-[#E5EAF2] text-[#172033] focus:outline-none focus:border-[#2563EB] focus:bg-white"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setRevealedIds((prev) => ({ ...prev, [sq.id]: !prev[sq.id] }))
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] text-xs font-semibold text-[#2563EB] bg-[#EFF6FF] hover:bg-[#CCFBF1]/60 border border-[#2563EB]/30 rounded-lg cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{isShown ? 'नमुना उत्तर लुकाउनुहोस्' : 'नमुना उत्तर र व्याख्या हेर्नुहोस्'}</span>
                    </button>
                  </div>
                  {isShown && (
                    <div className="p-3 rounded-lg bg-[#F0FDF4] border border-[#15803D]/25 space-y-1 text-xs text-[#172033]">
                      <p>
                        <strong className="text-[#15803D]">नमुना उत्तर:</strong>{' '}
                        {String(sq.correctIndexOrAnswer)}
                      </p>
                      <p className="text-[#64748B]">
                        <strong className="text-[#172033]">व्याख्या:</strong> {sq.explanation}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export function EnrichedApplyTaskGuide({
  applyTask,
}: {
  applyTask: EnrichedLessonContent['applyTask'];
}) {
  return (
    <div className="p-4 sm:p-5 rounded-xl bg-[#EFF6FF]/60 border border-[#2563EB]/30 space-y-3">
      <div className="flex items-center gap-2">
        <ClipboardList className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />
        <h4 className="font-display text-sm sm:text-base font-semibold text-[#172033]">
          {applyTask.title}
        </h4>
      </div>
      <p className="text-xs sm:text-sm text-[#172033] leading-relaxed">{applyTask.instructions}</p>
      <p className="text-xs text-[#2563EB]">
        <strong>अपेक्षित नतिजा:</strong> {applyTask.expectedOutput}
      </p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-[#2563EB]/20 text-xs text-[#172033]">
        <div className="space-y-1">
          <p className="font-semibold text-[#172033] flex items-center gap-1.5">
            <FileCheck2 className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
            <span>पूर्णता मापदण्ड (Criteria)</span>
          </p>
          <ul className="space-y-1">
            {applyTask.completionCriteria.map((c) => (
              <li key={c} className="flex items-start gap-1.5">
                <span className="text-[#2563EB] font-bold" aria-hidden="true">
                  ·
                </span>
                <span>{c}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="space-y-1">
          <p className="font-semibold text-[#172033] flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />
            <span>आत्म-समीक्षा सूची (Self-Review)</span>
          </p>
          <ul className="space-y-1">
            {applyTask.selfReviewChecklist.map((item) => (
              <li key={item} className="flex items-start gap-1.5">
                <span className="text-[#15803D] font-bold" aria-hidden="true">
                  ·
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
