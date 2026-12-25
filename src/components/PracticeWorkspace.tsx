import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  Circle,
  GraduationCap,
  Layers,
  LayoutDashboard,
  LogIn,
} from 'lucide-react';
import { LevelId } from '../data/platformContent';
import {
  getPracticeActivitiesForLevel,
  PRACTICE_TYPE_META,
  PracticeActivityType,
} from '../data/practiceActivities';
import { useAuth } from '../contexts/AuthContext';
import { useCmsContent } from '../contexts/CmsContentContext';
import { usePracticeSession } from '../hooks/usePracticeSession';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { ActivityRunner } from './practice/ActivityRunner';
import { SyncStatusIndicator } from './practice/SyncStatusIndicator';
import { NetworkStatusBadge } from './pwa/NetworkStatusBar';
import { useLanguage } from '../contexts/LanguageContext';

interface PracticeWorkspaceProps {
  levelId: LevelId;
  initialActivityId?: string;
  onChangeLevel: (levelId: LevelId, activityId?: string) => void;
  onBackToLesson: (levelId: LevelId, lessonId?: string) => void;
  onBackToCatalogue: () => void;
  onBackToDashboard: () => void;
}

const FILTER_OPTIONS_NE: Array<{ id: 'all' | PracticeActivityType; label: string }> = [
  { id: 'all', label: 'सबै' },
  { id: 'prompt', label: 'Prompt' },
  { id: 'scenario', label: 'परिस्थिति' },
  { id: 'short_answer', label: 'छोटो उत्तर' },
  { id: 'document_task', label: 'सामग्री कार्य' },
  { id: 'workflow', label: 'कार्यप्रवाह' },
  { id: 'reflection', label: 'चिन्तन' },
];

const FILTER_OPTIONS_EN: Array<{ id: 'all' | PracticeActivityType; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'prompt', label: 'Prompt' },
  { id: 'scenario', label: 'Scenario' },
  { id: 'short_answer', label: 'Short Answer' },
  { id: 'document_task', label: 'Document Task' },
  { id: 'workflow', label: 'Workflow' },
  { id: 'reflection', label: 'Reflection' },
];

