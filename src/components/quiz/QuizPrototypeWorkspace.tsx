import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  Clock,
  Database,
  Eye,
  GraduationCap,
  HelpCircle,
  History,
  Info,
  LayoutDashboard,
  Lock,
  RefreshCw,
  RotateCcw,
  Share2,
  ShieldAlert,
  WifiOff,
  XCircle,
} from 'lucide-react';
import { LevelId, MethodStepId } from '../../data/platformContent';
import {
  getQuizQuestionsForSession,
  QUIZ_LEVEL_META,
  QuizUxSimulationMode,
} from '../../data/quizPrototypeData';
import { useAuth } from '../../contexts/AuthContext';
import { useCmsContent } from '../../contexts/CmsContentContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { REDESIGN_ASSETS } from '../../lib/visualAssets';
import { CLOUD_PRACTICE_SYNC_ENABLED } from '../../lib/syncManager';
import {
  auditLevelFixtureCoverage,
  extractSelectedOptionIndices,
  getExpectedOptionIndices,
  isQuizQuestionAnswered,
  MAX_QUIZ_ATTEMPTS,
  PASSING_THRESHOLD_PERCENT,
  QuizQuestionType,
  scoreQuizAttempt,
  validateQuizQuestionSet,
} from '../../lib/quiz/quizEngine';
import {
  computeRetryStatus,
  persistentQuizAttemptAdapter,
  QuizAttemptRecord,
  QuizAttemptSyncPreviewState,
  QuizRetryStatus,
  resolveQuizActorScope,
} from '../../lib/quiz/quizAttemptAdapter';

import { PersistedLearnerResumeRecord } from '../../lib/progress/progressEngine';
import { localProgressRepository } from '../../lib/progress/progressRepository';
import { resolveQuizReturnTarget } from '../../lib/progress/coursePlayerController';
import { LessonShareModal } from '../course/LessonShareModal';
import { buildQuizPassSharePayload } from '../../lib/lessonShareCard';

export type QuizScreenMode = 'overview' | 'taking' | 'result' | 'review' | 'history';

interface QuizPrototypeWorkspaceProps {
  levelId: LevelId;
  initialModuleIndex?: number;
  initialLessonId?: string;
  onChangeLevel: (levelId: LevelId) => void;
  onBackToLesson: (levelId: LevelId, lessonId?: string, stageId?: MethodStepId) => void;
  onOpenPractice: (levelId: LevelId) => void;
  onBackToDashboard: () => void;
  onOpenReviewerPreview: () => void;
  returnToAssessmentLevel?: LevelId | null;
  onReturnToAssessment?: (levelId: LevelId) => void;
}

const UX_SIMULATION_MODES: Array<{ id: QuizUxSimulationMode; label: string }> = [
  { id: 'normal', label: 'सामान्य (Online)' },
  { id: 'offline_local', label: 'Offline प्रयास UX' },
  { id: 'pending_sync', label: 'Pending Sync UX' },
  { id: 'loading', label: 'Loading अवस्था' },
  { id: 'empty', label: 'Empty अवस्था' },
  { id: 'error', label: 'Error अवस्था' },
];

const DIFFICULTY_LABELS = {
  easy: 'सरल (Easy)',
  medium: 'मध्यम (Medium)',
  challenging: 'विश्लेषणात्मक (Challenging)',
} as const;

const QUESTION_TYPE_LABELS: Record<QuizQuestionType, string> = {
  mcq: 'Single MCQ (एक सही उत्तर)',
  true_false: 'True / False (सही/गलत)',
  multiple_select: 'Multiple Select (बहु-उत्तर · आंशिक अङ्क)',
  scenario: 'Scenario (परिस्थिति आधारित)',
};

const QUESTION_TYPE_SHORT: Record<QuizQuestionType, string> = {
  mcq: 'MCQ',
  true_false: 'True / False',
  multiple_select: 'Multiple Select',
  scenario: 'Scenario',
};

