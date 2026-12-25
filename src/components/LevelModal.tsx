import { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  GraduationCap,
  LogIn,
  PlayCircle,
  Save,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  LEARNING_METHOD_STEPS,
  LevelId,
  MethodStepId,
} from '../data/platformContent';
import { useAuth } from '../contexts/AuthContext';
import { useCmsContent } from '../contexts/CmsContentContext';
import { useLanguage } from '../contexts/LanguageContext';
import { LEVEL_BADGE_LABELS, LEVEL_CODES, LEVEL_EN_COPY } from '../i18n/translations';
import { LEVEL_ACCENT_META, REDESIGN_ASSETS } from '../lib/visualAssets';
import { ResilientImage } from './ResilientImage';

interface LevelModalProps {
  levelId: LevelId | null;
  onClose: () => void;
  onOpenCoursePlayer?: (levelId: LevelId) => void;
}

export function LevelModal({ levelId, onClose, onOpenCoursePlayer }: LevelModalProps) {
  const {
    user,
    profile,
    profileLoading,
    profileError,
    enrollments,
    authBusy,
    signInWithGoogle,
    enrollInLevel,
    toggleMethodStep,
    saveLevelNotes,
  } = useAuth();
  const { levels } = useCmsContent();
  const { locale, t, pick } = useLanguage();

  const level = levels.find((l) => l.id === levelId) ?? null;
  const enrollment = level ? enrollments[level.id] : undefined;

  const [notes, setNotes] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (level) {
      setNotes(enrollment?.savedNotes ?? '');
    }
  }, [level?.id, enrollment?.savedNotes]);

  useEffect(() => {
    setSaveFeedback(null);
    setSaveError(null);
  }, [level?.id]);

  useEffect(() => {
    if (!levelId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [levelId, onClose]);

  if (!level) return null;

  const completedSteps = enrollment?.completedSteps ?? [];
  const isCompleted = enrollment?.status === 'completed';

  const isVerifiedUser = Boolean(user && user.emailVerified);
  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;

  const handleEnroll = async () => {
    if (!isVerifiedUser) return;
    if (isOffline) {
      setSaveError(t('levelModal.errOfflineEnroll'));
      return;
    }
    if (profileLoading || !profile || profileError) {
      setSaveError(t('levelModal.errProfileEnroll'));
      return;
    }
    setBusyAction('enroll');
    setSaveFeedback(null);
    setSaveError(null);
    try {
      await enrollInLevel(level.id);
      setSaveFeedback(t('levelModal.enrolledOk'));
    } catch (err) {
      setSaveError(
        err instanceof Error && err.message && !err.message.startsWith('{')
          ? err.message
          : t('levelModal.enrollErr')
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleStep = async (stepId: MethodStepId) => {
    if (!isVerifiedUser || isCompleted) return;
    if (isOffline || profileLoading || !profile) {
      setSaveError(t('levelModal.errStep'));
      return;
    }
    setBusyAction(stepId);
    setSaveFeedback(null);
    setSaveError(null);
    try {
      await toggleMethodStep(level.id, stepId);
    } catch (err) {
      setSaveError(
        err instanceof Error && err.message && !err.message.startsWith('{')
          ? err.message
          : t('levelModal.errStepGeneric')
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveNotes = async () => {
    if (!isVerifiedUser) return;
    if (isOffline) {
      setSaveError(t('levelModal.errOfflineNotes'));
      return;
    }
    if (profileLoading || !profile || profileError) {
      setSaveError(t('levelModal.errProfileNotes'));
      return;
    }
    setBusyAction('notes');
    setSaveFeedback(null);
    setSaveError(null);
    try {
      await saveLevelNotes(level.id, notes);
      setSaveFeedback(t('levelModal.notesSaved'));
    } catch (err) {
      setSaveError(
        err instanceof Error && err.message && !err.message.startsWith('{')
          ? err.message
          : t('levelModal.notesErr')
      );
    } finally {
      setBusyAction(null);
    }
  };

  const enLevelCopy = LEVEL_EN_COPY[level.id];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="level-modal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#080E1C]/70 backdrop-blur-sm safe-pt"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[92dvh] sm:max-h-[90dvh] overflow-y-auto overscroll-contain rounded-t-3xl sm:rounded-2xl bg-white border border-[#E5EAF2] shadow-2xl safe-pb"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-5 sm:px-6 py-4 bg-white/95 backdrop-blur border-b border-[#E5EAF2]">
          <div className="min-w-0">
            <p className={`text-xs font-semibold tabular-nums ${LEVEL_ACCENT_META[level.id].pillText}`}>
              {LEVEL_BADGE_LABELS[locale][level.id]} · {LEVEL_CODES[locale][level.id]} ·{' '}
              {pick(level.formatLabel, enLevelCopy.formatLabel)}
            </p>
            <h2 id="level-modal-title" className="font-display text-lg sm:text-xl font-bold text-[#172033] leading-snug">
              {pick(level.nepaliTitle, level.englishTitle)}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="w-11 h-11 rounded-xl bg-[#F7F9FC] hover:bg-[#F1F5FB] border border-[#E5EAF2] text-[#172033] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-5 aspect-[4/3] rounded-xl overflow-hidden border border-[#E5EAF2] bg-[#0D1B3E]">
              <ResilientImage
                src={
                  level.imagePath.startsWith('https://')
                    ? level.imagePath
                    : REDESIGN_ASSETS.levelCardImage[level.id]
                }
                alt={level.imageAlt}
                fallbackTitle={pick(level.nepaliTitle, level.englishTitle)}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="md:col-span-7 space-y-3">
              {level.audienceNote && (
                <div className={`flex items-start gap-2 text-xs font-medium text-[#172033] ${LEVEL_ACCENT_META[level.id].surfaceTint} border border-[#E5EAF2] rounded-xl px-3 py-2`}>
                  <GraduationCap className={`w-4 h-4 ${LEVEL_ACCENT_META[level.id].pillText} shrink-0 mt-0.5`} aria-hidden="true" />
                  <span>{pick(level.audienceNote, enLevelCopy.audienceNote ?? level.audienceNote)}</span>
                </div>
              )}
              <p className="text-sm sm:text-base text-[#334155] leading-relaxed">
                {pick(level.detailedSummary, enLevelCopy.detailedSummary)}
              </p>
              <p className="text-sm text-[#334155] pt-1">
                <strong className="text-[#172033]">{t('levelModal.outcomeLabel')}:</strong>{' '}
                {pick(level.practicalOutcome, enLevelCopy.practicalOutcome)}
              </p>
              {onOpenCoursePlayer && (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenCoursePlayer(level.id);
                    }}
                    className={`inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white ${LEVEL_ACCENT_META[level.id].buttonBg} ${LEVEL_ACCENT_META[level.id].buttonHover} rounded-xl transition-colors cursor-pointer leading-snug shadow-xs`}
                  >
                    <PlayCircle className="w-4 h-4" aria-hidden="true" />
                    <span>{t('levelModal.openPlayer')}</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Syllabus Modules */}
          <div className="space-y-3">
            <h3 className="font-display text-base font-medium text-[#172033]">
              {t('levelModal.lessonsHeading', { count: level.modules.length })}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {level.modules.map((mod, idx) => (
                <div
                  key={mod.title}
                  className="p-4 rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] space-y-2"
                >
                  <p className="text-xs font-semibold text-[#2563EB] tabular-nums">
                    {t('levelModal.modulePrefix', { num: `0${idx + 1}` })}
                  </p>
                  <p className="font-display text-sm font-semibold text-[#172033] leading-snug">
                    {mod.title}
                  </p>
                  <p className="text-xs text-[#172033] leading-relaxed">{mod.detail}</p>
                  {mod.topics && mod.topics.length > 0 && (
                    <ul className="pt-1.5 border-t border-[#E5EAF2] space-y-1 text-xs text-[#64748B]">
                      {mod.topics.map((topic) => (
                        <li key={topic} className="flex items-start gap-2">
                          <span className="text-[#2563EB] mt-0.5 font-bold" aria-hidden="true">
                            ·
                          </span>
                          <span>{topic}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Capstone Project (when provided) */}
          {level.capstone && (
            <div className="p-5 sm:p-6 rounded-xl bg-[#EFF6FF] border border-[#2563EB]/35 space-y-4">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-[#2563EB]">{level.capstone.title}</p>
                <h3 className="font-display text-lg font-semibold text-[#172033]">
                  {t('levelModal.exampleProject', { title: level.capstone.exampleTitle })}
                </h3>
                <p className="text-sm text-[#172033] leading-relaxed">
                  {level.capstone.description}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs sm:text-sm text-[#172033]">
                {level.capstone.deliverables.map((item) => (
                  <div key={item} className="flex items-start gap-2">
                    <CheckCircle2
                      className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-[#2563EB]/20 flex items-start gap-2.5 text-xs sm:text-sm text-[#172033] leading-relaxed">
                <ShieldCheck className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" aria-hidden="true" />
                <span>{level.capstone.reviewNote}</span>
              </div>
            </div>
          )}

          {/* Interactive 5-Step Progress Tracker */}
          <div className="p-5 rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-medium text-[#172033]">
                  {t('levelModal.trackerHeading')}
                </h3>
                <p className="text-xs text-[#64748B]">
                  {t('levelModal.trackerSub')}
                </p>
              </div>
              {!user ? (
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  disabled={authBusy}
                  className="inline-flex items-center gap-2 px-4 py-2 min-h-[44px] text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('levelModal.loginToTrack')}</span>
                </button>
              ) : !enrollment ? (
                <button
                  type="button"
                  onClick={() => void handleEnroll()}
                  disabled={busyAction === 'enroll'}
                  className="px-4 py-2 min-h-[44px] text-xs font-semibold text-[#172033] bg-[#F4A62A] hover:bg-[#E5981D] rounded-lg cursor-pointer disabled:opacity-60"
                >
                  {busyAction === 'enroll' ? t('levelModal.startingLevel') : t('levelModal.startLevel')}
                </button>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#15803D] tabular-nums">
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  {t('levelModal.stepsDone', { done: completedSteps.length })}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {LEARNING_METHOD_STEPS.map((step) => {
                const checked = completedSteps.includes(step.id);
                return (
                  <button
                    key={step.id}
                    type="button"
                    disabled={!user || isCompleted || busyAction === step.id}
                    onClick={() => void handleToggleStep(step.id)}
                    className={`p-3 rounded-lg border text-left transition-colors ${
                      checked
                        ? 'bg-[#EFF6FF] border-[#2563EB] text-[#172033]'
                        : 'bg-white border-[#E5EAF2] text-[#172033] hover:border-[#2563EB]/40'
                    } ${!user || isCompleted ? 'opacity-80 cursor-default' : 'cursor-pointer'}`}
                  >
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <span className="text-xs font-semibold text-[#2563EB] tabular-nums">
                        {step.order}
                      </span>
                      {checked && <Check className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />}
                    </div>
                    <p className="text-xs font-medium">{pick(step.nepaliLabel, step.englishLabel)}</p>
                  </button>
                );
              })}
            </div>

            {user && (
              <div className="pt-3 border-t border-[#E5EAF2] space-y-2">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#172033]">
                    {t('levelModal.notesLabel', { max: BLUEPRINT_LIMITS.SAVED_NOTES_MAX })}
                  </span>
                  <textarea
                    rows={2}
                    maxLength={BLUEPRINT_LIMITS.SAVED_NOTES_MAX}
                    value={notes}
                    onChange={(e) => {
                      setNotes(e.target.value);
                      setSaveFeedback(null);
                      setSaveError(null);
                    }}
                    placeholder={t('levelModal.notesPlaceholder')}
                    className="w-full px-3 py-2 text-base sm:text-sm rounded-lg bg-white border border-[#E5EAF2] text-[#172033] placeholder:text-[#64748B]/70 focus:outline-none focus:border-[#2563EB]"
                  />
                </label>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    {saveFeedback && (
                      <span role="status" className="text-xs font-medium text-[#15803D]">
                        {saveFeedback}
                      </span>
                    )}
                    {saveError && (
                      <span role="alert" className="text-xs font-medium text-[#DC2626]">
                        {saveError}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleSaveNotes()}
                    disabled={busyAction === 'notes' || profileLoading || !profile || isOffline}
                    className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[44px] text-xs font-semibold text-[#172033] bg-white hover:bg-[#F1F5FB] border border-[#E5EAF2] rounded-lg cursor-pointer disabled:opacity-60"
                  >
                    <Save className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                    <span>{busyAction === 'notes' ? t('common.saving') : t('levelModal.saveNote')}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