export function PracticeWorkspace({
  levelId,
  initialActivityId,
  onChangeLevel,
  onBackToLesson,
  onBackToCatalogue,
  onBackToDashboard,
}: PracticeWorkspaceProps) {
  const { authBusy, signInWithGoogle } = useAuth();
  const { levels } = useCmsContent();
  const { t, isEnglish } = useLanguage();
  const FILTER_OPTIONS = isEnglish ? FILTER_OPTIONS_EN : FILTER_OPTIONS_NE;
  const onlineState = useOnlineStatus();
  const level = useMemo(
    () => levels.find((l) => l.id === levelId) ?? levels[0],
    [levels, levelId]
  );

  const allActivities = useMemo(() => getPracticeActivitiesForLevel(level.id), [level.id]);
  const [typeFilter, setTypeFilter] = useState<'all' | PracticeActivityType>('all');
  const [mobileRailOpen, setMobileRailOpen] = useState(false);

  const filteredActivities = useMemo(
    () =>
      typeFilter === 'all'
        ? allActivities
        : allActivities.filter((act) => act.type === typeFilter),
    [allActivities, typeFilter]
  );

  const [selectedActivityId, setSelectedActivityId] = useState<string>(
    () =>
      (initialActivityId && allActivities.some((a) => a.id === initialActivityId)
        ? initialActivityId
        : allActivities[0]?.id) ?? ''
  );

  useEffect(() => {
    if (initialActivityId && allActivities.some((a) => a.id === initialActivityId)) {
      setSelectedActivityId(initialActivityId);
    } else if (!allActivities.some((a) => a.id === selectedActivityId)) {
      setSelectedActivityId(allActivities[0]?.id ?? '');
    }
    setTypeFilter('all');
    setMobileRailOpen(false);
  }, [level.id, initialActivityId, allActivities]);

  const currentActivity =
    allActivities.find((a) => a.id === selectedActivityId) ?? allActivities[0];
  const currentIndex = allActivities.findIndex((a) => a.id === currentActivity?.id);
  const previousActivity = currentIndex > 0 ? allActivities[currentIndex - 1] : undefined;
  const nextActivity =
    currentIndex >= 0 && currentIndex < allActivities.length - 1
      ? allActivities[currentIndex + 1]
      : undefined;

  const {
    isVerifiedSignedIn,
    practiceMap,
    syncSnapshot,
    updateSubmission,
    completedActivitiesCount,
    totalActivitiesCount,
    moduleCompletedActivitiesCount,
    moduleTotalActivitiesCount,
    isPracticeStageCompleted,
    canConfirmPracticeStage,
    confirmBusy,
    confirmMessage,
    confirmError,
    confirmPracticeStage,
  } = usePracticeSession(level.id, currentActivity?.moduleIndex ?? 0);

  const selectActivity = (activityId: string) => {
    setSelectedActivityId(activityId);
    setMobileRailOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!currentActivity) return null;

  return (
    <section
      id="practice-workspace"
      aria-label={t('practice.aria')}
      className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-4 sm:py-10 space-y-4 sm:space-y-6"
    >
      {isEnglish && (
        <div
          role="note"
          className="rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] px-4 py-2 text-xs sm:text-sm text-[#1E3A8A]"
        >
          {t('common.contentInNepaliNote')}
        </div>
      )}
      {/* Top Workspace Header */}
      <div className="rounded-2xl bg-white border border-[#E5EAF2] shadow-xs p-3.5 sm:p-6 space-y-3 sm:space-y-5">
        {/* Compact Mobile Top Row */}
        <div className="flex lg:hidden items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onBackToLesson(level.id, currentActivity.id)}
            aria-label={t('quiz.backToLesson')}
            className="inline-flex items-center gap-1.5 px-2.5 min-h-[44px] text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl whitespace-nowrap cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4 text-[#F4A62A]" aria-hidden="true" />
            <span>{t('common.lesson')}</span>
          </button>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar" role="group" aria-label={t('nav.levels')}>
            {levels.map((lvl) => {
              const active = lvl.id === level.id;
              return (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() => onChangeLevel(lvl.id)}
                  className={`px-2.5 min-h-[40px] text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#2563EB] text-white border-[#2563EB]'
                      : 'bg-[#F7F9FC] text-[#475569] border-[#E5EAF2]'
                  }`}
                >
                  {lvl.code}
                </button>
              );
            })}
          </div>
        </div>

        {/* Full Desktop Action Row */}
        <div className="hidden lg:flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onBackToLesson(level.id, currentActivity.id)}
              className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[44px] text-xs sm:text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl transition-colors whitespace-nowrap cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 text-[#F4A62A]" aria-hidden="true" />
              <span>{t('quiz.backToLesson')}</span>
            </button>

            <button
              type="button"
              onClick={onBackToCatalogue}
              className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[44px] text-xs sm:text-sm font-medium text-[#172033] bg-[#F7F9FC] hover:bg-[#F1F5FB] border border-[#E5EAF2] rounded-xl transition-colors whitespace-nowrap cursor-pointer"
            >
              <BookOpen className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
              <span>{t('nav.courses')}</span>
            </button>

            {isVerifiedSignedIn && (
              <button
                type="button"
                onClick={onBackToDashboard}
                className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[44px] text-xs sm:text-sm font-medium text-[#172033] bg-[#F7F9FC] hover:bg-[#F1F5FB] border border-[#E5EAF2] rounded-xl transition-colors whitespace-nowrap cursor-pointer"
              >
                <LayoutDashboard className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                <span>{t('nav.dashboard')}</span>
              </button>
            )}
          </div>

          {/* Level Switcher */}
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="तह छनोट">
            {levels.map((lvl) => {
              const active = lvl.id === level.id;
              return (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() => onChangeLevel(lvl.id)}
                  className={`px-3 py-2 min-h-[44px] text-xs font-medium rounded-xl border transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#2563EB] text-white border-[#2563EB] font-semibold'
                      : 'bg-[#F7F9FC] text-[#172033] border-[#E5EAF2] hover:border-[#2563EB]/45'
                  }`}
                >
                  {lvl.code} · {lvl.englishTitle.split('–')[0].trim()}
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-3 sm:pt-4 border-t border-[#E5EAF2] flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
          <div className="space-y-1 sm:space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs font-semibold text-[#2563EB] tabular-nums">
              <span>{level.code} · Practice Lab</span>
              <span aria-hidden="true">·</span>
              <span>
                {currentIndex + 1}/{totalActivitiesCount}
              </span>
              <span aria-hidden="true">·</span>
              <span>पूरा: {completedActivitiesCount}/{totalActivitiesCount}</span>
            </div>
            <h1 className="font-display text-lg sm:text-2xl font-bold text-[#172033] leading-snug">
              {level.englishTitle}
            </h1>
            {level.audienceNote && (
              <div className="hidden sm:inline-flex items-start gap-2 text-xs font-medium text-[#172033] bg-[#EFF6FF] border border-[#2563EB]/25 rounded-lg px-3 py-1.5">
                <GraduationCap className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" aria-hidden="true" />
                <span>{level.audienceNote}</span>
              </div>
            )}
            <div className="pt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1">
              <NetworkStatusBadge onlineState={onlineState} />
              <SyncStatusIndicator snapshot={syncSnapshot} isSignedIn={isVerifiedSignedIn} />
            </div>
          </div>

          {/* Explicit Module-Level IndexedDB v3 Practice Stage Confirmation Area */}
          <div className="p-3.5 sm:p-4 rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] lg:max-w-md w-full space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
              <span className="font-semibold text-[#172033]">
                मोड्युल ०{currentActivity.moduleIndex + 1} · Practice चरण प्रगति (
                {moduleCompletedActivitiesCount}/{moduleTotalActivitiesCount})
              </span>
              <span
                className={`inline-flex items-center gap-1 font-semibold ${
                  isPracticeStageCompleted ? 'text-[#15803D]' : 'text-[#64748B]'
                }`}
              >
                {isPracticeStageCompleted ? (
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Circle className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{isPracticeStageCompleted ? 'पूरा भयो (Confirmed)' : 'बाँकी'}</span>
              </span>
            </div>

            {isPracticeStageCompleted ? (
              <p className="text-xs font-medium text-[#15803D]">
                मोड्युल ०{currentActivity.moduleIndex + 1} को Practice चरण तपाईँको स्थानीय
                IndexedDB सिकाइ अभिलेखमा पूरा भएको पुष्टि भइसकेको छ।
              </p>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <span className="text-xs text-[#64748B]">
                  {moduleTotalActivitiesCount > 0 &&
                  moduleCompletedActivitiesCount === moduleTotalActivitiesCount
                    ? `मोड्युल ०${currentActivity.moduleIndex + 1} का सबै ${moduleTotalActivitiesCount} अभ्यास पूरा भइसके — अब पुष्टि गर्नुहोस्।`
                    : `Practice चरण पुष्टि गर्न यस मोड्युलका सबै ${moduleTotalActivitiesCount} गतिविधि पूरा हुनुपर्छ (${moduleCompletedActivitiesCount}/${moduleTotalActivitiesCount})।`}
                </span>
                <button
                  type="button"
                  disabled={!canConfirmPracticeStage || confirmBusy}
                  onClick={() => void confirmPracticeStage()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[44px] text-xs font-semibold text-[#172033] bg-[#F4A62A] hover:bg-[#E5981D] rounded-lg sm:whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {confirmBusy
                      ? 'सुरक्षित हुँदैछ...'
                      : 'Practice चरण पूरा चिन्ह लगाउनुहोस्'}
                  </span>
                </button>
              </div>
            )}

            {!isVerifiedSignedIn && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5EAF2]/80">
                <span className="text-xs text-[#64748B]">
                  अतिथि प्रगति यही उपकरणको IndexedDB मा सुरक्षित हुन्छ (खाता प्रगति अलग रहन्छ)।
                </span>
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  disabled={authBusy}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg whitespace-nowrap cursor-pointer"
                >
                  <LogIn className="w-3 h-3" aria-hidden="true" />
                  <span>लगइन</span>
                </button>
              </div>
            )}

            {confirmMessage && (
              <p role="status" className="text-xs font-medium text-[#15803D]">
                {confirmMessage}
              </p>
            )}
            {confirmError && (
              <p role="alert" className="text-xs font-medium text-[#DC2626]">
                {confirmError}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Activity Selector Toggle */}
      <div className="lg:hidden">
        <button
          type="button"
          onClick={() => setMobileRailOpen((prev) => !prev)}
          aria-expanded={mobileRailOpen}
          className="w-full flex items-center justify-between gap-3 px-4 py-3.5 min-h-[48px] rounded-xl bg-white border border-[#E5EAF2] shadow-xs text-sm font-semibold text-[#172033] cursor-pointer"
        >
          <span className="flex items-center gap-2 min-w-0 truncate">
            <Layers className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />
            <span className="truncate py-0.5">{currentActivity.title}</span>
          </span>
          <ChevronDown
            className={`w-4 h-4 text-[#2563EB] shrink-0 transition-transform ${
              mobileRailOpen ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </button>
      </div>

      {/* Two-Zone Sandbox Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Navigation & Type Filter Rail */}
        <aside
          aria-label="अभ्यास सूची र फिल्टर"
          className={`lg:col-span-4 rounded-2xl bg-white border border-[#E5EAF2] shadow-xs p-4 sm:p-5 space-y-4 lg:sticky lg:top-24 ${
            mobileRailOpen ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="space-y-2 pb-3 border-b border-[#E5EAF2]">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-semibold text-[#172033]">
                अभ्यास गतिविधिहरू
              </h2>
              <span className="text-xs text-[#64748B] tabular-nums">
                {filteredActivities.length} उपलब्ध
              </span>
            </div>

            <div className="flex overflow-x-auto no-scrollbar lg:flex-wrap gap-1.5 pb-0.5" role="group" aria-label="अभ्यास प्रकार फिल्टर">
              {FILTER_OPTIONS.map((opt) => {
                const active = typeFilter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTypeFilter(opt.id)}
                    className={`px-3 py-2 min-h-[44px] lg:min-h-[36px] text-xs rounded-xl border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#2563EB] text-white border-[#2563EB] font-semibold'
                        : 'bg-[#F7F9FC] text-[#172033] border-[#E5EAF2] hover:border-[#2563EB]/45'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-1">
            {filteredActivities.map((act) => {
              const selected = act.id === currentActivity.id;
              const attempted = Boolean(practiceMap[act.id]?.completed);
              const meta = PRACTICE_TYPE_META[act.type];

              return (
                <button
                  key={act.id}
                  type="button"
                  onClick={() => selectActivity(act.id)}
                  className={`w-full p-3 rounded-xl border text-left transition-colors cursor-pointer space-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                    selected
                      ? 'bg-[#2563EB] text-white border-[#2563EB]'
                      : 'bg-[#F7F9FC] text-[#172033] border-[#E5EAF2] hover:bg-white hover:border-[#2563EB]/45'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                    <span className={selected ? 'text-[#F4A62A] font-semibold' : 'text-[#2563EB] font-semibold'}>
                      मोड्युल ०{act.moduleIndex + 1} · {meta.englishLabel}
                    </span>
                    {attempted ? (
                      <CheckCircle2
                        className={`w-3.5 h-3.5 shrink-0 ${
                          selected ? 'text-[#F4A62A]' : 'text-[#15803D]'
                        }`}
                        aria-hidden="true"
                      />
                    ) : (
                      <Circle
                        className={`w-3.5 h-3.5 shrink-0 ${
                          selected ? 'text-slate-300' : 'text-[#64748B]/60'
                        }`}
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <p className="text-xs sm:text-sm font-semibold leading-snug">{act.title}</p>
                  <p
                    className={`text-xs truncate py-0.5 ${
                      selected ? 'text-slate-300' : 'text-[#64748B]'
                    }`}
                  >
                    पाठ: {act.lessonTitle}
                  </p>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Right Interactive Practice Stage */}
        <div className="lg:col-span-8 space-y-6 min-w-0">
          {/* Context Breadcrumb Card */}
          <div className="rounded-2xl bg-white border border-[#E5EAF2] shadow-xs p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#E5EAF2] text-xs text-[#64748B] tabular-nums">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[#2563EB] font-semibold">
                  {level.englishTitle.split('–')[0].trim()}
                </span>
                <span aria-hidden="true">/</span>
                <span>मोड्युल ०{currentActivity.moduleIndex + 1}</span>
                <span aria-hidden="true">/</span>
                <span className="text-[#172033] font-medium">{currentActivity.lessonTitle}</span>
              </div>
              <span>
                {isVerifiedSignedIn
                  ? 'निजी अभ्यास तपाईँको खातामा सुरक्षित हुन्छ'
                  : 'अतिथि मोड (अस्थायी सत्र)'}
              </span>
            </div>

            <ActivityRunner
              activity={currentActivity}
              submission={practiceMap[currentActivity.id]}
              onUpdateSubmission={updateSubmission}
            />
          </div>

          {/* Activity Sequence Navigation Bar */}
          <div className="rounded-2xl bg-white border border-[#E5EAF2] shadow-xs p-5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <button
              type="button"
              disabled={!previousActivity}
              onClick={() => previousActivity && selectActivity(previousActivity.id)}
              className="inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[44px] text-sm font-medium text-[#172033] bg-[#F7F9FC] hover:bg-[#F1F5FB] border border-[#E5EAF2] rounded-xl transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ArrowLeft className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
              <span>{t('practice.prevActivity')}</span>
            </button>

            <button
              type="button"
              onClick={() => onBackToLesson(level.id, currentActivity.id)}
              className="inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[44px] text-xs sm:text-sm font-semibold text-[#2563EB] bg-[#EFF6FF] hover:bg-[#CCFBF1]/60 border border-[#2563EB]/30 rounded-xl transition-colors cursor-pointer"
            >
              <span>{t('quiz.backToLesson')}</span>
            </button>

            <button
              type="button"
              disabled={!nextActivity}
              onClick={() => nextActivity && selectActivity(nextActivity.id)}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <span>{nextActivity ? t('practice.nextActivity') : t('practice.lastActivity')}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