function createSubmissionToken(levelId: LevelId): string {
  return `${levelId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function QuizPrototypeWorkspace({
  levelId,
  initialModuleIndex,
  initialLessonId,
  onChangeLevel,
  onBackToLesson,
  onOpenPractice,
  onBackToDashboard,
  onOpenReviewerPreview,
  returnToAssessmentLevel,
  onReturnToAssessment,
}: QuizPrototypeWorkspaceProps) {
  const { authReady, user, enrollments, toggleMethodStep } = useAuth();
  const { levels } = useCmsContent();
  const { t, isEnglish } = useLanguage();
  const onlineState = useOnlineStatus();
  const isVerifiedSignedIn = Boolean(user && user.emailVerified);
  const uid = isVerifiedSignedIn ? user?.uid ?? null : null;
  const actorScope = useMemo(() => resolveQuizActorScope(uid), [uid]);

  const level = useMemo(
    () => levels.find((l) => l.id === levelId) ?? levels[0],
    [levels, levelId]
  );
  const meta = QUIZ_LEVEL_META[level.id];

  const validInitialModuleIndex = useMemo(() => {
    if (
      typeof initialModuleIndex === 'number' &&
      Number.isInteger(initialModuleIndex) &&
      initialModuleIndex >= 0 &&
      initialModuleIndex < level.modules.length
    ) {
      return initialModuleIndex;
    }
    return undefined;
  }, [initialModuleIndex, level.modules.length]);

  const sessionQuestions = useMemo(
    () => getQuizQuestionsForSession(level.id, validInitialModuleIndex),
    [level.id, validInitialModuleIndex]
  );
  const validation = useMemo(
    () => validateQuizQuestionSet(sessionQuestions),
    [sessionQuestions]
  );

  const selectedModuleHasDedicatedQuestions = useMemo(() => {
    if (validInitialModuleIndex === undefined) return true;
    return sessionQuestions.length > 0;
  }, [sessionQuestions.length, validInitialModuleIndex]);

  const questions = validation.validQuestions;

  const formatBreakdown = useMemo(() => {
    const counts: Record<QuizQuestionType, number> = {
      mcq: 0,
      true_false: 0,
      multiple_select: 0,
      scenario: 0,
    };
    for (const q of questions) {
      counts[q.type] += 1;
    }
    return counts;
  }, [questions]);

  const coverageReport = useMemo(
    () => auditLevelFixtureCoverage(level, validation.validQuestions),
    [level, validation.validQuestions]
  );

  const scopeKey = useMemo(
    () => persistentQuizAttemptAdapter.getScopeKey(uid, level.id, validInitialModuleIndex),
    [uid, level.id, validInitialModuleIndex]
  );

  const [screen, setScreen] = useState<QuizScreenMode>('overview');
  const [simMode, setSimMode] = useState<QuizUxSimulationMode>('normal');
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number | number[]>>({});
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);

  // Persisted IndexedDB state
  const [attempts, setAttempts] = useState<QuizAttemptRecord[]>([]);
  const [retryStatus, setRetryStatus] = useState<QuizRetryStatus>(() =>
    computeRetryStatus(0, MAX_QUIZ_ATTEMPTS)
  );
  const [dbLoading, setDbLoading] = useState(true);
  const [dbError, setDbError] = useState<string | null>(null);
  const [corruptedCount, setCorruptedCount] = useState(0);
  const loadSeqRef = useRef(0);

  // Session & duplicate submission guards
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLockRef = useRef(false);
  const [submissionNotice, setSubmissionNotice] = useState<string | null>(null);

  const [savedResume, setSavedResume] = useState<PersistedLearnerResumeRecord | null>(null);
  const [selectedAttemptId, setSelectedAttemptId] = useState<string | null>(null);

  // Test completion confirmation UI feedback
  const [completionBusy, setCompletionBusy] = useState(false);
  const [completionNotice, setCompletionNotice] = useState<string | null>(null);
  const [completionError, setCompletionError] = useState<string | null>(null);
  const [quizShareModalOpen, setQuizShareModalOpen] = useState(false);

  const quizSharePayload = useMemo(
    () =>
      buildQuizPassSharePayload({
        levelId: level.id,
        levelLabel: level.englishTitle.split('–')[0].trim(),
        moduleIndex: validInitialModuleIndex,
        moduleTitle:
          validInitialModuleIndex !== undefined
            ? level.modules[validInitialModuleIndex]?.title
            : level.englishTitle,
        topicTitle:
          validInitialModuleIndex !== undefined
            ? level.modules[validInitialModuleIndex]?.title
            : `${level.englishTitle.split('–')[0].trim()} AI Quiz`,
        lessonId: initialLessonId,
        contextKind: 'module_quiz',
      }),
    [level.id, level.englishTitle, level.modules, validInitialModuleIndex, initialLessonId]
  );

  const hydrateFromIndexedDb = useCallback(async () => {
    const seq = ++loadSeqRef.current;

    if (!authReady) {
      setDbLoading(true);
      return;
    }

    if (!persistentQuizAttemptAdapter.isSupported()) {
      setAttempts([]);
      setRetryStatus(computeRetryStatus(0, MAX_QUIZ_ATTEMPTS));
      setCorruptedCount(0);
      setSavedResume(null);
      setDbLoading(false);
      setDbError(
        'यस ब्राउजर वातावरणमा IndexedDB उपलब्ध छैन। स्थानीय क्विज इतिहास सुरक्षित गर्न आधुनिक ब्राउजर प्रयोग गर्नुहोस्।'
      );
      return;
    }

    setDbLoading(true);
    setDbError(null);

    try {
      const [loaded, resume] = await Promise.all([
        persistentQuizAttemptAdapter.loadScopeState(uid, level.id, validInitialModuleIndex),
        localProgressRepository.isSupported()
          ? localProgressRepository.loadLearnerResume(uid, level.id).catch(() => null)
          : Promise.resolve(null),
      ]);
      if (loadSeqRef.current !== seq) return;

      setAttempts(loaded.attempts);
      setRetryStatus(loaded.retryStatus);
      setCorruptedCount(loaded.corruptedCount);
      setSavedResume(resume);
      setSelectedAttemptId((prev) =>
        prev && loaded.attempts.some((a) => a.id === prev)
          ? prev
          : loaded.attempts[0]?.id ?? null
      );
    } catch {
      if (loadSeqRef.current !== seq) return;
      setAttempts([]);
      setRetryStatus(computeRetryStatus(0, MAX_QUIZ_ATTEMPTS));
      setDbError(
        'स्थानीय IndexedDB बाट अघिल्ला क्विज प्रयासहरू लोड गर्न सकिएन। कृपया पुनः प्रयास गर्नुहोस्।'
      );
    } finally {
      if (loadSeqRef.current === seq) {
        setDbLoading(false);
      }
    }
  }, [authReady, uid, level.id, validInitialModuleIndex]);

  // Reset active session & hydrate persisted IndexedDB records whenever scope or auth changes
  useEffect(() => {
    submitLockRef.current = false;
    setIsSubmitting(false);
    setActiveSessionId(null);
    setSelectedAnswers({});
    setQuestionIndex(0);
    setConfirmSubmitOpen(false);
    setSubmissionNotice(null);
    setCompletionNotice(null);
    setCompletionError(null);
    setSelectedAttemptId(null);
    setScreen('overview');
    void hydrateFromIndexedDb();
  }, [scopeKey, hydrateFromIndexedDb]);

  const activeAttempt: QuizAttemptRecord | null = useMemo(() => {
    if (attempts.length === 0) return null;
    if (selectedAttemptId) {
      return attempts.find((a) => a.id === selectedAttemptId) ?? attempts[0];
    }
    return attempts[0];
  }, [attempts, selectedAttemptId]);

  const enrollment = enrollments[level.id];
  const isFirestoreTestStepCompleted = Boolean(
    enrollment?.completedSteps.includes('test') || enrollment?.status === 'completed'
  );

  const currentQuestion = questions[questionIndex] ?? questions[0];
  const answeredCount = questions.filter((q) =>
    isQuizQuestionAnswered(q, selectedAnswers[q.id])
  ).length;
  const unansweredCount = questions.length - answeredCount;
  const isQuizSessionActive = activeSessionId !== null;

  const startOrRetryQuiz = useCallback(() => {
    if (
      dbLoading ||
      dbError ||
      !validation.valid ||
      !selectedModuleHasDedicatedQuestions ||
      questions.length === 0
    ) {
      return;
    }
    if (retryStatus.isExhausted) {
      setSubmissionNotice(
        'अधिकतम ३ प्रयास सीमा पूरा भइसकेको छ। थप प्रयास सुरु गर्न सकिँदैन।'
      );
      return;
    }

    submitLockRef.current = false;
    setIsSubmitting(false);
    setSubmissionNotice(null);
    setCompletionNotice(null);
    setCompletionError(null);
    setSelectedAnswers({});
    setQuestionIndex(0);
    setConfirmSubmitOpen(false);
    setActiveSessionId(createSubmissionToken(level.id));
    setScreen('taking');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [
    dbLoading,
    dbError,
    validation.valid,
    selectedModuleHasDedicatedQuestions,
    questions.length,
    retryStatus.isExhausted,
    level.id,
  ]);

  const handleOpenSubmitConfirm = () => {
    if (!isQuizSessionActive || isSubmitting || submitLockRef.current) return;
    setConfirmSubmitOpen(true);
  };

  const handleConfirmSubmit = async () => {
    if (submitLockRef.current || isSubmitting || !activeSessionId) {
      return;
    }

    submitLockRef.current = true;
    setIsSubmitting(true);
    setDbError(null);

    try {
      const scoring = scoreQuizAttempt(questions, selectedAnswers, PASSING_THRESHOLD_PERCENT);
      const syncPreviewState: QuizAttemptSyncPreviewState =
        simMode === 'offline_local' || !onlineState.isOnline
          ? 'simulated_offline'
          : simMode === 'pending_sync'
            ? 'simulated_pending_sync'
            : 'local_indexeddb';

      const quizTitleForAttempt =
        validInitialModuleIndex !== undefined && level.modules[validInitialModuleIndex]
          ? `${level.modules[validInitialModuleIndex].title} (${level.code})`
          : meta.quizTitle;

      const outcome = await persistentQuizAttemptAdapter.recordAttempt({
        submissionId: activeSessionId,
        uid,
        levelId: level.id,
        moduleIndex: validInitialModuleIndex,
        quizTitle: quizTitleForAttempt,
        scoring,
        selectedAnswers,
        syncPreviewState,
      });

      setConfirmSubmitOpen(false);

      if (!outcome.ok) {
        setRetryStatus(outcome.retryStatus);
        setSubmissionNotice(
          outcome.reason === 'max_attempts_reached'
            ? 'अधिकतम ३ प्रयास सीमा पूरा भइसकेकाले नयाँ प्रयास दर्ता गर्न सकिएन।'
            : 'दोहोरो बुझाइ रोकियो: यो प्रयास पहिले नै IndexedDB मा सुरक्षित भइसकेको छ।'
        );
        if (outcome.reason === 'max_attempts_reached') {
          setActiveSessionId(null);
          setScreen('overview');
        }
        return;
      }

      // Update UI strictly from persisted IndexedDB records
      setAttempts(outcome.attempts);
      setRetryStatus(outcome.retryStatus);
      setSelectedAttemptId(outcome.record.id);
      setActiveSessionId(null);
      setCompletionNotice(null);
      setCompletionError(null);
      setSubmissionNotice(null);
      setScreen('result');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setConfirmSubmitOpen(false);
      setSubmissionNotice(
        'तपाईँको क्विज प्रयास स्थानीय IndexedDB मा सुरक्षित गर्न सकिएन। कृपया पुनः बुझाउने प्रयास गर्नुहोस्।'
      );
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleConfirmTestCompletion = async () => {
    if (!activeAttempt || !activeAttempt.passed || completionBusy) return;

    setCompletionBusy(true);
    setCompletionNotice(null);
    setCompletionError(null);

    try {
      const canUseFirestore =
        isVerifiedSignedIn && onlineState.isOnline && simMode !== 'offline_local';

      if (!canUseFirestore) {
        const updated = await persistentQuizAttemptAdapter.markCompletionConfirmed(
          uid,
          level.id,
          validInitialModuleIndex,
          activeAttempt.id,
          false
        );
        if (updated) {
          setAttempts((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
        }
        setCompletionNotice(
          !isVerifiedSignedIn
            ? 'Test चरण स्थानीय IndexedDB मा पुष्टि भयो। तर हाल तपाईँ Google बाट लगइन नभएकोले यो पुष्टि Firestore मा सुरक्षित गरिएको छैन।'
            : 'Test चरण स्थानीय IndexedDB मा पुष्टि भयो। हाल अफलाइन/Offline Preview अवस्थामा भएकोले Firestore मा सुरक्षित गरिएको छैन (अनलाइन भई पुनः पुष्टि गर्नुहोस्)।'
        );
        return;
      }

      if (isFirestoreTestStepCompleted) {
        const updated = await persistentQuizAttemptAdapter.markCompletionConfirmed(
          uid,
          level.id,
          validInitialModuleIndex,
          activeAttempt.id,
          true
        );
        if (updated) {
          setAttempts((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
        }
        setCompletionNotice(
          'यस तहको Test चरण तपाईँको Firestore सिकाइ प्रगतिमा पहिले नै पूरा चिन्ह लागिसकेको छ।'
        );
        return;
      }

      await toggleMethodStep(level.id, 'test');
      const updated = await persistentQuizAttemptAdapter.markCompletionConfirmed(
        uid,
        level.id,
        validInitialModuleIndex,
        activeAttempt.id,
        true
      );
      if (updated) {
        setAttempts((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      }
      setCompletionNotice(
        'Test चरण पूरा भएको रूपमा तपाईँको सिकाइ प्रगति (Firestore) मा सुरक्षित गरियो।'
      );
    } catch {
      setCompletionError(
        'Firestore मा Test चरण अद्यावधिक गर्न सकिएन। कृपया इन्टरनेट जडान जाँची पुनः प्रयास गर्नुहोस्।'
      );
    } finally {
      setCompletionBusy(false);
    }
  };

  const selectedModuleNote =
    validInitialModuleIndex !== undefined && level.modules[validInitialModuleIndex]
      ? level.modules[validInitialModuleIndex].title
      : null;

  const returnTarget = useMemo(
    () =>
      resolveQuizReturnTarget({
        levelId: level.id,
        moduleIndex: validInitialModuleIndex,
        lessonId: initialLessonId,
        savedResume,
      }),
    [level.id, validInitialModuleIndex, initialLessonId, savedResume]
  );

  return (
    <section
      id="quiz-prototype"
      aria-label={t('quiz.aria')}
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6"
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
      <div className="rounded-2xl bg-white border border-[#E5EAF2] shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#E5EAF2] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                onBackToLesson(
                  returnTarget.levelId,
                  returnTarget.lessonId,
                  returnTarget.stageId
                )
              }
              className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[42px] text-xs sm:text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl transition-colors whitespace-nowrap cursor-pointer shadow-xs"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Course Player ({t('stage.test')})</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenPractice(level.id)}
              className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[42px] text-xs sm:text-sm font-medium text-[#172033] bg-[#F7F9FC] hover:bg-[#EFF6FF] border border-[#E5EAF2] rounded-xl transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>Practice Lab</span>
            </button>

            {isVerifiedSignedIn && (
              <button
                type="button"
                onClick={onBackToDashboard}
                className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[42px] text-xs sm:text-sm font-medium text-[#172033] bg-[#F7F9FC] hover:bg-[#EFF6FF] border border-[#E5EAF2] rounded-xl transition-colors whitespace-nowrap cursor-pointer"
              >
                <LayoutDashboard className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                <span>{t('nav.dashboard')}</span>
              </button>
            )}

            {returnToAssessmentLevel && onReturnToAssessment && (
              <button
                type="button"
                onClick={() => onReturnToAssessment(returnToAssessmentLevel)}
                className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[42px] text-xs sm:text-sm font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-xl transition-colors whitespace-nowrap cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>{t('nav.certificatePortal')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenReviewerPreview}
              className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[42px] text-xs sm:text-sm font-semibold text-[#92400E] bg-[#FFFBEB] hover:bg-[#FEF3C7] border border-[#D97706]/35 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
            >
              <Eye className="w-4 h-4 text-[#D97706]" aria-hidden="true" />
              <span>{t('footer.reviewerPreview')}</span>
            </button>
          </div>

          {/* Level Switcher */}
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t('nav.levels')}>
            {levels.map((lvl) => {
              const active = lvl.id === level.id;
              return (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() => onChangeLevel(lvl.id)}
                  className={`px-3 py-2 min-h-[42px] text-xs font-medium rounded-xl border transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#2563EB] text-white border-[#2563EB] font-semibold shadow-xs'
                      : 'bg-[#F7F9FC] text-[#172033] border-[#E5EAF2] hover:border-[#2563EB]/45'
                  }`}
                >
                  {lvl.code} · {lvl.englishTitle.split('–')[0].trim()}
                </button>
              );
            })}
          </div>
        </div>

        {/* Atmospheric Quiz Banner Header */}
        <div
          className="relative overflow-hidden bg-gradient-to-r from-[#1E296B] via-[#312E81] to-[#4C1D95] text-white px-5 py-6 sm:px-7 sm:py-7"
          style={{
            backgroundImage: `linear-gradient(95deg, rgba(15, 23, 66, 0.90) 0%, rgba(49, 46, 129, 0.78) 58%, rgba(76, 29, 149, 0.62) 100%), url('${REDESIGN_ASSETS.quizHeader}')`,
            backgroundSize: 'cover',
            backgroundPosition: 'center right',
          }}
        >
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-5">
            <div className="space-y-2 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#BAE6FD] tabular-nums">
                <span>Quiz Time</span>
                <span aria-hidden="true">·</span>
                <span>{level.code}</span>
                <span aria-hidden="true">·</span>
                <span>उत्तीर्ण मापदण्ड: {PASSING_THRESHOLD_PERCENT}%</span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight">
                {meta.quizTitle}
              </h1>
              <p className="text-xs sm:text-sm text-indigo-100 leading-relaxed">{meta.subtitle}</p>
              {level.audienceNote && (
                <div className="inline-flex items-start gap-2 text-xs font-medium text-white bg-white/12 border border-white/20 backdrop-blur-xs rounded-xl px-3 py-1.5 mt-1">
                  <GraduationCap className="w-4 h-4 text-[#BAE6FD] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{level.audienceNote}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Sub-screen Navigation */}
        <div className="px-4 sm:px-6 py-3 bg-[#F7F9FC] border-t border-[#E5EAF2] flex flex-wrap items-center justify-between gap-3">
          <nav aria-label="Quiz स्क्रिन नेभिगेसन" className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'overview', label: 'Overview', disabled: false },
                { id: 'taking', label: 'Quiz Taking', disabled: !isQuizSessionActive },
                { id: 'result', label: 'Result', disabled: !activeAttempt },
                { id: 'review', label: 'Answer Review', disabled: !activeAttempt },
                { id: 'history', label: `Attempt History (${attempts.length})`, disabled: false },
              ] as Array<{ id: QuizScreenMode; label: string; disabled: boolean }>
            ).map((tab) => {
              const active = screen === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  disabled={tab.disabled}
                  onClick={() => setScreen(tab.id)}
                  className={`px-3 py-2 min-h-[44px] text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    active
                      ? 'bg-[#2563EB] text-white border-[#2563EB] font-semibold'
                      : 'bg-white text-[#172033] border-[#E5EAF2] hover:border-[#2563EB]/45'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Persistence Scope Notice + UX State Simulator Toolbar */}
        <div className="px-4 sm:px-6 pb-5 pt-4 border-t border-[#E5EAF2] space-y-3">
          <div className="p-3.5 rounded-xl bg-[#FFFBEB] border border-[#D97706]/30 flex items-start gap-2.5 text-xs text-[#92400E] leading-relaxed">
            <Database className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              <strong className="text-[#142B4A]">Local Persistence Scope (Step 07C-04):</strong>{' '}
              {actorScope.actorType === 'authenticated'
                ? 'तपाईँको प्रमाणित Google खाता (UID) सँग आबद्ध स्थानीय IndexedDB भण्डारण सक्रिय छ।'
                : 'अतिथि (Guest) स्थानीय IndexedDB भण्डारण सक्रिय छ — लगइन गर्दा अतिथि प्रयासहरू खातामा स्वतः सर्दैनन्।'}{' '}
              प्रयास इतिहास र ३ प्रयास सीमा पेज रिफ्रेसपछि पनि सुरक्षित रहन्छन्; तर{' '}
              <strong>
                Quiz Cloud Sync ({String(CLOUD_PRACTICE_SYNC_ENABLED)}) हाल निष्क्रिय छ
              </strong>{' '}
              र यी अभिलेखहरू Firestore मा पठाइएका छैनन्।{' '}
              <strong className="text-[#142B4A]">
                (अभ्यास क्विज मात्र: यसले आधिकारिक कार्यशाला प्रमाणपत्र मूल्याङ्कन वा प्रमाणपत्र अभिलेख परिवर्तन गर्दैन र प्रमाणपत्र जारी गर्दैन।)
              </strong>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[#64748B] mr-1">
              UX अवस्था सिमुलेटर:
            </span>
            {UX_SIMULATION_MODES.map((mode) => {
              const active = simMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setSimMode(mode.id)}
                  className={`px-3 py-2 min-h-[38px] text-xs rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#F0FDFA] text-[#0F766E] border-[#0F766E] font-semibold'
                      : 'bg-[#F7F9FC] text-[#64748B] border-[#E2E8F0] hover:text-[#142B4A]'
                  }`}
                >
                  {mode.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Honest Offline / Pending-Sync Indicator Banner */}
      {(!onlineState.isOnline || simMode === 'offline_local' || simMode === 'pending_sync') && (
        <div
          role="status"
          className="rounded-2xl bg-[#FFFBEB] border border-[#D97706]/35 p-5 space-y-2"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-[#92400E]">
            {!onlineState.isOnline || simMode === 'offline_local' ? (
              <WifiOff className="w-4 h-4 text-[#D97706] shrink-0" aria-hidden="true" />
            ) : (
              <Clock className="w-4 h-4 text-[#D97706] shrink-0" aria-hidden="true" />
            )}
            <span>
              {!onlineState.isOnline
                ? 'अफलाइन अवस्था (Offline Mode) — क्विज प्रयास स्थानीय IndexedDB मा सुरक्षित हुन्छ'
                : simMode === 'offline_local'
                  ? 'Offline Attempt UX Preview — स्थानीय IndexedDB भण्डारण (Firestore Sync निष्क्रिय)'
                  : 'Pending Sync UX Preview — सिमुलेटेड प्रतीक्षा लेबल (वास्तविक Cloud Sync सक्षम छैन)'}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-[#1E293B] leading-relaxed">
            प्रयास नतिजा, उत्तर समीक्षा र ३ प्रयास सीमा यही उपकरणको स्थानीय IndexedDB (`quizAttempts`)
            मा सुरक्षित रहन्छन्। Quiz Cloud Sync हाल असक्षम भएकाले कुनै अभिलेख Cloud/Firestore मा
            पठाइएको छैन।
          </p>
        </div>
      )}

      {corruptedCount > 0 && (
        <div
          role="status"
          className="rounded-xl bg-[#FFFBEB] border border-[#D97706]/35 px-4 py-3 text-xs sm:text-sm text-[#92400E] flex items-center gap-2 tabular-nums"
        >
          <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0" aria-hidden="true" />
          <span>
            स्थानीय भण्डारणमा भेटिएका {corruptedCount} अमान्य/क्षतिग्रस्त अभिलेख सुरक्षित रूपमा
            छोडिएका छन्; वैध प्रयास अभिलेख यथावत् छन्।
          </span>
        </div>
      )}

      {submissionNotice && (
        <div
          role="alert"
          className="rounded-xl bg-[#FFFBEB] border border-[#D97706]/35 px-4 py-3 text-xs sm:text-sm text-[#92400E] flex items-center gap-2"
        >
          <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0" aria-hidden="true" />
          <span>{submissionNotice}</span>
        </div>
      )}

      {/* Real IndexedDB Loading / Error States OR Simulated UX States */}
      {dbLoading || simMode === 'loading' ? (
        <div
          aria-label="क्विज डेटा लोड हुँदैछ"
          className="rounded-2xl bg-white border border-[#E2E8F0] shadow-xs p-8 space-y-5 animate-pulse"
        >
          <div className="h-5 bg-[#E2E8F0] rounded w-1/3" />
          <div className="h-7 bg-[#E2E8F0] rounded w-2/3" />
          <div className="space-y-3 pt-2">
            {[1, 2, 3, 4].map((slot) => (
              <div key={slot} className="h-14 rounded-xl bg-[#F7F9FC] border border-[#E2E8F0]" />
            ))}
          </div>
          <p className="text-xs font-medium text-[#0F766E]">
            {dbLoading
              ? 'स्थानीय IndexedDB बाट तपाईँको क्विज इतिहास र प्रयास सीमा लोड हुँदैछ...'
              : 'Loading State Preview: स्वीकृत प्रश्न बैंकबाट क्विज लोड हुँदैछ...'}
          </p>
        </div>
      ) : dbError ? (
        <div className="rounded-2xl bg-white border border-[#DC2626]/35 shadow-xs p-8 space-y-4">
          <div className="flex items-center gap-2.5 text-[#DC2626]">
            <AlertTriangle className="w-5 h-5 shrink-0" aria-hidden="true" />
            <h2 className="font-display text-xl font-semibold text-[#142B4A]">
              स्थानीय IndexedDB पहुँच त्रुटि
            </h2>
          </div>
          <p role="alert" className="text-sm text-[#1E293B] leading-relaxed max-w-xl">
            {dbError}
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void hydrateFromIndexedDb()}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#142B4A] hover:bg-[#0F223B] text-white text-xs sm:text-sm font-semibold cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>पुनः लोड गर्नुहोस् (Retry)</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenPractice(level.id)}
              className="px-4 py-2.5 min-h-[44px] rounded-xl bg-[#F7F9FC] hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#142B4A] text-xs sm:text-sm font-medium cursor-pointer"
            >
              Practice Lab मा जानुहोस्
            </button>
          </div>
        </div>
      ) : simMode === 'empty' ? (
        <div className="rounded-2xl bg-white border border-[#E2E8F0] shadow-xs p-8 sm:p-10 text-center space-y-4">
          <ClipboardCheck className="w-8 h-8 text-[#0F766E] mx-auto" aria-hidden="true" />
          <h2 className="font-display text-xl font-semibold text-[#142B4A]">
            Empty State Preview: यस मोड्युलका लागि स्वीकृत प्रश्न तयार छैनन्
          </h2>
          <p className="text-sm text-[#64748B] max-w-lg mx-auto leading-relaxed">
            मानवीय समीक्षा (Human Review) बाट प्रश्न स्वीकृत भएपछि मात्र शिक्षार्थी क्विजमा प्रश्नहरू
            देखिन्छन्। सामान्य अवस्था हेर्न सिमुलेटरबाट &ldquo;सामान्य (Online)&rdquo; छान्नुहोस्।
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => setSimMode('normal')}
              className="px-4 py-2.5 min-h-[44px] rounded-xl bg-[#142B4A] hover:bg-[#0F223B] text-white text-xs sm:text-sm font-semibold cursor-pointer"
            >
              सामान्य दृश्यमा फर्कनुहोस्
            </button>
            <button
              type="button"
              onClick={onOpenReviewerPreview}
              className="px-4 py-2.5 min-h-[44px] rounded-xl bg-[#F7F9FC] hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#142B4A] text-xs sm:text-sm font-medium cursor-pointer"
            >
              Reviewer Prototype खोल्नुहोस्
            </button>
          </div>
        </div>
      ) : simMode === 'error' ? (
        <div className="rounded-2xl bg-white border border-[#DC2626]/35 shadow-xs p-8 space-y-4">
          <div className="flex items-center gap-2.5 text-[#DC2626]">
            <AlertTriangle className="w-5 h-5 shrink-0" aria-hidden="true" />
            <h2 className="font-display text-xl font-semibold text-[#142B4A]">
              Error State Preview: क्विज सामग्री लोड गर्न सकिएन
            </h2>
          </div>
          <p role="alert" className="text-sm text-[#1E293B] leading-relaxed max-w-xl">
            नेटवर्क अवरोध वा प्रश्न बैंक अनुपलब्ध हुँदा यस्तो स्पष्ट त्रुटि पुन:प्राप्ति सन्देश
            देखिन्छ। तपाईँको अघिल्लो स्थानीय IndexedDB प्रयास सुरक्षित रहन्छ।
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setSimMode('normal')}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#142B4A] hover:bg-[#0F223B] text-white text-xs sm:text-sm font-semibold cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>पुनः प्रयास गर्नुहोस्</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenPractice(level.id)}
              className="px-4 py-2.5 min-h-[44px] rounded-xl bg-[#F7F9FC] hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#142B4A] text-xs sm:text-sm font-medium cursor-pointer"
            >
              Practice Lab मा जानुहोस्
            </button>
          </div>
        </div>
      ) : validInitialModuleIndex !== undefined && !selectedModuleHasDedicatedQuestions ? (
        <div
          role="status"
          className="rounded-2xl bg-white border border-[#D97706]/35 shadow-xs p-8 space-y-5"
        >
          <div className="flex items-start gap-3">
            <Lock className="w-6 h-6 text-[#D97706] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[#92400E] tabular-nums">
                मोड्युल Test रोकिएको छ · {level.code} · मोड्युल ०{validInitialModuleIndex + 1}
              </p>
              <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#142B4A]">
                यस मोड्युलका लागि स्वीकृत प्रश्न बैंक उपलब्ध छैन (Module Quiz Blocked)
              </h2>
            </div>
          </div>

          <p className="text-sm text-[#1E293B] leading-relaxed max-w-2xl">
            &ldquo;{selectedModuleNote ?? `मोड्युल ०${validInitialModuleIndex + 1}`}&rdquo; का
            लागि मानवीय समीक्षाबाट स्वीकृत छुट्टै प्रश्न नमुना हाल थपिएका छैनन्। सिकाइ प्रगतिको
            शुद्धताका लागि तह-स्तरीय समग्र प्रश्न सेटलाई यस मोड्युलको Test पूरा गर्ने विकल्पको
            रूपमा प्रयोग गरिएको छैन।
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() =>
                onBackToLesson(
                  returnTarget.levelId,
                  returnTarget.lessonId,
                  returnTarget.stageId
                )
              }
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-[#142B4A] hover:bg-[#0F223B] text-white text-xs sm:text-sm font-semibold cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 text-[#F4A62A]" aria-hidden="true" />
              <span>Course Player मा फर्कनुहोस्</span>
            </button>

            <button
              type="button"
              onClick={onOpenReviewerPreview}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#FFFBEB] hover:bg-[#FEF3C7] border border-[#D97706]/35 text-[#92400E] text-xs sm:text-sm font-semibold cursor-pointer"
            >
              <Eye className="w-4 h-4 text-[#D97706]" aria-hidden="true" />
              <span>Reviewer UI Preview खोल्नुहोस्</span>
            </button>

            <button
              type="button"
              onClick={() => onChangeLevel(level.id)}
              className="px-4 py-2.5 min-h-[44px] rounded-xl bg-[#F7F9FC] hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#142B4A] text-xs sm:text-sm font-medium cursor-pointer"
            >
              {level.code} समग्र क्विज पूर्वावलोकन
            </button>
          </div>
        </div>
      ) : !validation.valid || questions.length === 0 ? (
        <div className="rounded-2xl bg-white border border-[#DC2626]/35 shadow-xs p-8 space-y-4">
          <div className="flex items-center gap-2.5 text-[#DC2626]">
            <AlertTriangle className="w-5 h-5 shrink-0" aria-hidden="true" />
            <h2 className="font-display text-xl font-semibold text-[#142B4A]">
              प्रश्न नमुना अपूर्ण वा अमान्य भेटियो
            </h2>
          </div>
          <p className="text-sm text-[#1E293B]">
            पाठ्यक्रम डेटासँग अमिल्दो नहुने गरी गलत/अपूर्ण प्रश्न स्वतः सिर्जना गरिएको छैन।
          </p>
          {validation.issues.length > 0 && (
            <ul className="text-xs text-[#DC2626] space-y-1">
              {validation.issues.map((issue) => (
                <li key={`${issue.questionId}-${issue.reason}`}>
                  {issue.questionId}: {issue.reason}
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <>
          {/* SCREEN 1: QUIZ OVERVIEW */}
          {screen === 'overview' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-8 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs p-6 sm:p-8 space-y-6">
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#0F766E] tabular-nums">
                    {level.code} · {selectedModuleNote ?? `${level.modules.length} मोड्युल समग्र`} ·{' '}
                    {questions.length} प्रश्न · उत्तीर्ण {PASSING_THRESHOLD_PERCENT}%
                  </p>
                  <h2 className="font-display text-2xl font-semibold text-[#142B4A]">
                    {meta.quizTitle}
                  </h2>
                  <p className="text-sm text-[#1E293B] leading-relaxed">
                    {level.detailedSummary}
                  </p>
                  <p className="text-xs text-[#64748B] tabular-nums pt-1">
                    मिश्रित प्रश्न संरचना:{' '}
                    {[
                      formatBreakdown.mcq > 0 ? `${formatBreakdown.mcq} Single MCQ` : null,
                      formatBreakdown.true_false > 0
                        ? `${formatBreakdown.true_false} True/False`
                        : null,
                      formatBreakdown.multiple_select > 0
                        ? `${formatBreakdown.multiple_select} Multiple Select`
                        : null,
                      formatBreakdown.scenario > 0 ? `${formatBreakdown.scenario} Scenario` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>

                {/* Transparent Fixture Audit for Level-Wide View when some module fixtures are missing */}
                {validInitialModuleIndex === undefined && coverageReport.missingModules.length > 0 && (
                  <div className="p-4 rounded-xl bg-[#FFFBEB] border border-[#D97706]/35 space-y-1.5 text-xs text-[#92400E] leading-relaxed">
                    <p className="font-semibold text-[#92400E] flex items-center gap-1.5">
                      <Info className="w-4 h-4 text-[#D97706] shrink-0" aria-hidden="true" />
                      <span>उपलब्ध प्रश्न कभरेज जानकारी (Missing Fixture Audit)</span>
                    </p>
                    <p>
                      छुट्टै प्रश्न नमुना थप्न बाँकी मोड्युलहरू:{' '}
                      {coverageReport.missingModules.map((m) => m.title).join(', ')}। ती मोड्युलका
                      व्यक्तिगत Test चरण हाल रोकिएका छन्।
                    </p>
                  </div>
                )}

                <div className="pt-4 border-t border-[#E2E8F0] space-y-3">
                  <h3 className="font-display text-sm font-semibold text-[#142B4A]">
                    निर्देशन र मूल्याङ्कन नियम
                  </h3>
                  <ul className="space-y-2 text-sm text-[#1E293B]">
                    {meta.instructions.map((line) => (
                      <li key={line} className="flex items-start gap-2.5">
                        <span className="text-[#0F766E] font-bold" aria-hidden="true">
                          ·
                        </span>
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Retry Exhausted Lock Notice (Persisted across refreshes) */}
                {retryStatus.isExhausted && (
                  <div
                    role="status"
                    className="p-4 rounded-xl bg-[#FFFBEB] border border-[#D97706]/35 space-y-1 text-xs sm:text-sm text-[#92400E]"
                  >
                    <p className="font-semibold flex items-center gap-2 text-[#92400E]">
                      <Lock className="w-4 h-4 text-[#D97706] shrink-0" aria-hidden="true" />
                      <span>
                        अधिकतम ३ प्रयास सीमा समाप्त भयो ({retryStatus.attemptsUsed}/
                        {retryStatus.maxAttempts})
                      </span>
                    </p>
                    <p className="text-[#1E293B]">
                      यो सीमा स्थानीय IndexedDB मा सुरक्षित रहेकाले पृष्ठ रिफ्रेसपछि पनि चौथो
                      प्रयास सुरु गर्न मिल्दैन। थप प्रयास रिसेट गर्न भविष्यमा Admin/Reviewer अनुमति
                      आवश्यक हुनेछ।
                    </p>
                  </div>
                )}

                <div className="pt-4 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-4">
                  <div className="text-xs text-[#1E293B] tabular-nums space-y-0.5">
                    <p className="font-medium">
                      प्रयोग भएको प्रयास: {retryStatus.attemptsUsed}/{retryStatus.maxAttempts} ·
                      बाँकी प्रयास: {retryStatus.remainingAttempts}/{retryStatus.maxAttempts}
                    </p>
                    <p className="text-[#64748B]">
                      स्थानीय IndexedDB भण्डारण (Cloud Sync निष्क्रिय) · Firestore Test चरण:{' '}
                      {isFirestoreTestStepCompleted ? 'पूरा भएको' : 'बाँकी'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setScreen('history')}
                      className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium text-[#142B4A] bg-[#F7F9FC] hover:bg-[#F1F5F9] border border-[#E2E8F0] rounded-xl cursor-pointer"
                    >
                      <History className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
                      <span>प्रयास इतिहास ({attempts.length})</span>
                    </button>

                    {isQuizSessionActive ? (
                      <button
                        type="button"
                        onClick={() => setScreen('taking')}
                        className="inline-flex items-center gap-2 px-6 py-2.5 min-h-[44px] text-sm font-semibold text-[#142B4A] bg-[#F4A62A] hover:bg-[#E5981D] rounded-xl cursor-pointer"
                      >
                        <span>चलिरहेको क्विजमा फर्कनुहोस्</span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={retryStatus.isExhausted}
                        onClick={startOrRetryQuiz}
                        className="inline-flex items-center gap-2 px-6 py-2.5 min-h-[44px] text-sm font-semibold text-[#142B4A] bg-[#F4A62A] hover:bg-[#E5981D] rounded-xl cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <span>
                          {retryStatus.isExhausted
                            ? 'प्रयास सीमा समाप्त (३/३)'
                            : retryStatus.attemptsUsed > 0
                              ? `नयाँ प्रयास सुरु गर्नुहोस् (Attempt ${retryStatus.attemptsUsed + 1}/3)`
                              : 'Start Quiz (क्विज सुरु गर्नुहोस्)'}
                        </span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <aside className="lg:col-span-4 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs p-6 space-y-4">
                <h3 className="font-display text-sm font-semibold text-[#142B4A]">
                  प्रश्न सेट विवरण
                </h3>
                <div className="divide-y divide-[#E2E8F0]">
                  {questions.map((q, idx) => (
                    <div key={q.id} className="py-2.5 space-y-0.5">
                      <p className="text-xs font-semibold text-[#0F766E] tabular-nums">
                        प्रश्न {idx + 1} · {QUESTION_TYPE_SHORT[q.type]} ·{' '}
                        {DIFFICULTY_LABELS[q.difficulty]}
                      </p>
                      <p className="text-xs text-[#1E293B] line-clamp-1">{q.moduleTitle}</p>
                    </div>
                  ))}
                </div>
              </aside>
            </div>
          )}

          {/* SCREEN 2: QUIZ TAKING (ONE QUESTION AT A TIME — CORRECT ANSWERS NEVER SHOWN) */}
          {screen === 'taking' && isQuizSessionActive && currentQuestion && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-8 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs p-6 sm:p-8 space-y-6">
                {/* Progress Header */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B] tabular-nums">
                    <span className="text-[#0F766E] font-semibold">
                      प्रश्न {questionIndex + 1} / {questions.length} · प्रयास{' '}
                      {retryStatus.attemptsUsed + 1}/{retryStatus.maxAttempts}
                    </span>
                    <span>
                      {QUESTION_TYPE_LABELS[currentQuestion.type]} ·{' '}
                      {DIFFICULTY_LABELS[currentQuestion.difficulty]}
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-valuenow={answeredCount}
                    aria-valuemin={0}
                    aria-valuemax={questions.length}
                    aria-label="छानिएका उत्तर प्रगति"
                    className="h-2 w-full rounded-full bg-[#E2E8F0] overflow-hidden"
                  >
                    <div
                      className="h-full bg-[#0F766E] transition-all duration-200"
                      style={{
                        width: `${Math.round(((questionIndex + 1) / questions.length) * 100)}%`,
                      }}
                    />
                  </div>
                  <p className="text-xs text-[#64748B]">
                    सन्दर्भ: {currentQuestion.moduleTitle} · {currentQuestion.lessonRef}
                  </p>
                </div>

                {/* Scenario Context Box (only for Scenario questions) */}
                {currentQuestion.scenarioContext && (
                  <div className="p-4 rounded-xl bg-[#F7F9FC] border border-[#E2E8F0] space-y-1.5">
                    <p className="text-xs font-semibold text-[#0F766E]">
                      परिस्थिति सन्दर्भ (Classroom / Educator Scenario)
                    </p>
                    <p className="text-sm text-[#1E293B] leading-relaxed">
                      {currentQuestion.scenarioContext}
                    </p>
                  </div>
                )}

                {/* Question Prompt */}
                <div className="space-y-1.5">
                  <h2 className="font-display text-lg sm:text-xl font-semibold text-[#142B4A] leading-snug">
                    {currentQuestion.prompt}
                  </h2>
                  {currentQuestion.type === 'multiple_select' && (
                    <p className="text-xs font-medium text-[#2563EB] tabular-nums">
                      एकभन्दा बढी सही उत्तर छान्नुहोस् (आंशिक अङ्क उपलब्ध · हाल{' '}
                      {extractSelectedOptionIndices(currentQuestion, selectedAnswers[currentQuestion.id]).length}{' '}
                      विकल्प छानियो)
                    </p>
                  )}
                </div>

                {/* Options */}
                {currentQuestion.type === 'multiple_select' ? (
                  <div
                    role="group"
                    aria-label={`प्रश्न ${questionIndex + 1} का बहु-उत्तर विकल्पहरू`}
                    className="space-y-3"
                  >
                    {currentQuestion.options.map((optionText, optIdx) => {
                      const currentSelected = extractSelectedOptionIndices(
                        currentQuestion,
                        selectedAnswers[currentQuestion.id]
                      );
                      const isSelected = currentSelected.includes(optIdx);
                      const optionPrefix = String.fromCharCode(65 + optIdx);

                      const toggleCheckbox = () => {
                        setSelectedAnswers((prev) => {
                          const existing = extractSelectedOptionIndices(
                            currentQuestion,
                            prev[currentQuestion.id]
                          );
                          const nextSet = new Set(existing);
                          if (nextSet.has(optIdx)) {
                            nextSet.delete(optIdx);
                          } else {
                            nextSet.add(optIdx);
                          }
                          const sorted = Array.from(nextSet).sort((a, b) => a - b);
                          if (sorted.length === 0) {
                            const nextState = { ...prev };
                            delete nextState[currentQuestion.id];
                            return nextState;
                          }
                          return {
                            ...prev,
                            [currentQuestion.id]: sorted,
                          };
                        });
                      };

                      return (
                        <button
                          key={optionText}
                          type="button"
                          role="checkbox"
                          aria-checked={isSelected}
                          onClick={toggleCheckbox}
                          className={`w-full p-4 min-h-[52px] rounded-xl border text-left flex items-start gap-3 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] ${
                            isSelected
                              ? 'bg-[#F0FDFA] border-[#0F766E] text-[#142B4A] font-medium shadow-xs'
                              : 'bg-[#F7F9FC] border-[#E2E8F0] text-[#1E293B] hover:bg-white hover:border-[#0F766E]/45'
                          }`}
                        >
                          <span
                            className={`w-7 h-7 rounded-md text-xs font-bold flex items-center justify-center shrink-0 border ${
                              isSelected
                                ? 'bg-[#0F766E] text-white border-[#0F766E]'
                                : 'bg-white text-[#142B4A] border-[#E2E8F0]'
                            }`}
                          >
                            {isSelected ? (
                              <Check className="w-4 h-4" aria-hidden="true" />
                            ) : (
                              optionPrefix
                            )}
                          </span>
                          <span className="text-sm sm:text-base leading-relaxed pt-0.5">
                            {optionText}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div
                    role="radiogroup"
                    aria-label={`प्रश्न ${questionIndex + 1} का विकल्पहरू`}
                    className="space-y-3"
                  >
                    {currentQuestion.options.map((optionText, optIdx) => {
                      const isSelected = selectedAnswers[currentQuestion.id] === optIdx;
                      const optionPrefix =
                        currentQuestion.type === 'true_false'
                          ? optIdx === 0
                            ? 'T'
                            : 'F'
                          : String.fromCharCode(65 + optIdx);
                      return (
                        <button
                          key={optionText}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          onClick={() =>
                            setSelectedAnswers((prev) => ({
                              ...prev,
                              [currentQuestion.id]: optIdx,
                            }))
                          }
                          className={`w-full p-4 min-h-[52px] rounded-xl border text-left flex items-start gap-3 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] ${
                            isSelected
                              ? 'bg-[#F0FDFA] border-[#0F766E] text-[#142B4A] font-medium shadow-xs'
                              : 'bg-[#F7F9FC] border-[#E2E8F0] text-[#1E293B] hover:bg-white hover:border-[#0F766E]/45'
                          }`}
                        >
                          <span
                            className={`w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 border ${
                              isSelected
                                ? 'bg-[#142B4A] text-white border-[#142B4A]'
                                : 'bg-white text-[#142B4A] border-[#E2E8F0]'
                            }`}
                          >
                            {optionPrefix}
                          </span>
                          <span className="text-sm sm:text-base leading-relaxed pt-0.5">
                            {optionText}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Navigation & Submit */}
                <div className="pt-4 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={questionIndex === 0}
                    onClick={() => setQuestionIndex((idx) => Math.max(0, idx - 1))}
                    className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium text-[#142B4A] bg-[#F7F9FC] hover:bg-[#F1F5F9] border border-[#E2E8F0] rounded-xl cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <ArrowLeft className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                    <span>अघिल्लो (Previous)</span>
                  </button>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {questionIndex < questions.length - 1 ? (
                      <button
                        type="button"
                        onClick={() =>
                          setQuestionIndex((idx) => Math.min(questions.length - 1, idx + 1))
                        }
                        className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl cursor-pointer"
                      >
                        <span>अर्को (Next)</span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    ) : null}

                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handleOpenSubmitConfirm}
                      className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold text-[#172033] bg-[#F4A62A] hover:bg-[#E5981D] rounded-xl cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
                      <span>Submit Quiz (बुझाउनुहोस्)</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Right Question Navigator Deck */}
              <aside className="lg:col-span-4 rounded-2xl bg-white border border-[#E5EAF2] shadow-xs p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#172033]">प्रश्न प्रगति</span>
                  <span className="text-[#2563EB] font-semibold tabular-nums">
                    {answeredCount} उत्तर छानियो · {unansweredCount} बाँकी
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {questions.map((q, idx) => {
                    const isAnswered = isQuizQuestionAnswered(q, selectedAnswers[q.id]);
                    const isCurrent = idx === questionIndex;
                    return (
                      <button
                        key={q.id}
                        type="button"
                        aria-label={`प्रश्न ${idx + 1} (${isCurrent ? 'हालको' : isAnswered ? 'उत्तर छानिएको' : 'बाँकी'})`}
                        aria-current={isCurrent ? 'step' : undefined}
                        onClick={() => setQuestionIndex(idx)}
                        className={`min-h-[44px] rounded-lg text-xs font-semibold tabular-nums border cursor-pointer transition-colors flex items-center justify-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                          isCurrent
                            ? 'bg-[#2563EB] text-white border-[#2563EB]'
                            : isAnswered
                              ? 'bg-[#EFF6FF] text-[#2563EB] border-[#2563EB]'
                              : 'bg-[#F7F9FC] text-[#64748B] border-[#E5EAF2] hover:border-[#2563EB]/45'
                        }`}
                      >
                        <span>{idx + 1}</span>
                        {isAnswered && !isCurrent && (
                          <Check className="w-3 h-3 shrink-0" aria-hidden="true" />
                        )}
                      </button>
                    );
                  })}
                </div>
                <div className="pt-2 border-t border-[#E5EAF2] flex flex-wrap items-center gap-3 text-xs text-[#64748B]">
                  <span className="inline-flex items-center gap-1">
                    <Check className="w-3 h-3 text-[#2563EB]" aria-hidden="true" />
                    उत्तर छानिएको ({answeredCount})
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Circle className="w-3 h-3 text-[#64748B]/70" aria-hidden="true" />
                    उत्तर बाँकी ({unansweredCount})
                  </span>
                </div>
                <p className="text-xs text-[#64748B] leading-relaxed">
                  कुनै पनि प्रश्न नम्बरमा थिची सिधै जान वा उत्तर परिवर्तन गर्न सक्नुहुन्छ। अन्तिम
                  बुझाइपछि मात्र सही उत्तर र व्याख्या देखिनेछ।
                </p>
              </aside>
            </div>
          )}

          {/* SCREEN 3: QUIZ RESULT */}
          {screen === 'result' && activeAttempt && (
            <div className="rounded-2xl bg-white border border-[#E2E8F0] shadow-xs p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-[#0F766E] tabular-nums">
                    मूल्याङ्कन नतिजा · प्रयास {activeAttempt.attemptNumber}/
                    {MAX_QUIZ_ATTEMPTS} · {activeAttempt.completedAtLabel}
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#142B4A]">
                      {activeAttempt.passed
                        ? 'बधाई छ! तपाईँ उत्तीर्ण हुनुभयो (Passed)'
                        : 'उत्तीर्ण हुन ७०% आवश्यक छ (Not Passed)'}
                    </h2>
                  </div>
                </div>

                {/* Dual-coded Pass / Not Passed & Local IndexedDB Persistence Indicator */}
                <div className="flex flex-col items-start sm:items-end gap-1.5 text-xs">
                  <span
                    className={`inline-flex items-center gap-1.5 font-semibold ${
                      activeAttempt.passed ? 'text-[#15803D]' : 'text-[#DC2626]'
                    }`}
                  >
                    {activeAttempt.passed ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    ) : (
                      <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    )}
                    <span>
                      {activeAttempt.passed
                        ? `Pass (≥ ${PASSING_THRESHOLD_PERCENT}%)`
                        : `Not Passed (< ${PASSING_THRESHOLD_PERCENT}%)`}
                    </span>
                  </span>

                  <span className="inline-flex items-center gap-1.5 text-[#92400E] font-medium">
                    <Database className="w-3.5 h-3.5 text-[#0F766E] shrink-0" aria-hidden="true" />
                    <span>
                      {activeAttempt.syncPreviewState === 'simulated_pending_sync'
                        ? 'Saved Locally in IndexedDB · Pending Sync Preview (Not Cloud Synced)'
                        : activeAttempt.syncPreviewState === 'simulated_offline'
                          ? 'Saved Locally in IndexedDB (Offline · Not Firestore Saved)'
                          : 'Saved Locally in IndexedDB (Not Firestore Saved)'}
                    </span>
                  </span>
                </div>
              </div>

              {/* Quantitative Result Summary Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <div className="p-4 rounded-xl bg-[#F7F9FC] border border-[#E2E8F0] space-y-1">
                  <p className="text-xs text-[#64748B]">कुल प्रश्न (Total)</p>
                  <p className="font-display text-2xl font-bold text-[#142B4A] tabular-nums">
                    {activeAttempt.totalQuestions}
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-[#F0FDF4] border border-[#15803D]/30 space-y-1">
                  <p className="text-xs font-medium text-[#15803D]">पूर्ण सही (Full)</p>
                  <p className="font-display text-2xl font-bold text-[#15803D] tabular-nums">
                    {activeAttempt.correctCount}
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-[#EFF6FF] border border-[#2563EB]/30 space-y-1">
                  <p className="text-xs font-medium text-[#2563EB]">आंशिक सही (Partial)</p>
                  <p className="font-display text-2xl font-bold text-[#2563EB] tabular-nums">
                    {activeAttempt.partialCount ?? 0}
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#DC2626]/30 space-y-1">
                  <p className="text-xs font-medium text-[#DC2626]">गलत (Incorrect)</p>
                  <p className="font-display text-2xl font-bold text-[#DC2626] tabular-nums">
                    {activeAttempt.incorrectCount}
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-[#FFFBEB] border border-[#D97706]/30 space-y-1">
                  <p className="text-xs font-medium text-[#92400E]">छुटेका (Unanswered)</p>
                  <p className="font-display text-2xl font-bold text-[#D97706] tabular-nums">
                    {activeAttempt.unansweredCount}
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-[#F0FDFA] border border-[#0F766E]/35 space-y-1">
                  <p className="text-xs font-medium text-[#0F766E]">अङ्क / प्रतिशत</p>
                  <p className="font-display text-2xl font-bold text-[#142B4A] tabular-nums">
                    {activeAttempt.percentage}%
                  </p>
                  <p className="text-[11px] text-[#0F766E] tabular-nums">
                    {activeAttempt.pointsEarned ?? activeAttempt.correctCount}/
                    {activeAttempt.maxPoints ?? activeAttempt.totalQuestions} अङ्क
                  </p>
                </div>
              </div>

              {/* Pass Confirmation OR Constructive Not-Passed Feedback */}
              {activeAttempt.passed ? (
                <div className="p-5 rounded-xl bg-[#F0FDFA] border border-[#0F766E]/35 space-y-3">
                  <div className="space-y-1">
                    <h3 className="font-display text-base font-semibold text-[#142B4A] flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0" aria-hidden="true" />
                      <span>Test चरण पूरा पुष्टि (Learner Confirmation Required)</span>
                    </h3>
                    <p className="text-sm text-[#1E293B] leading-relaxed">
                      तपाईँले न्यूनतम ७०% मापदण्ड पूरा गर्नुभएको छ। स्वतः पूरा चिन्ह लाग्दैन —
                      तलको बटन थिची Test चरण पूरा भएको पुष्टि गर्नुहोस्।
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      disabled={completionBusy || activeAttempt.completionConfirmed}
                      onClick={() => void handleConfirmTestCompletion()}
                      className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-[#142B4A] hover:bg-[#0F223B] rounded-xl cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      <Check className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {completionBusy
                          ? 'प्रगति अद्यावधिक हुँदैछ...'
                          : activeAttempt.completionConfirmed
                            ? 'Test चरण पुष्टि भइसकेको छ'
                            : 'Confirm Test Completion (Test चरण पूरा पुष्टि गर्नुहोस्)'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setQuizShareModalOpen(true)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-[#15803D] bg-white hover:bg-[#F0FDF4] border border-[#15803D]/35 rounded-xl whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D]"
                    >
                      <Share2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>सफलता सेयर गर्नुहोस् (Share)</span>
                    </button>

                    {isFirestoreTestStepCompleted && (
                      <span className="text-xs font-semibold text-[#15803D]">
                        Firestore स्थिति: Test चरण पूरा भएको
                      </span>
                    )}
                  </div>

                  {completionNotice && (
                    <p role="status" className="text-xs sm:text-sm font-medium text-[#15803D] leading-relaxed">
                      {completionNotice}
                    </p>
                  )}
                  {completionError && (
                    <p role="alert" className="text-xs sm:text-sm font-medium text-[#DC2626] leading-relaxed">
                      {completionError}
                    </p>
                  )}
                </div>
              ) : (
                <div className="p-5 rounded-xl bg-[#FEF2F2] border border-[#DC2626]/30 space-y-2">
                  <p className="text-sm font-semibold text-[#142B4A]">
                    थप अभ्यास र उत्तर समीक्षाका लागि सुझाव
                  </p>
                  <p className="text-sm text-[#1E293B] leading-relaxed">
                    उत्तीर्ण हुन कम्तीमा {PASSING_THRESHOLD_PERCENT}% अङ्क आवश्यक पर्छ। पहिले
                    &ldquo;Answer Review&rdquo; मा गएर गलत वा छुटेका प्रश्नहरूको नेपाली र अङ्ग्रेजी
                    व्याख्या पढ्नुहोस्, त्यसपछि Practice Lab वा पुनः प्रयास गर्नुहोस्।
                  </p>
                </div>
              )}

              {/* Retry Policy Notice when all 3 attempts used */}
              {retryStatus.isExhausted && (
                <div
                  role="status"
                  className="p-4 rounded-xl bg-[#FFFBEB] border border-[#D97706]/35 text-xs sm:text-sm text-[#92400E] space-y-1"
                >
                  <p className="font-semibold text-[#92400E] flex items-center gap-2">
                    <Lock className="w-4 h-4 text-[#D97706] shrink-0" aria-hidden="true" />
                    <span>
                      प्रयास सीमा पूरा भयो ({retryStatus.attemptsUsed}/{retryStatus.maxAttempts})
                    </span>
                  </p>
                  <p className="text-[#1E293B]">
                    सबै ३ प्रयास IndexedDB मा सुरक्षित भइसकेकाले अर्को Retry उपलब्ध छैन। Retry
                    रिसेट गर्न भविष्यमा Admin/Reviewer अनुमति आवश्यक हुनेछ।
                  </p>
                </div>
              )}

              <div className="pt-4 border-t border-[#E2E8F0] flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setScreen('review')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold text-[#142B4A] bg-[#F4A62A] hover:bg-[#E5981D] rounded-xl cursor-pointer"
                >
                  <span>उत्तर समीक्षा गर्नुहोस् (Review Answers)</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  disabled={retryStatus.isExhausted}
                  onClick={startOrRetryQuiz}
                  className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium text-[#142B4A] bg-[#F7F9FC] hover:bg-[#F1F5F9] border border-[#E2E8F0] rounded-xl cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <RotateCcw className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
                  <span>
                    पुनः प्रयास (Retry · बाँकी {retryStatus.remainingAttempts}/
                    {retryStatus.maxAttempts})
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setScreen('history')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium text-[#142B4A] bg-[#F7F9FC] hover:bg-[#F1F5F9] border border-[#E2E8F0] rounded-xl cursor-pointer"
                >
                  <History className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
                  <span>प्रयास इतिहास ({attempts.length})</span>
                </button>

                {returnToAssessmentLevel && onReturnToAssessment && (
                  <button
                    type="button"
                    onClick={() => onReturnToAssessment(returnToAssessmentLevel)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-[#0F766E] hover:bg-[#0D645D] rounded-xl cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    <span>आधिकारिक मूल्याङ्कनमा फर्कनुहोस्</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* SCREEN 4: ANSWER REVIEW */}
          {screen === 'review' && activeAttempt && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-white border border-[#E2E8F0] shadow-xs p-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-[#0F766E] tabular-nums">
                    Answer Review · प्रयास #{activeAttempt.attemptNumber} ·{' '}
                    {activeAttempt.pointsEarned ?? activeAttempt.correctCount}/
                    {activeAttempt.maxPoints ?? activeAttempt.totalQuestions} अङ्क (
                    {activeAttempt.percentage}%) · Saved in IndexedDB
                  </p>
                  <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#142B4A]">
                    उत्तर समीक्षा र स्पष्ट व्याख्या (नेपाली / English)
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setScreen('result')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs sm:text-sm font-medium text-[#142B4A] bg-[#F7F9FC] hover:bg-[#F1F5F9] border border-[#E2E8F0] rounded-xl cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
                  <span>नतिजामा फर्कनुहोस्</span>
                </button>
              </div>

              {activeAttempt.questionResults.map((res, idx) => {
                const { question, status, selectedOptionText, correctOptionText } = res;
                const expectedSet = new Set(getExpectedOptionIndices(question));
                const chosenIndices =
                  Array.isArray(res.selectedOptionIndices) && res.selectedOptionIndices.length > 0
                    ? res.selectedOptionIndices
                    : typeof res.selectedOptionIndex === 'number'
                      ? [res.selectedOptionIndex]
                      : [];
                const chosenSet = new Set(chosenIndices);

                const borderTone =
                  status === 'correct'
                    ? 'border-[#15803D]/35'
                    : status === 'partial'
                      ? 'border-[#2563EB]/35'
                      : status === 'unanswered'
                        ? 'border-[#D97706]/35'
                        : 'border-[#DC2626]/35';

                return (
                  <article
                    key={question.id}
                    className={`rounded-2xl bg-white border shadow-xs p-6 space-y-4 ${borderTone}`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs text-[#64748B] tabular-nums">
                        प्रश्न {idx + 1} · {question.moduleTitle} ·{' '}
                        {QUESTION_TYPE_SHORT[question.type]}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold tabular-nums ${
                          status === 'correct'
                            ? 'text-[#15803D]'
                            : status === 'partial'
                              ? 'text-[#2563EB]'
                              : status === 'unanswered'
                                ? 'text-[#92400E]'
                                : 'text-[#DC2626]'
                        }`}
                      >
                        {status === 'correct' ? (
                          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                        ) : status === 'partial' ? (
                          <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                        ) : status === 'unanswered' ? (
                          <HelpCircle className="w-4 h-4 text-[#D97706] shrink-0" aria-hidden="true" />
                        ) : (
                          <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                        )}
                        <span>
                          {status === 'correct'
                            ? 'पूर्ण सही (Correct · +1)'
                            : status === 'partial'
                              ? `आंशिक सही (Partial Credit · +${res.pointsEarned})`
                              : status === 'unanswered'
                                ? 'छुटेको (Unanswered · 0)'
                                : 'गलत उत्तर (Incorrect · 0)'}
                        </span>
                      </span>
                    </div>

                    {question.scenarioContext && (
                      <div className="p-3.5 rounded-xl bg-[#F7F9FC] border border-[#E2E8F0] space-y-1">
                        <p className="text-xs font-semibold text-[#0F766E]">परिस्थिति सन्दर्भ</p>
                        <p className="text-xs sm:text-sm text-[#1E293B] leading-relaxed">
                          {question.scenarioContext}
                        </p>
                      </div>
                    )}

                    <h3 className="font-display text-base sm:text-lg font-medium text-[#142B4A] leading-snug">
                      {question.prompt}
                    </h3>

                    <div className="space-y-2">
                      {question.options.map((opt, optIdx) => {
                        const isRightOpt = expectedSet.has(optIdx);
                        const isPickedOpt = chosenSet.has(optIdx);
                        const tone = isRightOpt
                          ? 'bg-[#F0FDF4] border-[#15803D]/35 text-[#142B4A]'
                          : isPickedOpt
                            ? 'bg-[#FEF2F2] border-[#DC2626]/35 text-[#142B4A]'
                            : 'bg-[#F7F9FC] border-[#E2E8F0] text-[#64748B]';
                        return (
                          <div
                            key={`${question.id}-opt-${optIdx}`}
                            className={`px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm flex flex-wrap items-center justify-between gap-2 ${tone}`}
                          >
                            <span className={isRightOpt || isPickedOpt ? 'font-medium' : ''}>
                              {opt}
                            </span>
                            <span className="text-[11px] font-semibold shrink-0">
                              {isRightOpt && isPickedOpt
                                ? '✓ छानिएको · सही उत्तर'
                                : isRightOpt
                                  ? '✓ सही उत्तर'
                                  : isPickedOpt
                                    ? '✕ छानिएको गलत विकल्प'
                                    : ''}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                      <div className="p-3.5 rounded-xl bg-[#F7F9FC] border border-[#E2E8F0] space-y-1">
                        <p className="text-xs text-[#64748B]">तपाईँको उत्तर (Your Answer)</p>
                        <p
                          className={
                            status === 'correct'
                              ? 'text-[#15803D] font-semibold'
                              : status === 'partial'
                                ? 'text-[#2563EB] font-semibold'
                                : status === 'unanswered'
                                  ? 'text-[#92400E] font-semibold'
                                  : 'text-[#DC2626] font-semibold'
                          }
                        >
                          {selectedOptionText ?? 'उत्तर छनोट गरिएको छैन (Not Answered)'}
                        </p>
                      </div>
                      <div className="p-3.5 rounded-xl bg-[#F0FDF4] border border-[#15803D]/25 space-y-1">
                        <p className="text-xs text-[#15803D]">सही उत्तर (Correct Answer)</p>
                        <p className="text-[#142B4A] font-semibold">{correctOptionText}</p>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#E2E8F0] space-y-1.5 text-sm text-[#1E293B] leading-relaxed">
                      <p>
                        <strong className="text-[#142B4A]">व्याख्या (नेपाली):</strong>{' '}
                        {question.explanation}
                      </p>
                      {question.explanationEn && (
                        <p className="text-[#64748B]">
                          <strong className="text-[#142B4A]">Explanation (English):</strong>{' '}
                          {question.explanationEn}
                        </p>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* SCREEN 5: ATTEMPT HISTORY */}
          {screen === 'history' && (
            <div className="rounded-2xl bg-white border border-[#E2E8F0] shadow-xs p-6 sm:p-8 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-[#0F766E]">
                    Attempt History · स्थानीय IndexedDB अभिलेख ({actorScope.actorType === 'authenticated' ? 'UID-Scoped' : 'Guest Scope'})
                  </p>
                  <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#142B4A]">
                    सुरक्षित स्थानीय क्विज प्रयास इतिहास
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setScreen('overview')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs sm:text-sm font-semibold text-white bg-[#142B4A] hover:bg-[#0F223B] rounded-xl cursor-pointer"
                >
                  <span>Overview मा जानुहोस्</span>
                </button>
              </div>

              <div className="p-3.5 rounded-xl bg-[#F7F9FC] border border-[#E2E8F0] text-xs text-[#1E293B] leading-relaxed">
                स्पष्ट जानकारी: तलका प्रयासहरू यसै उपकरणको स्थानीय IndexedDB (`quizAttempts`) मा
                सुरक्षित छन् र पृष्ठ रिफ्रेसपछि पनि रहन्छन्। तर Quiz Cloud Sync हाल निष्क्रिय
                भएकाले Firestore/Cloud मा सिङ्क गरिएका छैनन्।
              </div>

              {attempts.length === 0 ? (
                <div className="p-8 rounded-xl bg-[#F7F9FC] border border-[#E2E8F0] text-center space-y-3">
                  <History className="w-7 h-7 text-[#0F766E] mx-auto" aria-hidden="true" />
                  <p className="text-sm font-semibold text-[#142B4A]">
                    यस मोड्युलका लागि स्थानीय IndexedDB मा कुनै क्विज प्रयास भेटिएन
                  </p>
                  <p className="text-xs text-[#64748B] max-w-md mx-auto">
                    क्विज सुरु गरी उत्तर बुझाएपछि तपाईँको प्रयास सङ्ख्या, अङ्क, प्रतिशत र उत्तीर्ण
                    स्थिति यहाँ स्थायी रूपमा सुरक्षित हुनेछ।
                  </p>
                  <button
                    type="button"
                    disabled={retryStatus.isExhausted || isQuizSessionActive}
                    onClick={startOrRetryQuiz}
                    className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-xs sm:text-sm font-semibold text-[#142B4A] bg-[#F4A62A] hover:bg-[#E5981D] rounded-xl cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <span>Start Quiz</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-[#E2E8F0]">
                  {attempts.map((item) => (
                    <div
                      key={item.id}
                      className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-[#142B4A]">{item.quizTitle}</p>
                        <p className="text-xs text-[#64748B] tabular-nums">
                          प्रयास #{item.attemptNumber}/{MAX_QUIZ_ATTEMPTS} · {item.completedAtLabel}
                        </p>
                        <div className="flex flex-wrap items-center gap-3 text-xs">
                          <span
                            className={`inline-flex items-center gap-1 font-semibold ${
                              item.passed ? 'text-[#15803D]' : 'text-[#DC2626]'
                            }`}
                          >
                            {item.passed ? (
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            ) : (
                              <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            )}
                            <span>{item.passed ? 'Pass (उत्तीर्ण)' : 'Not Passed'}</span>
                          </span>

                          <span className="inline-flex items-center gap-1 text-[#92400E] font-medium">
                            <Database className="w-3.5 h-3.5 text-[#0F766E] shrink-0" aria-hidden="true" />
                            <span>
                              {item.syncPreviewState === 'simulated_pending_sync'
                                ? 'Saved Locally (IndexedDB) · Pending Sync Preview (Not Cloud Synced)'
                                : item.syncPreviewState === 'simulated_offline'
                                  ? 'Saved Locally (IndexedDB · Offline · Not Firestore Saved)'
                                  : 'Saved Locally in IndexedDB (Not Firestore Saved)'}
                            </span>
                          </span>

                          {item.completionConfirmed && (
                            <span className="text-[#0F766E] font-medium">
                              ·{' '}
                              {item.completionPersistedToFirestore
                                ? 'Test चरण Firestore मा पुष्टि भयो'
                                : 'Test चरण स्थानीय रूपमा पुष्टि (Firestore बाँकी)'}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums">
                        <span className="font-bold text-[#142B4A]">
                          {item.pointsEarned ?? item.correctCount}/{item.maxPoints ?? item.totalQuestions} (
                          {item.percentage}%)
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedAttemptId(item.id);
                            setScreen('review');
                          }}
                          className="px-3.5 py-2 min-h-[40px] rounded-lg bg-[#F7F9FC] hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#0F766E] font-semibold cursor-pointer"
                        >
                          उत्तर समीक्षा
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Submit Confirmation Dialog */}
      {confirmSubmitOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="quiz-submit-confirm-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#080E1C]/65 backdrop-blur-sm p-4 safe-pb safe-px"
        >
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white border border-[#E5EAF2] p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <ShieldAlert className="w-6 h-6 text-[#D97706] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1.5">
                <h3
                  id="quiz-submit-confirm-title"
                  className="font-display text-lg font-semibold text-[#172033]"
                >
                  के तपाईँ क्विज बुझाउन निश्चित हुनुहुन्छ?
                </h3>
                <p className="text-sm text-[#1E293B] leading-relaxed tabular-nums">
                  कुल {questions.length} प्रश्नमध्ये {answeredCount} उत्तर छानिएका छन्
                  {unansweredCount > 0 ? ` (${unansweredCount} उत्तर बाँकी छन्)` : ''}।
                </p>
                <p className="text-xs text-[#64748B]">
                  बुझाएपछि अङ्क गणना भई Attempt #{retryStatus.attemptsUsed + 1}/
                  {retryStatus.maxAttempts} स्थानीय IndexedDB मा सुरक्षित हुनेछ।
                </p>
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setConfirmSubmitOpen(false)}
                className="px-4 py-2.5 min-h-[44px] text-xs sm:text-sm font-medium text-[#172033] bg-[#F7F9FC] hover:bg-[#F1F5FB] border border-[#E5EAF2] rounded-xl cursor-pointer disabled:opacity-40"
              >
                फर्केर जाँच्नुहोस्
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => void handleConfirmSubmit()}
                className="px-5 py-2.5 min-h-[44px] text-xs sm:text-sm font-semibold text-[#172033] bg-[#F4A62A] hover:bg-[#E5981D] rounded-xl cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {isSubmitting ? 'सुरक्षित हुँदैछ...' : 'अन्तिम बुझाइ पुष्टि गर्नुहोस्'}
              </button>
            </div>
          </div>
        </div>
      )}
      <LessonShareModal
        isOpen={quizShareModalOpen}
        payload={quizSharePayload}
        onClose={() => setQuizShareModalOpen(false)}
      />
    </section>
  );
}
