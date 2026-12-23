import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Edit3,
  Eye,
  FileCheck2,
  Save,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { CourseLevel, CourseModule } from '../../data/platformContent';
import {
  getModuleApplyPrompt,
  STAGE_STATUS_LABELS,
  validateApplyFormInput,
} from '../../lib/progress/coursePlayerController';
import {
  APPLY_SUMMARY_MAX_CHARS,
  APPLY_SUMMARY_MIN_NON_WHITESPACE_CHARS,
  getNonWhitespaceLength,
  ModuleProgressSummary,
  PersistedModuleProgressRecord,
} from '../../lib/progress/progressEngine';

interface ModuleApplyPanelProps {
  level: CourseLevel;
  moduleIndex: number;
  module: CourseModule;
  moduleSummary: ModuleProgressSummary;
  persistedRecord: PersistedModuleProgressRecord | null;
  isOnline: boolean;
  busy: boolean;
  noticeMessage: string | null;
  errorMessage: string | null;
  onSaveApply: (input: {
    summary: string;
    checklistDone: boolean;
    capstoneReviewConfirmed?: boolean;
    submit: boolean;
  }) => Promise<boolean>;
  onClearMessages: () => void;
}

export function ModuleApplyPanel({
  level,
  moduleIndex,
  module,
  moduleSummary,
  persistedRecord,
  isOnline,
  busy,
  noticeMessage,
  errorMessage,
  onSaveApply,
  onClearMessages,
}: ModuleApplyPanelProps) {
  const applyStatus = moduleSummary.stages.apply.status;
  const isCompleted = applyStatus === 'completed';
  const isCapstoneModule = moduleSummary.applySubProgress.capstoneReviewRequired;

  const promptMeta = useMemo(
    () => getModuleApplyPrompt(level, moduleIndex, module),
    [level, moduleIndex, module]
  );

  const [summary, setSummary] = useState(persistedRecord?.applySummary ?? '');
  const [checklistDone, setChecklistDone] = useState(
    Boolean(persistedRecord?.applyChecklistDone)
  );
  const [capstoneReviewConfirmed, setCapstoneReviewConfirmed] = useState(
    Boolean(persistedRecord?.capstoneReviewConfirmed)
  );
  const [isEditing, setIsEditing] = useState(!isCompleted);
  const [previewMode, setPreviewMode] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const recordKey = `${level.id}__m${moduleIndex}__${persistedRecord?.updatedAt ?? 'none'}__${applyStatus}`;

  useEffect(() => {
    setSummary(persistedRecord?.applySummary ?? '');
    setChecklistDone(Boolean(persistedRecord?.applyChecklistDone));
    setCapstoneReviewConfirmed(Boolean(persistedRecord?.capstoneReviewConfirmed));
    setIsEditing(applyStatus !== 'completed');
    setPreviewMode(false);
    setLocalError(null);
  }, [recordKey, applyStatus, persistedRecord]);

  const nonWsLen = getNonWhitespaceLength(summary);
  const meetsMinLength = nonWsLen >= APPLY_SUMMARY_MIN_NON_WHITESPACE_CHARS;

  const handleSaveDraft = async () => {
    setLocalError(null);
    onClearMessages();
    const trimmedCheck = summary.trim();
    if (trimmedCheck.length > APPLY_SUMMARY_MAX_CHARS) {
      setLocalError(
        `मस्यौदा अधिकतम ${APPLY_SUMMARY_MAX_CHARS} अक्षरभित्र हुनुपर्छ।`
      );
      return;
    }
    await onSaveApply({
      summary,
      checklistDone,
      capstoneReviewConfirmed: isCapstoneModule ? capstoneReviewConfirmed : false,
      submit: false,
    });
  };

  const handleSubmitApply = async () => {
    setLocalError(null);
    onClearMessages();
    const check = validateApplyFormInput({
      summary,
      checklistDone,
      isCapstoneModule,
      capstoneReviewConfirmed,
    });
    if (!check.valid) {
      setLocalError(
        check.errorMessage ??
          'Apply चरण बुझाउन सबै आवश्यक शर्तहरू पूरा गर्नुहोस्।'
      );
      return;
    }
    const ok = await onSaveApply({
      summary,
      checklistDone,
      capstoneReviewConfirmed: isCapstoneModule ? capstoneReviewConfirmed : false,
      submit: true,
    });
    if (ok) {
      setPreviewMode(false);
      setIsEditing(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[#2563EB] flex items-center gap-1.5 tabular-nums">
            <FileCheck2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              Apply चरण (मोड्युल ०{moduleIndex + 1}) · स्थिति:{' '}
              {STAGE_STATUS_LABELS[applyStatus]}
            </span>
          </p>
          <h3 className="font-display text-xl font-medium text-[#172033]">
            {promptMeta.heading}
          </h3>
        </div>

        <span
          className={`text-xs font-semibold tabular-nums ${
            isCompleted
              ? 'text-[#15803D]'
              : applyStatus === 'in_progress'
                ? 'text-[#D97706]'
                : 'text-[#64748B]'
          }`}
        >
          {nonWsLen}/{APPLY_SUMMARY_MIN_NON_WHITESPACE_CHARS}+ अक्षर (खाली स्थान बाहेक) ·{' '}
          {summary.length}/{APPLY_SUMMARY_MAX_CHARS}
        </span>
      </div>

      <div className="p-4 rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] space-y-2 text-sm text-[#172033] leading-relaxed">
        <p className="font-semibold text-[#172033] text-xs">
          मोड्युल Apply निर्देशन (Module-Specific Prompt):
        </p>
        <p>{promptMeta.instruction}</p>
      </div>

      {isCapstoneModule && level.capstone && (
        <div className="p-4 rounded-xl bg-[#FFFBEB] border border-[#D97706]/35 space-y-2 text-xs sm:text-sm text-[#172033] leading-relaxed">
          <p className="font-semibold text-[#92400E] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#D97706] shrink-0" aria-hidden="true" />
            <span>Capstone मानवीय समीक्षा आवश्यकता (Module 0{moduleIndex + 1})</span>
          </p>
          <p>{level.capstone.reviewNote}</p>
        </div>
      )}

      {isCompleted && !isEditing ? (
        <div className="p-5 rounded-xl bg-[#F0FDF4] border border-[#15803D]/30 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#15803D]">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>यो मोड्युलको Apply प्रतिबिम्ब बुझाइसकिएको छ</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setIsEditing(true);
                setPreviewMode(false);
                setLocalError(null);
                onClearMessages();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] text-xs font-semibold text-[#172033] bg-white hover:bg-[#F7F9FC] border border-[#E5EAF2] rounded-lg cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
            >
              <Edit3 className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
              <span>सम्पादन गर्नुहोस् (Edit Reflection)</span>
            </button>
          </div>

          <div className="p-4 rounded-lg bg-white border border-[#E5EAF2] text-sm text-[#172033] whitespace-pre-wrap leading-relaxed">
            {persistedRecord?.applySummary || summary}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-[#15803D] font-medium">
            <span className="inline-flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              स्व-जाँच पूरा
            </span>
            {isCapstoneModule && (
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                Capstone मानवीय समीक्षा नियम पुष्टि भएको
              </span>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor={`apply-summary-m${moduleIndex}`}
              className="text-xs sm:text-sm font-semibold text-[#172033]"
            >
              तपाईँको व्यावहारिक प्रयोग र प्रतिबिम्ब (Reflection)
            </label>
            <button
              type="button"
              onClick={() => setPreviewMode((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] text-xs font-semibold text-[#2563EB] bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#2563EB]/30 rounded-lg cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
            >
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {previewMode ? 'सम्पादनमा फर्कनुहोस् (Edit)' : 'समीक्षा/पूर्वावलोकन (Preview)'}
              </span>
            </button>
          </div>

          {previewMode ? (
            <div className="p-4 rounded-xl bg-[#F7F9FC] border border-[#2563EB]/35 space-y-3">
              <p className="text-xs font-semibold text-[#2563EB]">
                बुझाउनु अघिको समीक्षा (Pre-Submission Review)
              </p>
              <div className="p-3.5 rounded-lg bg-white border border-[#E5EAF2] text-sm text-[#172033] whitespace-pre-wrap leading-relaxed min-h-[88px]">
                {summary.trim() || 'अहिलेसम्म पाठ लेखिएको छैन।'}
              </div>
              <p className="text-xs text-[#64748B] tabular-nums">
                खाली स्थान बाहेक अक्षर: {nonWsLen} / न्यूनतम {APPLY_SUMMARY_MIN_NON_WHITESPACE_CHARS} ·{' '}
                स्व-जाँच: {checklistDone ? 'पुष्टि भएको' : 'बाँकी'}
                {isCapstoneModule
                  ? ` · Capstone समीक्षा: ${capstoneReviewConfirmed ? 'पुष्टि भएको' : 'बाँकी'}`
                  : ''}
              </p>
            </div>
          ) : (
            <textarea
              id={`apply-summary-m${moduleIndex}`}
              rows={4}
              maxLength={APPLY_SUMMARY_MAX_CHARS}
              value={summary}
              onChange={(e) => {
                setSummary(e.target.value);
                setLocalError(null);
                onClearMessages();
              }}
              placeholder={promptMeta.placeholder}
              className="w-full px-4 py-3 text-base sm:text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] text-[#172033] placeholder:text-[#64748B]/70 focus:outline-none focus:border-[#2563EB] focus:bg-white focus-visible:ring-2 focus-visible:ring-[#2563EB] leading-relaxed"
            />
          )}

          <div className="space-y-1.5 pt-1">
            <label className="flex items-start gap-3 py-2 min-h-[44px] text-xs sm:text-sm text-[#172033] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={checklistDone}
                onChange={(e) => {
                  setChecklistDone(e.target.checked);
                  setLocalError(null);
                  onClearMessages();
                }}
                className="mt-0.5 h-5 w-5 shrink-0 rounded border-[#CBD5E1] text-[#2563EB] focus:ring-[#2563EB] focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2"
              />
              <span>{promptMeta.checklistLabel}</span>
            </label>

            {isCapstoneModule && promptMeta.capstoneReviewLabel && (
              <label className="flex items-start gap-3 py-2 min-h-[44px] text-xs sm:text-sm text-[#172033] font-medium cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={capstoneReviewConfirmed}
                  onChange={(e) => {
                    setCapstoneReviewConfirmed(e.target.checked);
                    setLocalError(null);
                    onClearMessages();
                  }}
                  className="mt-0.5 h-5 w-5 shrink-0 rounded border-[#CBD5E1] text-[#2563EB] focus:ring-[#2563EB] focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2"
                />
                <span>{promptMeta.capstoneReviewLabel}</span>
              </label>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span
              className={`text-xs font-medium tabular-nums ${
                meetsMinLength ? 'text-[#15803D]' : 'text-[#64748B]'
              }`}
            >
              {meetsMinLength
                ? `न्यूनतम ${APPLY_SUMMARY_MIN_NON_WHITESPACE_CHARS} अक्षर पूरा भयो (${nonWsLen} अक्षर)`
                : `पूरा गर्न थप ${APPLY_SUMMARY_MIN_NON_WHITESPACE_CHARS - nonWsLen} अक्षर आवश्यक छ`}
            </span>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSaveDraft()}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs sm:text-sm font-medium text-[#172033] bg-[#F7F9FC] hover:bg-[#F1F5FB] border border-[#E5EAF2] rounded-xl cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
              >
                <Save className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                <span>{busy ? 'सुरक्षित हुँदैछ...' : 'मस्यौदा राख्नुहोस् (Draft)'}</span>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSubmitApply()}
                className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-xs sm:text-sm font-semibold text-[#172033] bg-[#F4A62A] hover:bg-[#E5981D] rounded-xl cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#142B4A]"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                <span>
                  {busy
                    ? 'बुझाइँदैछ...'
                    : isCompleted
                      ? 'परिमार्जित Apply अद्यावधिक गर्नुहोस्'
                      : 'Apply चरण बुझाउनुहोस् (Submit)'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {(localError || errorMessage) && (
        <p role="alert" aria-live="assertive" aria-atomic="true" className="text-xs sm:text-sm font-medium text-[#DC2626] flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{localError ?? errorMessage}</span>
        </p>
      )}

      {noticeMessage && !localError && (
        <p role="status" aria-live="polite" aria-atomic="true" className="text-xs sm:text-sm font-medium text-[#15803D] flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{noticeMessage}</span>
        </p>
      )}

      <p className="text-xs text-[#64748B] flex items-start gap-2 leading-relaxed">
        <Database className="w-3.5 h-3.5 text-[#2563EB] shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          यो मोड्युल Apply प्रतिबिम्ब स्थानीय IndexedDB (`moduleProgress`) मा{' '}
          {isOnline ? 'तुरुन्त सुरक्षित हुन्छ' : 'अफलाइन अवस्थामै सुरक्षित हुन्छ'}।
        </span>
      </p>
    </div>
  );
}
