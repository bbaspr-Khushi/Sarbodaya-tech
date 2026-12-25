import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Circle,
  ClipboardCheck,
  Clock,
  Database,
  ExternalLink,
  Eye,
  FastForward,
  FileText,
  GraduationCap,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  ListChecks,
  LogIn,
  PenTool,
  PlayCircle,
  RefreshCw,
  Rocket,
  Save,
  Share2,
  ShieldCheck,
  Video,
  X,
} from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  CourseLevel,
  CourseModule,
  LEARNING_METHOD_STEPS,
  LessonResource,
  LevelId,
  MethodStepId,
} from '../data/platformContent';
import { useAuth } from '../contexts/AuthContext';
import { useCmsContent } from '../contexts/CmsContentContext';
import { useLanguage } from '../contexts/LanguageContext';
import { ResilientImage } from './ResilientImage';
import { getPracticeActivityById } from '../data/practiceActivities';
import { usePracticeSession } from '../hooks/usePracticeSession';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useCoursePlayerProgress } from '../hooks/useCoursePlayerProgress';
import { ActivityRunner } from './practice/ActivityRunner';
import { SyncStatusIndicator } from './practice/SyncStatusIndicator';
import { NetworkStatusBadge } from './pwa/NetworkStatusBar';
import { ModuleApplyPanel } from './course/ModuleApplyPanel';
import { LessonShareModal } from './course/LessonShareModal';
import {
  buildCourseCompleteSharePayload,
  buildLessonSharePayload,
  buildQuizPassSharePayload,
  type LessonSharePayload,
} from '../lib/lessonShareCard';
import {
  coursePlayerService,
  getModuleWatchAvailability,
  resolveCourseProgressRenderState,
  resolveInitialCourseLocation,
  resolveNotesDraftOnSync,
  shouldApplyAsyncSaveResult,
  STAGE_STATUS_LABELS,
  validateCloudActionPreconditions,
  validateStudyNotesInput,
} from '../lib/progress/coursePlayerController';
import { getCurriculumModuleMap } from '../lib/progress/curriculumMap';
import { calculateModuleProgress } from '../lib/progress/progressEngine';
import { resolveSafeVideo } from '../lib/videoUrl';
import { getScrollBehavior, trapFocusInContainer } from '../lib/accessibility';
import {
  EnrichedApplyTaskGuide,
  EnrichedDemosAndCasesBlock,
  EnrichedDetailedNotesBlock,
  EnrichedExamplesAndStepsBlock,
  EnrichedMistakesBlock,
  EnrichedTestSupplement,
} from './course/EnrichedLessonBlocks';
import { LearnBiteQuickCheck } from './course/LearnBiteQuickCheck';
import {
  applyBiteCheckResult,
  applyBiteCheckSkip,
  buildLessonBiteKey,
  getQuestionsForLearnBite,
  loadBiteCheckMap,
  saveBiteCheckMap,
  type BiteCheckMap,
  type BiteCheckScoreResult,
} from '../lib/quiz/biteQuickCheck';

interface CourseLessonItem {
  id: string;
  moduleIndex: number;
  lessonIndexInModule: number;
  globalIndex: number;
  title: string;
  module: CourseModule;
}

interface CoursePlayerProps {
  levelId: LevelId;
  initialLessonId?: string;
  initialStageId?: MethodStepId;
  onChangeLevel: (levelId: LevelId) => void;
  onSyncCourseLocation?: (
    levelId: LevelId,
    lessonId: string,
    stageId: MethodStepId,
    mode?: 'push' | 'replace'
  ) => void;
  onOpenCourseOverview: (levelId: LevelId) => void;
  onOpenPractice?: (levelId: LevelId, activityId?: string) => void;
  onOpenQuiz?: (levelId: LevelId, moduleIndex?: number, lessonId?: string) => void;
  onOpenReviewerPreview?: () => void;
  onBackToCatalogue: () => void;
  onBackToDashboard: () => void;
  returnToAssessmentLevel?: LevelId | null;
  onReturnToAssessment?: (levelId: LevelId) => void;
}

function getSafeExternalResources(resources?: LessonResource[]): LessonResource[] {
  if (!resources || resources.length === 0) return [];
  return resources.filter((res) => {
    try {
      const parsed = new URL(res.url);
      return parsed.protocol === 'https:';
    } catch {
      return false;
    }
  });
}

function buildLessonsForLevel(level: CourseLevel): CourseLessonItem[] {
  const items: CourseLessonItem[] = [];
  level.modules.forEach((mod, moduleIndex) => {
    if (mod.topics && mod.topics.length > 0) {
      mod.topics.forEach((topic, lessonIndexInModule) => {
        items.push({
          id: `${level.id}-m${moduleIndex}-l${lessonIndexInModule}`,
          moduleIndex,
          lessonIndexInModule,
          globalIndex: items.length,
          title: topic,
          module: mod,
        });
      });
    } else {
      items.push({
        id: `${level.id}-m${moduleIndex}-l0`,
        moduleIndex,
        lessonIndexInModule: 0,
        globalIndex: items.length,
        title: mod.title,
        module: mod,
      });
    }
  });
  return items;
}

export function CoursePlayer({
  levelId,
  initialLessonId,
  initialStageId,
  onChangeLevel,
  onSyncCourseLocation,
  onOpenCourseOverview,
  onOpenPractice,
  onOpenQuiz,
  onOpenReviewerPreview,
  onBackToCatalogue,
  onBackToDashboard,
  returnToAssessmentLevel,
  onReturnToAssessment,
}: CoursePlayerProps) {
  const {
    user,
    profile,
    profileLoading,
    profileError,
    enrollments,
    authBusy,
    retryLoadUserData,
    signInWithGoogle,
    enrollInLevel,
    saveLevelNotes,
  } = useAuth();
  const { levels, enrichedLessons } = useCmsContent();
  const { t, isEnglish } = useLanguage();
  const onlineState = useOnlineStatus();

  const level = useMemo(
    () => levels.find((l) => l.id === levelId) ?? levels[0],
    [levels, levelId]
  );

  const lessons = useMemo(() => buildLessonsForLevel(level), [level]);
  const [selectedLessonIndex, setSelectedLessonIndex] = useState(() => {
    if (!initialLessonId) return 0;
    const found = lessons.findIndex((item) => item.id === initialLessonId);
    return found >= 0 ? found : 0;
  });
  const [expandedModuleIndex, setExpandedModuleIndex] = useState<number>(() => {
    if (!initialLessonId) return 0;
    const found = lessons.find((item) => item.id === initialLessonId);
    return found ? found.moduleIndex : 0;
  });
  const [showModuleOverview, setShowModuleOverview] = useState(false);
  const [mobileCurriculumOpen, setMobileCurriculumOpen] = useState(false);
  const mobileTriggerRef = useRef<HTMLButtonElement>(null);
  const mobileCloseButtonRef = useRef<HTMLButtonElement>(null);
  const mobileDrawerRef = useRef<HTMLDivElement>(null);

  const [activeStage, setActiveStage] = useState<MethodStepId>(() =>
    initialStageId && ['learn', 'watch', 'practice', 'test', 'apply'].includes(initialStageId)
      ? initialStageId
      : 'learn'
  );
  const [activeLearnBite, setActiveLearnBite] = useState(0);
  const [biteMode, setBiteMode] = useState<'reading' | 'check'>('reading');
  const [biteCheckMap, setBiteCheckMap] = useState<BiteCheckMap>({});
  const [resumedNotice, setResumedNotice] = useState<string | null>(null);
  const [videoEmbedFailed, setVideoEmbedFailed] = useState(false);
  const [activeSharePayload, setActiveSharePayload] = useState<LessonSharePayload | null>(null);
  const [fontStep, setFontStep] = useState<number>(() => {
    if (typeof window === 'undefined') return 0;
    try {
      const savedStep = localStorage.getItem('ai_sikau_font_step');
      if (savedStep !== null) {
        const parsed = Number(savedStep);
        if (!isNaN(parsed) && parsed >= -2 && parsed <= 2) {
          return parsed;
        }
      }
      const savedScale = localStorage.getItem('ai_sikau_font_scale');
      if (savedScale === 'small') return -1;
      if (savedScale === 'large') return 1;
      if (savedScale === 'xlarge') return 2;
    } catch {}
    return 0;
  });

  useEffect(() => {
    try {
      localStorage.setItem('ai_sikau_font_step', String(fontStep));
    } catch {}
  }, [fontStep]);

  const fontScaleFactor = useMemo(() => {
    switch (fontStep) {
      case -2:
        return 0.85;
      case -1:
        return 0.925;
      case 1:
        return 1.125;
      case 2:
        return 1.25;
      case 0:
      default:
        return 1.0;
    }
  }, [fontStep]);

  const [enrollBusy, setEnrollBusy] = useState(false);
  const [enrollFeedback, setEnrollFeedback] = useState<string | null>(null);
  const [enrollError, setEnrollError] = useState<string | null>(null);

  // Secondary legacy cloud notes state (strictly separate from module-specific Apply)
  const [draftNotes, setDraftNotes] = useState('');
  const [notesSaving, setNotesSaving] = useState(false);
  const [notesSavedMsg, setNotesSavedMsg] = useState<string | null>(null);
  const [notesErrorMsg, setNotesErrorMsg] = useState<string | null>(null);

  const notesSaveSeqRef = useRef(0);
  const enrollSeqRef = useRef(0);
  const activeSessionContextRef = useRef<{ levelId: LevelId; uid: string | null }>({
    levelId: level.id,
    uid: user?.uid ?? null,
  });
  activeSessionContextRef.current = {
    levelId: level.id,
    uid: user?.uid ?? null,
  };
  const lastNotesSyncKeyRef = useRef<string | null>(null);
  const lastSyncedSavedNotesRef = useRef<string>('');
  const draftNotesRef = useRef<string>('');

  const stageCardAnchorRef = useRef<HTMLDivElement>(null);
  const learnSectionRef = useRef<HTMLDivElement>(null);
  const watchSectionRef = useRef<HTMLDivElement>(null);
  const practiceSectionRef = useRef<HTMLDivElement>(null);
  const summarySectionRef = useRef<HTMLDivElement>(null);
  const notesSectionRef = useRef<HTMLDivElement>(null);

  const {
    practiceMap,
    syncSnapshot,
    persistRevision,
    updateSubmission,
  } = usePracticeSession(level.id);

  const {
    actorScope,
    authReady,
    progressLoading,
    progressError,
    levelSummary,
    recordsByModule,
    savedResume,
    corruptedCount,
    busyStage,
    stageNotice,
    stageError,
    clearStageMessages,
    refreshProgress,
    refreshAfterMutation,
    confirmLearnLesson,
    confirmWatchStage,
    confirmPracticeStage,
    saveApplyStage,
    persistResume,
  } = useCoursePlayerProgress(level, onlineState.isOnline);

  const appliedResumeKeyRef = useRef<string | null>(null);
  const onSyncCourseLocationRef = useRef(onSyncCourseLocation);
  onSyncCourseLocationRef.current = onSyncCourseLocation;

  // Re-sync module progress whenever Practice IndexedDB write settles
  useEffect(() => {
    if (persistRevision > 0) {
      void refreshAfterMutation();
    }
  }, [persistRevision, refreshAfterMutation]);

  // Reset UI immediately when level, explicit initialLessonId, or initialStageId changes
  useEffect(() => {
    appliedResumeKeyRef.current = null;
    setResumedNotice(null);
    const resolvedStage: MethodStepId =
      initialStageId && ['learn', 'watch', 'practice', 'test', 'apply'].includes(initialStageId)
        ? initialStageId
        : 'learn';
    if (initialLessonId) {
      const matched = lessons.find((item) => item.id === initialLessonId);
      setSelectedLessonIndex(matched ? matched.globalIndex : 0);
      setExpandedModuleIndex(matched ? matched.moduleIndex : 0);
      setActiveStage(resolvedStage);
    } else {
      setSelectedLessonIndex(0);
      setExpandedModuleIndex(0);
      setActiveStage('learn');
    }
    setShowModuleOverview(false);
    setMobileCurriculumOpen(false);
    setEnrollFeedback(null);
    setEnrollError(null);
  }, [level.id, initialLessonId, initialStageId, lessons]);

  // Hydrate last visited lesson & stage from IndexedDB learnerResume once ready
  useEffect(() => {
    if (!authReady || progressLoading) return;
    const key = `${actorScope.actorId}__${level.id}__${initialLessonId ?? 'auto'}__${initialStageId ?? 'default'}`;
    if (appliedResumeKeyRef.current === key) return;
    appliedResumeKeyRef.current = key;

    const resolved = resolveInitialCourseLocation({
      initialLessonId,
      initialStageId,
      savedResume,
      lessons,
    });
    const matched = lessons[resolved.lessonIndex];
    if (!matched) return;

    setSelectedLessonIndex(resolved.lessonIndex);
    setExpandedModuleIndex(resolved.moduleIndex);
    setActiveStage(resolved.stageId);

    if (resolved.resumedFromSaved) {
      setResumedNotice(
        `अन्तिम पटक छोडेको स्थानमा पुनः खोलियो: मोड्युल ०${resolved.moduleIndex + 1} · ${resolved.stageId.toUpperCase()} चरण`
      );
    }

    onSyncCourseLocationRef.current?.(level.id, matched.id, resolved.stageId, 'replace');

    if (initialLessonId || resolved.resumedFromSaved) {
      void persistResume({
        moduleIndex: matched.moduleIndex,
        lessonId: matched.id,
        stageId: resolved.stageId,
      });
    }

    if (resolved.stageId !== 'learn' && (Boolean(initialStageId) || resolved.resumedFromSaved)) {
      window.setTimeout(() => scrollToStageSection(resolved.stageId), 80);
    }
  }, [
    authReady,
    progressLoading,
    actorScope.actorId,
    level.id,
    initialLessonId,
    initialStageId,
    savedResume,
    lessons,
    persistResume,
  ]);

  const currentLesson = lessons[selectedLessonIndex] ?? lessons[0];
  const enriched = enrichedLessons[currentLesson.id];
  const currentModule = currentLesson?.module ?? level.modules[0];
  const effectiveVideoUrl =
    (enriched?.videoUrl ?? '').trim() || (currentModule?.videoUrl ?? '').trim();
  const effectiveWatchModule = useMemo(
    () =>
      currentModule
        ? { ...currentModule, videoUrl: effectiveVideoUrl || undefined }
        : undefined,
    [currentModule, effectiveVideoUrl]
  );
  const enrollment = enrollments[level.id];
  const isVerifiedSignedIn = Boolean(user && user.emailVerified);

  const savedNotesForLevel = enrollment?.savedNotes ?? '';
  const notesSyncKey = `${user?.uid ?? 'guest'}__${level.id}`;

  useEffect(() => {
    const levelChanged = lastNotesSyncKeyRef.current !== notesSyncKey;
    if (levelChanged) {
      lastNotesSyncKeyRef.current = notesSyncKey;
      setNotesSavedMsg(null);
      setNotesErrorMsg(null);
      setNotesSaving(false);
      setEnrollFeedback(null);
      setEnrollError(null);
      setEnrollBusy(false);
    }

    const syncDecision = resolveNotesDraftOnSync({
      levelChanged,
      incomingSavedNotes: savedNotesForLevel,
      currentDraftNotes: draftNotesRef.current,
      lastSyncedSavedNotes: lastSyncedSavedNotesRef.current,
    });
    lastSyncedSavedNotesRef.current = syncDecision.nextSyncedSavedNotes;
    if (syncDecision.shouldUpdateDraft) {
      draftNotesRef.current = syncDecision.nextDraftNotes;
      setDraftNotes(syncDecision.nextDraftNotes);
    }
  }, [notesSyncKey, savedNotesForLevel]);

  useEffect(() => {
    setVideoEmbedFailed(false);
    setActiveLearnBite(0);
    setBiteMode('reading');
  }, [currentLesson.id, effectiveVideoUrl]);

  useEffect(() => {
    setBiteCheckMap(loadBiteCheckMap(actorScope.actorId));
  }, [actorScope.actorId]);

  const progressRenderState = resolveCourseProgressRenderState({
    authReady,
    progressLoading,
    progressError,
    levelSummary,
  });

  const currentModuleRecord = recordsByModule[currentLesson.moduleIndex] ?? null;

  const fallbackModuleSummary = useMemo(
    () =>
      calculateModuleProgress({
        levelId: level.id,
        moduleIndex: currentLesson.moduleIndex,
      }),
    [level.id, currentLesson.moduleIndex]
  );

  const currentModuleSummary =
    levelSummary?.modules[currentLesson.moduleIndex] ?? fallbackModuleSummary;

  const currentModuleMap = useMemo(
    () => getCurriculumModuleMap(level.id, currentLesson.moduleIndex),
    [level.id, currentLesson.moduleIndex]
  );

  const learnBites = useMemo(() => {
    const bites: Array<{
      id: 'overview' | 'notes' | 'examples' | 'demos' | 'mistakes';
      shortLabel: string;
      title: string;
      teaser: string;
    }> = [
      {
        id: 'overview',
        shortLabel: 'परिचय',
        title: 'परिचय, सिकाइ उद्देश्य र व्याख्या',
        teaser: 'यस पाठको मूल उद्देश्य र दैनिक सन्दर्भ',
      },
    ];
    if (enriched?.detailedNotesMarkdown.trim().length) {
      bites.push({
        id: 'notes',
        shortLabel: 'व्याख्या',
        title: 'विस्तृत पाठ व्याख्या',
        teaser: 'मुख्य अवधारणा र सरल नेपाली बुझाइ',
      });
    }
    if (enriched && (enriched.examples.length > 0 || enriched.stepByStepGuide.length > 0)) {
      bites.push({
        id: 'examples',
        shortLabel: 'उदाहरण',
        title: 'उदाहरण र चरणबद्ध कार्यविधि',
        teaser: 'वास्तविक जीवनका उदाहरण र प्रयोग विधि',
      });
    }
    if (
      enriched &&
      (enriched.practicalDemonstrations.length > 0 || enriched.caseStudies.length > 0)
    ) {
      bites.push({
        id: 'demos',
        shortLabel: 'Prompt/केस',
        title: 'नमुना Prompt र केस स्टडी',
        teaser: 'तुरुन्त प्रयोग गर्न मिल्ने Prompt र विश्लेषण',
      });
    }
    if (enriched && enriched.commonMistakes.length > 0) {
      bites.push({
        id: 'mistakes',
        shortLabel: 'सावधानी',
        title: 'सामान्य गल्ती र सुधारका उपाय',
        teaser: 'बच्नुपर्ने गल्ती र सही अभ्यास',
      });
    }
    return bites;
  }, [enriched]);

  const safeLearnBiteIndex = Math.min(activeLearnBite, Math.max(0, learnBites.length - 1));
  const currentLearnBite = learnBites[safeLearnBiteIndex] ?? learnBites[0];
  const isFirstLearnBite = safeLearnBiteIndex === 0;
  const isLastLearnBite = safeLearnBiteIndex >= learnBites.length - 1;
  const nextLearnBite = !isLastLearnBite ? learnBites[safeLearnBiteIndex + 1] : null;
  const prevLearnBite = !isFirstLearnBite ? learnBites[safeLearnBiteIndex - 1] : null;
  const learnBiteIds = useMemo(() => learnBites.map((b) => b.id), [learnBites]);

  const currentBiteQuestions = useMemo(
    () =>
      getQuestionsForLearnBite(
        level.id,
        currentLesson.id,
        learnBiteIds,
        currentLearnBite.id
      ),
    [level.id, currentLesson.id, learnBiteIds, currentLearnBite.id]
  );

  const currentBiteCheckKey = buildLessonBiteKey(currentLesson.id, currentLearnBite.id);
  const currentBiteCheckRecord = biteCheckMap[currentBiteCheckKey] ?? null;

  const activeStageIndex = LEARNING_METHOD_STEPS.findIndex((s) => s.id === activeStage);
  const nextStageMeta =
    activeStageIndex >= 0 && activeStageIndex < LEARNING_METHOD_STEPS.length - 1
      ? LEARNING_METHOD_STEPS[activeStageIndex + 1]
      : null;

  const scrollToStageSection = (stageId: MethodStepId) => {
    const refMap: Record<MethodStepId, React.RefObject<HTMLDivElement | null>> = {
      learn: learnSectionRef,
      watch: watchSectionRef,
      practice: practiceSectionRef,
      test: summarySectionRef,
      apply: notesSectionRef,
    };
    const target = refMap[stageId]?.current ?? stageCardAnchorRef.current;
    if (target) {
      target.scrollIntoView({ behavior: getScrollBehavior(), block: 'start' });
    }
  };

  const selectLearnBite = (index: number) => {
    const clamped = Math.max(0, Math.min(index, learnBites.length - 1));
    setActiveLearnBite(clamped);
    setBiteMode('reading');
    window.setTimeout(() => {
      const target = stageCardAnchorRef.current ?? learnSectionRef.current;
      if (target) {
        target.scrollIntoView({ behavior: getScrollBehavior(), block: 'start' });
      }
    }, 20);
  };

  const handleOpenBiteCheck = () => {
    setBiteMode('check');
    window.setTimeout(() => {
      const target = stageCardAnchorRef.current ?? learnSectionRef.current;
      if (target) {
        target.scrollIntoView({ behavior: getScrollBehavior(), block: 'start' });
      }
    }, 20);
  };

  const handleBiteCheckResult = (result: BiteCheckScoreResult) => {
    setBiteCheckMap((prev) => {
      const updated = applyBiteCheckResult(prev, currentLesson.id, currentLearnBite.id, result);
      saveBiteCheckMap(actorScope.actorId, updated);
      return updated;
    });
  };

  const closeMobileDrawer = () => {
    setMobileCurriculumOpen(false);
    mobileTriggerRef.current?.focus();
  };

  const openMobileDrawer = () => {
    setMobileCurriculumOpen(true);
  };

  // Keyboard navigation & focus management for mobile curriculum drawer (Scope A & Scope C)
  useEffect(() => {
    if (!mobileCurriculumOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      mobileCloseButtonRef.current?.focus();
    }, 40);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeMobileDrawer();
        return;
      }
      trapFocusInContainer(e, mobileDrawerRef.current);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileCurriculumOpen]);

  const selectLesson = (globalIdx: number, targetStage?: MethodStepId) => {
    const target = lessons[globalIdx];
    if (!target) return;
    const nextStage = targetStage ?? activeStage;
    setSelectedLessonIndex(globalIdx);
    setExpandedModuleIndex(target.moduleIndex);
    setShowModuleOverview(false);
    setMobileCurriculumOpen(false);
    setResumedNotice(null);
    setActiveLearnBite(0);
    setBiteMode('reading');
    clearStageMessages();
    if (targetStage) {
      setActiveStage(targetStage);
    }
    onSyncCourseLocationRef.current?.(level.id, target.id, nextStage, 'push');
    void persistResume({
      moduleIndex: target.moduleIndex,
      lessonId: target.id,
      stageId: nextStage,
    });
    if (targetStage) {
      window.setTimeout(() => scrollToStageSection(targetStage), 40);
    } else {
      window.scrollTo({ top: 0, behavior: getScrollBehavior() });
    }
  };

  const handleStageClick = (stageId: MethodStepId) => {
    setActiveStage(stageId);
    setBiteMode('reading');
    if (stageId === 'learn') {
      setActiveLearnBite(0);
    }
    setResumedNotice(null);
    onSyncCourseLocationRef.current?.(level.id, currentLesson.id, stageId, 'push');
    void persistResume({
      moduleIndex: currentLesson.moduleIndex,
      lessonId: currentLesson.id,
      stageId,
    });
    window.setTimeout(() => scrollToStageSection(stageId), 20);
  };

  const handleAdvanceAfterBite = () => {
    setBiteMode('reading');
    if (nextLearnBite) {
      selectLearnBite(safeLearnBiteIndex + 1);
    } else {
      handleStageClick('watch');
    }
  };

  const handleSkipBiteCheck = () => {
    setBiteCheckMap((prev) => {
      const updated = applyBiteCheckSkip(prev, currentLesson.id, currentLearnBite.id);
      saveBiteCheckMap(actorScope.actorId, updated);
      return updated;
    });
    handleAdvanceAfterBite();
  };

  const cloudActionStatus = validateCloudActionPreconditions({
    isVerifiedSignedIn,
    isOnline: onlineState.isOnline,
    profileLoading,
    profileError,
    hasProfile: Boolean(profile),
    actionLabel: 'तहगत क्लाउड नोट वा दर्ता',
  });

  const handleEnroll = async () => {
    const check = validateCloudActionPreconditions({
      isVerifiedSignedIn,
      isOnline: onlineState.isOnline,
      profileLoading,
      profileError,
      hasProfile: Boolean(profile),
      actionLabel: 'तह दर्ता',
    });
    if (!check.ok) {
      if (isVerifiedSignedIn) {
        setEnrollFeedback(null);
        setEnrollError(check.message);
      }
      return;
    }

    const requestId = ++enrollSeqRef.current;
    const targetLevelId = level.id;
    const targetUid = user?.uid ?? null;

    setEnrollBusy(true);
    setEnrollFeedback(null);
    setEnrollError(null);
    try {
      await enrollInLevel(targetLevelId);
      if (
        !shouldApplyAsyncSaveResult({
          requestId,
          activeRequestId: enrollSeqRef.current,
          requestLevelId: targetLevelId,
          currentLevelId: activeSessionContextRef.current.levelId,
          requestUid: targetUid,
          currentUid: activeSessionContextRef.current.uid,
        })
      ) {
        return;
      }
      setEnrollFeedback('यो सिकाइ तह तपाईँको खातामा सुरु गरियो।');
    } catch (err) {
      if (
        !shouldApplyAsyncSaveResult({
          requestId,
          activeRequestId: enrollSeqRef.current,
          requestLevelId: targetLevelId,
          currentLevelId: activeSessionContextRef.current.levelId,
          requestUid: targetUid,
          currentUid: activeSessionContextRef.current.uid,
        })
      ) {
        return;
      }
      setEnrollError(
        err instanceof Error && err.message && !err.message.startsWith('{')
          ? err.message
          : 'तह सुरु गर्न समस्या भयो। कृपया पुनः प्रयास गर्नुहोस्।'
      );
    } finally {
      if (
        shouldApplyAsyncSaveResult({
          requestId,
          activeRequestId: enrollSeqRef.current,
          requestLevelId: targetLevelId,
          currentLevelId: activeSessionContextRef.current.levelId,
          requestUid: targetUid,
          currentUid: activeSessionContextRef.current.uid,
        })
      ) {
        setEnrollBusy(false);
      }
    }
  };

  const handleSaveNotes = async () => {
    const check = validateCloudActionPreconditions({
      isVerifiedSignedIn,
      isOnline: onlineState.isOnline,
      profileLoading,
      profileError,
      hasProfile: Boolean(profile),
      actionLabel: 'अध्ययन नोट',
    });
    if (!check.ok) {
      if (isVerifiedSignedIn) {
        setNotesSavedMsg(null);
        setNotesErrorMsg(check.message);
      }
      return;
    }

    const validation = validateStudyNotesInput(draftNotes);
    if (!validation.valid) {
      setNotesSavedMsg(null);
      setNotesErrorMsg(validation.errorMessage);
      return;
    }

    const requestId = ++notesSaveSeqRef.current;
    const targetLevelId = level.id;
    const targetUid = user?.uid ?? null;
    const submittedNotes = validation.notes;

    setNotesSaving(true);
    setNotesSavedMsg(null);
    setNotesErrorMsg(null);
    try {
      await saveLevelNotes(targetLevelId, submittedNotes);
      if (
        !shouldApplyAsyncSaveResult({
          requestId,
          activeRequestId: notesSaveSeqRef.current,
          requestLevelId: targetLevelId,
          currentLevelId: activeSessionContextRef.current.levelId,
          requestUid: targetUid,
          currentUid: activeSessionContextRef.current.uid,
        })
      ) {
        return;
      }
      lastSyncedSavedNotesRef.current = submittedNotes;
      setNotesSavedMsg('तपाईँको तहगत अध्ययन नोट सुरक्षित गरियो।');
    } catch (err) {
      if (
        !shouldApplyAsyncSaveResult({
          requestId,
          activeRequestId: notesSaveSeqRef.current,
          requestLevelId: targetLevelId,
          currentLevelId: activeSessionContextRef.current.levelId,
          requestUid: targetUid,
          currentUid: activeSessionContextRef.current.uid,
        })
      ) {
        return;
      }
      setNotesErrorMsg(
        err instanceof Error && err.message && !err.message.startsWith('{')
          ? err.message
          : 'नोट सुरक्षित गर्न सकिएन। कृपया पुनः प्रयास गर्नुहोस्।'
      );
    } finally {
      if (
        shouldApplyAsyncSaveResult({
          requestId,
          activeRequestId: notesSaveSeqRef.current,
          requestLevelId: targetLevelId,
          currentLevelId: activeSessionContextRef.current.levelId,
          requestUid: targetUid,
          currentUid: activeSessionContextRef.current.uid,
        })
      ) {
        setNotesSaving(false);
      }
    }
  };

  const videoInfo = useMemo(
    () => resolveSafeVideo(effectiveVideoUrl),
    [effectiveVideoUrl]
  );
  const externalResources = getSafeExternalResources(currentModule?.resources);
  const watchAvailability = getModuleWatchAvailability(effectiveWatchModule, onlineState.isOnline);
  const activeStageMeta =
    LEARNING_METHOD_STEPS.find((s) => s.id === activeStage) ?? LEARNING_METHOD_STEPS[0];
  const activeStageDetail = currentModuleSummary.stages[activeStageMeta.id];

  const isCurrentLessonConfirmed = Boolean(
    currentModuleRecord?.learnLessonIds.includes(currentLesson.id)
  );

  const moduleLessonsList = useMemo(
    () => lessons.filter((item) => item.moduleIndex === currentLesson.moduleIndex),
    [lessons, currentLesson.moduleIndex]
  );

  const nextIncompleteModuleIndex = levelSummary
    ? coursePlayerService.getNextIncompleteModuleIndex(levelSummary)
    : null;

  const hasPrevious = selectedLessonIndex > 0;
  const hasNext = selectedLessonIndex < lessons.length - 1;
  const hasUnsavedNotes = draftNotes !== savedNotesForLevel;

  const moduleProgressPercent = currentModuleSummary.progressPercent;
  const completedStagesInModule = currentModuleSummary.completedStagesCount;

  const lessonSharePayload = useMemo(
    () =>
      buildLessonSharePayload({
        levelId: level.id,
        levelLabel: level.englishTitle.split('–')[0].trim(),
        moduleIndex: currentLesson.moduleIndex,
        lessonIndexInModule: currentLesson.lessonIndexInModule,
        lessonId: currentLesson.id,
        lessonTitle: currentLesson.title,
        moduleTitle: currentModule.title,
        summary: enriched?.introduction?.nepaliText ?? currentModule.summary ?? currentModule.detail,
        isModuleCompleted: currentModuleSummary.status === 'completed',
      }),
    [
      level.id,
      level.englishTitle,
      currentLesson.moduleIndex,
      currentLesson.lessonIndexInModule,
      currentLesson.id,
      currentLesson.title,
      currentModule.title,
      currentModule.summary,
      currentModule.detail,
      enriched?.introduction?.nepaliText,
      currentModuleSummary.status,
    ]
  );

  const courseCompleteSharePayload = useMemo(() => {
    if (
      !levelSummary ||
      levelSummary.totalModules === 0 ||
      levelSummary.completedModulesCount < levelSummary.totalModules
    ) {
      return null;
    }
    return buildCourseCompleteSharePayload({
      levelId: level.id,
      levelLabel: level.englishTitle.split('–')[0].trim(),
      courseTitleEnglish: level.englishTitle,
      courseTitleNepali: level.nepaliTitle,
      completedModulesCount: levelSummary.completedModulesCount,
      totalModules: levelSummary.totalModules,
      topicTitles: level.modules.map((m) => m.title),
      artworkPath: level.imagePath,
      learnerName: profile?.displayName || user?.displayName || undefined,
    });
  }, [
    levelSummary,
    level.id,
    level.englishTitle,
    level.nepaliTitle,
    level.modules,
    level.imagePath,
    profile?.displayName,
    user?.displayName,
  ]);

  const stageSubLabel = (stepId: MethodStepId): string => {
    const st = currentModuleSummary.stages[stepId];
    switch (stepId) {
      case 'learn':
        return `${currentModuleSummary.learnSubProgress.confirmedLessons}/${currentModuleSummary.learnSubProgress.totalLessons} पाठ`;
      case 'watch':
        return st.status === 'completed'
          ? 'पूरा भयो'
          : st.blockedReason === 'offline_video_unavailable'
            ? 'अफलाइन रोकिएको'
            : 'अवलोकन बाँकी';
      case 'practice':
        return `${currentModuleSummary.practiceSubProgress.completedActivities}/${currentModuleSummary.practiceSubProgress.totalActivities} अभ्यास`;
      case 'test':
        if (!currentModuleSummary.testSubProgress.hasDedicatedQuizQuestions) {
          return 'प्रश्न उपलब्ध छैन';
        }
        if (st.status === 'completed') {
          return 'उत्तीर्ण · पुष्टि';
        }
        if (currentModuleSummary.testSubProgress.hasPassedAttempt) {
          return 'पुष्टि बाँकी';
        }
        if (currentModuleSummary.testSubProgress.attemptsUsed > 0) {
          return `${currentModuleSummary.testSubProgress.attemptsUsed}/${currentModuleSummary.testSubProgress.maxAttempts} प्रयास`;
        }
        return '७०%+ पास';
      case 'apply':
        return st.status === 'completed'
          ? 'बुझाइसकिएको'
          : `${currentModuleSummary.applySubProgress.summaryNonWhitespaceLength}/२५+ अक्षर`;
    }
  };

  if (progressRenderState.status === 'loading') {
    return (
      <section
        id="course-player"
        aria-label="कोर्स प्लेयर लोड हुँदैछ"
        aria-busy="true"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6"
      >
        <div className="rounded-2xl bg-white border border-[#E5EAF2] shadow-xs p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onBackToCatalogue}
                className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] text-xs sm:text-sm font-medium text-[#172033] bg-[#F7F9FC] hover:bg-[#F1F5FB] border border-[#E5EAF2] rounded-xl transition-colors whitespace-nowrap cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                <span>कोर्स सूची (Courses)</span>
              </button>
              <button
                type="button"
                onClick={onBackToDashboard}
                className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] text-xs sm:text-sm font-medium text-[#172033] bg-[#F7F9FC] hover:bg-[#F1F5FB] border border-[#E5EAF2] rounded-xl transition-colors whitespace-nowrap cursor-pointer"
              >
                <LayoutDashboard className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                <span>ड्यासबोर्ड (Dashboard)</span>
              </button>
            </div>
            <p role="status" className="text-xs sm:text-sm font-medium text-[#2563EB]">
              स्थानीय IndexedDB बाट सिकाइ प्रगति र पाठ स्थान लोड हुँदैछ...
            </p>
          </div>
          <div className="pt-4 border-t border-[#E5EAF2] flex flex-col lg:flex-row lg:items-center justify-between gap-4 animate-pulse motion-reduce:animate-none">
            <div className="space-y-2 flex-1 max-w-xl">
              <div className="h-3.5 w-48 rounded bg-[#E5EAF2]" />
              <div className="h-7 w-72 rounded bg-[#E5EAF2]" />
              <div className="h-4 w-56 rounded bg-[#F1F5FB]" />
            </div>
            <div className="w-full lg:w-72 shrink-0 space-y-2">
              <div className="h-3.5 w-40 rounded bg-[#E5EAF2]" />
              <div className="h-2.5 w-full rounded-full bg-[#E5EAF2]" />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start animate-pulse motion-reduce:animate-none">
          <div className="hidden lg:block lg:col-span-4 rounded-2xl bg-white border border-[#E5EAF2] p-5 space-y-3">
            {[1, 2, 3, 4].map((slot) => (
              <div key={slot} className="h-16 rounded-xl bg-[#F7F9FC] border border-[#E5EAF2]" />
            ))}
          </div>
          <div className="lg:col-span-8 space-y-6">
            <div className="h-40 rounded-2xl bg-white border border-[#E5EAF2]" />
            <div className="h-36 rounded-2xl bg-white border border-[#E5EAF2]" />
            <div className="h-72 rounded-2xl bg-white border border-[#E5EAF2]" />
          </div>
        </div>
      </section>
    );
  }

  if (progressRenderState.status === 'error') {
    return (
      <section
        id="course-player"
        aria-label="कोर्स प्रगति लोड समस्या"
        className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14"
      >
        <div className="rounded-2xl bg-white border border-[#DC2626]/35 shadow-xs p-6 sm:p-8 space-y-5">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onBackToCatalogue}
              className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] text-xs sm:text-sm font-medium text-[#172033] bg-[#F7F9FC] hover:bg-[#F1F5FB] border border-[#E5EAF2] rounded-xl transition-colors whitespace-nowrap cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
              <span>कोर्स सूची (Courses)</span>
            </button>
            <button
              type="button"
              onClick={onBackToDashboard}
              className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] text-xs sm:text-sm font-medium text-[#172033] bg-[#F7F9FC] hover:bg-[#F1F5FB] border border-[#E5EAF2] rounded-xl transition-colors whitespace-nowrap cursor-pointer"
            >
              <LayoutDashboard className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
              <span>ड्यासबोर्ड (Dashboard)</span>
            </button>
          </div>

          <div className="flex items-start gap-3 pt-2">
            <AlertTriangle className="w-6 h-6 text-[#DC2626] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-2">
              <h1 className="font-display text-xl sm:text-2xl font-bold text-[#172033]">
                कोर्स प्रगति लोड गर्न समस्या भयो
              </h1>
              <p role="alert" className="text-sm text-[#DC2626] leading-relaxed">
                {progressRenderState.errorMessage}
              </p>
              {!onlineState.isOnline && (
                <p role="status" className="text-xs text-[#92400E] leading-relaxed">
                  तपाईँ हाल अफलाइन हुनुहुन्छ। स्थानीय प्रगति पढ्न इन्टरनेट आवश्यक पर्दैन, तर IndexedDB भण्डारण उपलब्ध हुनुपर्छ।
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void refreshProgress()}
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>पुनः लोड गर्नुहोस्</span>
            </button>
          </div>
        </div>
      </section>
    );
  }

  const renderCurriculumModules = () => (
    level.modules.map((mod, mIdx) => {
      const moduleLessons = lessons.filter((item) => item.moduleIndex === mIdx);
      const isExpanded = expandedModuleIndex === mIdx;
      const isCurrentModule = currentLesson.moduleIndex === mIdx;
      const modSummary = levelSummary?.modules[mIdx];
      const modRecord = recordsByModule[mIdx];
      const modDoneStages = modSummary?.completedStagesCount ?? 0;
      const modStatus = modSummary?.status ?? 'not_started';

      return (
        <div
          key={mod.title}
          className={`rounded-xl border transition-colors ${
            isCurrentModule
              ? 'bg-[#EFF6FF]/60 border-[#2563EB]/45'
              : 'bg-[#F7F9FC] border-[#E5EAF2]'
          }`}
        >
          <button
            type="button"
            onClick={() => setExpandedModuleIndex(isExpanded ? -1 : mIdx)}
            aria-expanded={isExpanded}
            className="w-full p-3.5 text-left flex items-start justify-between gap-2.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] rounded-xl"
          >
            <div className="space-y-0.5 min-w-0">
              <p className="text-xs font-semibold text-[#2563EB] tabular-nums flex items-center gap-1.5">
                {modStatus === 'completed' ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#15803D] shrink-0" aria-hidden="true" />
                ) : modStatus === 'in_progress' ? (
                  <Clock className="w-3.5 h-3.5 text-[#D97706] shrink-0" aria-hidden="true" />
                ) : (
                  <Circle className="w-3.5 h-3.5 text-[#64748B]/70 shrink-0" aria-hidden="true" />
                )}
                <span>
                  मोड्युल ०{mIdx + 1} · {modDoneStages}/5 चरण · {moduleLessons.length} पाठ
                </span>
              </p>
              <p className="font-display text-sm font-semibold text-[#172033] leading-snug">
                {mod.title}
              </p>
            </div>
            <ChevronRight
              className={`w-4 h-4 text-[#64748B] shrink-0 mt-1 transition-transform ${
                isExpanded ? 'rotate-90 text-[#2563EB]' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          {isExpanded && (
            <div className="px-2.5 pb-2.5 pt-1 border-t border-[#E5EAF2] space-y-1">
              {moduleLessons.map((lessonItem) => {
                const isSelected = lessonItem.globalIndex === selectedLessonIndex;
                const isLessonLearned = Boolean(
                  modRecord?.learnLessonIds.includes(lessonItem.id)
                );
                return (
                  <button
                    key={lessonItem.id}
                    type="button"
                    onClick={() => selectLesson(lessonItem.globalIndex)}
                    className={`w-full px-3 py-2.5 min-h-[42px] rounded-lg text-left flex items-start gap-2.5 text-xs sm:text-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] ${
                      isSelected
                        ? 'bg-[#2563EB] text-white font-semibold'
                        : 'text-[#172033] hover:bg-white hover:text-[#2563EB]'
                    }`}
                  >
                    {isLessonLearned ? (
                      <CheckCircle2
                        className={`w-4 h-4 shrink-0 mt-0.5 ${
                          isSelected ? 'text-[#F4A62A]' : 'text-[#15803D]'
                        }`}
                        aria-hidden="true"
                      />
                    ) : isSelected ? (
                      <PlayCircle
                        className="w-4 h-4 shrink-0 mt-0.5 text-[#F4A62A]"
                        aria-hidden="true"
                      />
                    ) : (
                      <Circle
                        className="w-4 h-4 shrink-0 mt-0.5 text-[#64748B]/70"
                        aria-hidden="true"
                      />
                    )}
                    <span className="leading-snug">{lessonItem.title}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      );
    })
  );

  return (
    <section
      id="course-player"
      aria-label={t('seo.courseTitle')}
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
      {/* Top Course Player Header Bar */}
      <div className="rounded-2xl bg-white border border-[#E5EAF2] shadow-xs p-3.5 sm:p-6 space-y-3 sm:space-y-5">
        {/* Compact Mobile Top Row */}
        <div className="flex lg:hidden items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBackToCatalogue}
            aria-label={t('nav.courses')}
            className="inline-flex items-center gap-1.5 px-2.5 min-h-[44px] text-xs font-medium text-[#172033] bg-[#F7F9FC] border border-[#E5EAF2] rounded-xl cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
          >
            <ArrowLeft className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
            <span>{t('nav.courses')}</span>
          </button>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar" role="group" aria-label={t('nav.levels')}>
            {levels.map((lvl) => {
              const active = lvl.id === level.id;
              return (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() => onChangeLevel(lvl.id)}
                  className={`px-2.5 min-h-[40px] text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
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

          <button
            type="button"
            onClick={() => onOpenCourseOverview(level.id)}
            aria-label={t('nav.levels')}
            className="inline-flex items-center justify-center w-11 h-11 text-[#2563EB] bg-[#EFF6FF] border border-[#2563EB]/25 rounded-xl cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
          >
            <BookOpen className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Full Desktop Action Row */}
        <div className="hidden lg:flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onBackToCatalogue}
              className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[44px] text-xs sm:text-sm font-medium text-[#172033] bg-[#F7F9FC] hover:bg-[#F1F5FB] border border-[#E5EAF2] rounded-xl transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
            >
              <ArrowLeft className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
              <span>{t('nav.courses')}</span>
            </button>

            <button
              type="button"
              onClick={onBackToDashboard}
              className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[44px] text-xs sm:text-sm font-medium text-[#172033] bg-[#F7F9FC] hover:bg-[#F1F5FB] border border-[#E5EAF2] rounded-xl transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
            >
              <LayoutDashboard className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
              <span>{t('player.backToDashboard')}</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenCourseOverview(level.id)}
              className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[44px] text-xs sm:text-sm font-medium text-[#2563EB] bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#2563EB]/30 rounded-xl transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
            >
              <BookOpen className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
              <span>{isEnglish ? 'Level Overview' : 'तह सारांश'}</span>
            </button>
          </div>

          {/* Level Switcher */}
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="कोर्स तह छनोट">
            {levels.map((lvl) => {
              const active = lvl.id === level.id;
              return (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() => onChangeLevel(lvl.id)}
                  className={`px-3 py-2 min-h-[44px] text-xs font-medium rounded-xl border transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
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

        <div className="pt-3 sm:pt-4 border-t border-[#E5EAF2] flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-4">
          <div className="space-y-1 sm:space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs font-semibold text-[#2563EB] tabular-nums">
              <span>{level.code}</span>
              <span aria-hidden="true">·</span>
              <span className="hidden sm:inline">{level.formatLabel}</span>
              <span aria-hidden="true" className="hidden sm:inline">·</span>
              <span>
                मोड्युल ०{currentLesson.moduleIndex + 1}/{level.modules.length} · पाठ{' '}
                {selectedLessonIndex + 1}/{lessons.length}
              </span>
              <span aria-hidden="true" className="hidden sm:inline">·</span>
              <span className="hidden sm:inline text-[#64748B]">
                {actorScope.actorType === 'authenticated'
                  ? 'खाता (UID) स्थानीय प्रगति'
                  : 'अतिथि (Guest) स्थानीय प्रगति'}
              </span>
            </div>
            <h1 className="font-display text-lg sm:text-2xl font-bold text-[#172033] leading-snug">
              {level.englishTitle}
            </h1>
            <p className="hidden sm:block text-sm font-semibold text-[#2563EB]">{level.nepaliTitle}</p>
            {level.audienceNote && (
              <div className="hidden sm:inline-flex items-start gap-2 text-xs font-medium text-[#172033] bg-[#EFF6FF] border border-[#2563EB]/25 rounded-lg px-3 py-1.5 pt-0.5">
                <GraduationCap className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" aria-hidden="true" />
                <span>{level.audienceNote}</span>
              </div>
            )}
          </div>

          <div className="w-full lg:w-72 shrink-0 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-medium text-[#172033] tabular-nums">
              <span>
                मोड्युल ०{currentLesson.moduleIndex + 1} प्रगति:{' '}
                {completedStagesInModule}/{currentModuleSummary.totalStages} चरण
              </span>
              <span className="font-semibold text-[#2563EB]">{moduleProgressPercent}%</span>
            </div>
            <div
              role="progressbar"
              aria-valuenow={moduleProgressPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="वर्तमान मोड्युल प्रगति"
              className="h-2 w-full rounded-full bg-[#E5EAF2] overflow-hidden"
            >
              <div
                className="h-full bg-[#0EA5E9] transition-all duration-300"
                style={{ width: `${moduleProgressPercent}%` }}
              />
            </div>
            {levelSummary && (
              <p className="text-xs text-[#64748B] tabular-nums">
                तह समग्र: {levelSummary.completedModulesCount}/{levelSummary.totalModules}{' '}
                मोड्युल सम्पन्न ({levelSummary.progressPercent}%)
              </p>
            )}
          </div>
        </div>

        {resumedNotice && (
          <p role="status" aria-live="polite" aria-atomic="true" className="text-xs font-medium text-[#2563EB] flex items-center gap-2">
            <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{resumedNotice}</span>
          </p>
        )}

        {progressError && (
          <div
            role="alert"
            aria-live="assertive"
            aria-atomic="true"
            className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#DC2626]/30 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm text-[#DC2626]"
          >
            <span className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{progressError}</span>
            </span>
            <button
              type="button"
              onClick={() => void refreshProgress()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg bg-white border border-[#DC2626]/35 text-xs font-semibold text-[#172033] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626]"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>पुनः लोड</span>
            </button>
          </div>
        )}

        {corruptedCount > 0 && (
          <p role="status" aria-live="polite" aria-atomic="true" className="text-xs font-medium text-[#92400E]">
            स्थानीय भण्डारणमा भेटिएका {corruptedCount} अमान्य प्रगति अभिलेख सुरक्षित रूपमा छोडिएका छन्।
          </p>
        )}

        {returnToAssessmentLevel && onReturnToAssessment && (
          <div
            role="region"
            aria-label="प्रमाणपत्र मूल्याङ्कनमा फर्कने विकल्प"
            className="p-4 rounded-xl bg-[#EFF6FF] border border-[#2563EB]/35 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="space-y-0.5">
              <p className="text-xs font-bold text-[#2563EB]">
                प्रमाणपत्र मूल्याङ्कन पुनः अध्ययन (Course Review Mode)
              </p>
              <p className="text-xs sm:text-sm text-[#172033]">
                आवश्यक मोड्युल र पाठहरू दोहोर्‍याएपछि{' '}
                <strong>
                  {returnToAssessmentLevel === 'basic'
                    ? 'Basic Level'
                    : returnToAssessmentLevel === 'intermediate'
                      ? 'Intermediate Level'
                      : 'Advanced / Master Level'}
                </strong>{' '}
                को सोही मूल्याङ्कनमा सिधै फर्कन सक्नुहुन्छ।
              </p>
            </div>
            <button
              type="button"
              onClick={() => onReturnToAssessment(returnToAssessmentLevel)}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] text-xs sm:text-sm font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-xl shadow-xs transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>सोही मूल्याङ्कनमा फर्कनुहोस्</span>
            </button>
          </div>
        )}
      </div>

      {/* Mobile Curriculum Toggle (Scope A & Scope C) */}
      <div className="lg:hidden">
        <button
          ref={mobileTriggerRef}
          type="button"
          onClick={() => (mobileCurriculumOpen ? closeMobileDrawer() : openMobileDrawer())}
          aria-expanded={mobileCurriculumOpen}
          aria-controls="mobile-curriculum-drawer"
          aria-label="पाठ्यक्रम मेनु खोल्नुहोस् (Open Curriculum Menu)"
          className="w-full flex items-center justify-between gap-3 px-4 py-3.5 min-h-[48px] rounded-xl bg-white border border-[#E5EAF2] shadow-xs text-sm font-semibold text-[#172033] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:ring-offset-2"
        >
          <span className="flex items-center gap-2 min-w-0 truncate">
            <Layers className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />
            <span className="truncate py-0.5">
              मोड्युल ०{currentLesson.moduleIndex + 1}: {currentModule.title} (
              {completedStagesInModule}/5)
            </span>
          </span>
          <ChevronDown
            className={`w-4 h-4 text-[#2563EB] shrink-0 transition-transform ${
              mobileCurriculumOpen ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </button>
      </div>

      {/* Mobile Curriculum Modal Drawer (Scope A & Scope C) */}
      {mobileCurriculumOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="mobile-curriculum-drawer-title"
          id="mobile-curriculum-drawer"
          ref={mobileDrawerRef}
          className="fixed inset-0 z-50 flex justify-start lg:hidden"
        >
          {/* Backdrop */}
          <div
            onClick={closeMobileDrawer}
            className="fixed inset-0 bg-[#0F172A]/60 backdrop-blur-xs transition-opacity cursor-pointer"
            aria-hidden="true"
          />

          {/* Drawer Panel */}
          <div className="relative w-full max-w-[88vw] sm:max-w-md bg-white h-[100dvh] rounded-r-3xl shadow-2xl flex flex-col z-10 overflow-hidden">
            {/* Drawer Header */}
            <div className="flex items-center justify-between gap-3 px-5 py-4 safe-pt border-b border-[#E5EAF2] bg-[#F7F9FC]">
              <div>
                <h2
                  id="mobile-curriculum-drawer-title"
                  className="font-display text-base font-bold text-[#172033]"
                >
                  पाठ्यक्रम संरचना
                </h2>
                <p className="text-xs text-[#64748B] tabular-nums">
                  {level.modules.length} मोड्युल · {lessons.length} पाठ
                </p>
              </div>
              <button
                ref={mobileCloseButtonRef}
                type="button"
                onClick={closeMobileDrawer}
                aria-label="मेनु बन्द गर्नुहोस् (Close Menu)"
                className="p-2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white border border-[#E5EAF2] text-[#172033] hover:bg-[#F1F5FB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer"
              >
                <X className="w-5 h-5 text-[#172033]" aria-hidden="true" />
              </button>
            </div>

            {/* Scrollable Curriculum List */}
            <div className="flex-1 overflow-y-auto p-4 safe-pb space-y-2.5 overscroll-contain">
              {renderCurriculumModules()}
            </div>
          </div>
        </div>
      )}

      {/* Main Two-Column Course Player Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Sidebar: Course Level -> Module -> Lesson (Desktop Only) */}
        <aside
          aria-label="कोर्स मोड्युल र पाठ सूची"
          className="hidden lg:block lg:col-span-4 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs p-4 sm:p-5 space-y-4 lg:sticky lg:top-24"
        >
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E5EAF2]">
            <div>
              <h2 className="font-display text-sm font-semibold text-[#172033]">
                पाठ्यक्रम संरचना
              </h2>
              <p className="text-xs text-[#64748B] tabular-nums">
                {level.modules.length} मोड्युल · {lessons.length} पाठ
              </p>
            </div>
            {levelSummary?.levelStatus === 'completed' && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D]">
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                तह सम्पन्न
              </span>
            )}
          </div>

          <div className="space-y-2.5 max-h-[65vh] overflow-y-auto pr-1">
            {renderCurriculumModules()}
          </div>
        </aside>

        {/* Right Column: Focused Lesson Experience */}
        <div className="lg:col-span-8 space-y-6 min-w-0">
          {/* Full Course Completed Celebration Banner */}
          {courseCompleteSharePayload && (
            <div
              role="status"
              className="rounded-2xl bg-gradient-to-br from-[#F0FDF4] via-[#EFF6FF] to-white border border-[#15803D]/35 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs"
            >
              <div className="space-y-1">
                <p className="text-xs font-semibold text-[#15803D] flex items-center gap-1.5 tabular-nums">
                  <GraduationCap className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    पूरा कोर्स सम्पन्न ({levelSummary?.completedModulesCount}/{levelSummary?.totalModules} मोड्युल · १००%)
                  </span>
                </p>
                <p className="font-display text-base font-bold text-[#172033]">
                  बधाई छ! तपाईँले &ldquo;{level.englishTitle.split('–')[0].trim()}&rdquo; तहका सबै मोड्युल पूरा गर्नुभयो।
                </p>
                <p className="text-xs text-[#64748B]">
                  पाठ र मुख्य विषयहरूसहितको स्मार्ट कार्ड परिवार र साथीहरूसँग सेयर गर्नुहोस्।
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveSharePayload(courseCompleteSharePayload)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-xs sm:text-sm font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded-xl whitespace-nowrap cursor-pointer shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D]"
              >
                <Share2 className="w-4 h-4" aria-hidden="true" />
                <span>कोर्स सफलता सेयर गर्नुहोस् (Share Course)</span>
              </button>
            </div>
          )}

          {/* Module Completed Banner (Only when ALL 5 stages === completed) */}
          {currentModuleSummary.status === 'completed' && (
            <div
              role="status"
              className="rounded-2xl bg-[#F0FDF4] border border-[#15803D]/35 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <p className="text-xs font-semibold text-[#15803D] flex items-center gap-1.5 tabular-nums">
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>मोड्युल ०{currentLesson.moduleIndex + 1} सम्पन्न (५/५ चरण · १००%)</span>
                </p>
                <p className="font-display text-base font-semibold text-[#172033]">
                  &ldquo;{currentModule.title}&rdquo; का Learn, Watch, Practice, Test र Apply सबै चरण पूरा भयो।
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveSharePayload(lessonSharePayload)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs sm:text-sm font-semibold text-[#172033] bg-white hover:bg-[#F7F9FC] border border-[#15803D]/35 rounded-xl whitespace-nowrap cursor-pointer shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D]"
                >
                  <Share2 className="w-4 h-4 text-[#15803D]" aria-hidden="true" />
                  <span>सेयर गर्नुहोस् (Share)</span>
                </button>
                {nextIncompleteModuleIndex !== null &&
                  nextIncompleteModuleIndex !== currentLesson.moduleIndex && (
                    <button
                      type="button"
                      onClick={() => {
                        const nextModLesson = lessons.find(
                          (item) => item.moduleIndex === nextIncompleteModuleIndex
                        );
                        if (nextModLesson) {
                          selectLesson(nextModLesson.globalIndex, 'learn');
                        }
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs sm:text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl whitespace-nowrap cursor-pointer shrink-0"
                    >
                      <span>अर्को मोड्युल सुरु गर्नुहोस्</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
              </div>
            </div>
          )}

          {/* 1. Lesson Header & Breadcrumb */}
          <div className="rounded-2xl bg-white border border-[#E5EAF2] shadow-xs p-4 sm:p-8 space-y-4 sm:space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <nav
                aria-label="पाठ स्थान"
                className="flex flex-wrap items-center gap-1.5 text-xs text-[#64748B] tabular-nums"
              >
                <span className="text-[#2563EB] font-semibold">
                  {level.englishTitle.split('–')[0].trim()}
                </span>
                <span aria-hidden="true">/</span>
                <span>मोड्युल ०{currentLesson.moduleIndex + 1}</span>
                <span aria-hidden="true">/</span>
                <span className="text-[#172033] font-medium">
                  पाठ {currentLesson.lessonIndexInModule + 1}
                </span>
              </nav>

              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1 bg-[#F7F9FC] border border-[#E5EAF2] rounded-xl p-0.5" role="group" aria-label="फन्ट साइज कन्ट्रोल">
                  <span className="text-[11px] text-[#64748B] px-1 font-medium hidden sm:inline">फन्ट:</span>
                  <button
                    type="button"
                    disabled={fontStep <= -2}
                    onClick={() => setFontStep((prev) => Math.max(-2, prev - 1))}
                    title="अक्षर सानो बनाउनुहोस् (Decrease Font Size)"
                    className="px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer text-[#475569] hover:bg-white disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    A-
                  </button>
                  <button
                    type="button"
                    disabled={fontStep >= 2}
                    onClick={() => setFontStep((prev) => Math.min(2, prev + 1))}
                    title="अक्षर ठूलो बनाउनुहोस् (Increase Font Size)"
                    className="px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer text-[#475569] hover:bg-white disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    A+
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setShowModuleOverview((prev) => !prev)}
                  className="text-xs font-semibold text-[#2563EB] hover:text-[#172033] underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] rounded-md px-1 py-0.5 whitespace-nowrap"
                >
                  {showModuleOverview ? 'पाठ दृश्य' : 'मोड्युल'}
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#172033] leading-tight">
                {currentLesson.title}
              </h2>
              <p className="text-sm sm:text-base text-[#172033] leading-relaxed">
                <strong className="text-[#172033] font-semibold">{currentModule.title}:</strong>{' '}
                {currentModule.detail}
              </p>
              <p className="text-xs text-[#64748B] tabular-nums">
                {isEnglish ? 'Module status:' : 'मोड्युल स्थिति:'}{' '}
                <strong className="text-[#172033]">
                  {t(`stage.status.${currentModuleSummary.status}` as 'stage.status.completed')} ({completedStagesInModule}/5)
                </strong>
              </p>
            </div>

            {/* Optional Module Overview Panel (Back to Module view) */}
            {showModuleOverview && (
              <div className="p-4 sm:p-5 rounded-xl bg-[#F7F9FC] border border-[#2563EB]/35 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-[#172033]">
                    {t('levelModal.modulePrefix', { num: `0${currentLesson.moduleIndex + 1}` })}
                  </p>
                  <span className="text-xs text-[#64748B] tabular-nums">
                    {currentModuleSummary.learnSubProgress.confirmedLessons}/
                    {moduleLessonsList.length}
                  </span>
                </div>
                <div className="divide-y divide-[#E5EAF2]">
                  {moduleLessonsList.map((item) => {
                    const isLearned = Boolean(
                      currentModuleRecord?.learnLessonIds.includes(item.id)
                    );
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => selectLesson(item.globalIndex)}
                        className="w-full py-2.5 px-2 text-left flex items-center justify-between gap-3 text-sm text-[#172033] hover:text-[#2563EB] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] rounded-lg"
                      >
                        <span className="flex items-center gap-2">
                          {isLearned ? (
                            <CheckCircle2
                              className="w-4 h-4 text-[#15803D] shrink-0"
                              aria-hidden="true"
                            />
                          ) : (
                            <Circle className="w-4 h-4 text-[#64748B]/70 shrink-0" aria-hidden="true" />
                          )}
                          <span>
                            {item.lessonIndexInModule + 1}. {item.title}
                          </span>
                        </span>
                        <span className="text-xs font-semibold text-[#2563EB] shrink-0">
                          {item.globalIndex === selectedLessonIndex ? 'हालको पाठ' : 'खोल्नुहोस्'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* 2. Compact Symbol-First Learning Journey Bar (Icon-Only + Tooltips) */}
          <div className="rounded-2xl bg-white border border-[#E5EAF2] shadow-xs px-3 py-2.5 sm:px-4 sm:py-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-4">
              {/* 5 Minimal Icon-Only Stage Symbols with Pure CSS Tooltips */}
              <div
                role="navigation"
                aria-label={t('player.stageBarAria')}
                className="flex items-center gap-1.5 sm:gap-2"
              >
                {LEARNING_METHOD_STEPS.map((step) => {
                  const detail = currentModuleSummary.stages[step.id];
                  const isDone = detail.status === 'completed';
                  const isInProgress = detail.status === 'in_progress';
                  const isBlocked = Boolean(detail.blockedReason);
                  const isActive = activeStage === step.id;
                  const StageIcon =
                    step.id === 'learn'
                      ? BookOpen
                      : step.id === 'watch'
                        ? Eye
                        : step.id === 'practice'
                          ? PenTool
                          : step.id === 'test'
                            ? ClipboardCheck
                            : Rocket;
                  const stageLabel = t(`stage.${step.id}` as 'stage.learn');
                  const statusText = t(`stage.status.${detail.status}` as 'stage.status.completed');
                  const tooltipLabel = `${stageLabel} (${statusText})`;

                  return (
                    <button
                      key={step.id}
                      type="button"
                      onClick={() => handleStageClick(step.id)}
                      aria-label={tooltipLabel}
                      aria-current={isActive ? 'step' : undefined}
                      title={tooltipLabel}
                      className={`group relative inline-flex items-center justify-center w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl border transition-all duration-150 cursor-pointer active:scale-[0.95] focus-visible:outline-none focus-visible:ring-2 ${
                        isActive
                          ? 'bg-[#2563EB] border-[#2563EB] text-white shadow-sm focus-visible:ring-[#F4A62A]'
                          : isDone
                            ? 'bg-[#EFF6FF] border-[#2563EB]/40 text-[#2563EB] hover:bg-[#DBEAFE] focus-visible:ring-[#2563EB]'
                            : isInProgress
                              ? 'bg-[#FFFBEB] border-[#D97706]/40 text-[#B45309] hover:bg-[#FEF3C7] focus-visible:ring-[#2563EB]'
                              : 'bg-[#F7F9FC] border-[#E5EAF2] text-[#475569] hover:text-[#2563EB] hover:border-[#2563EB]/40 focus-visible:ring-[#2563EB]'
                      }`}
                    >
                      <StageIcon className="w-5 h-5" aria-hidden="true" />

                      {/* Corner Status Marker (non-color state indicator) */}
                      {isDone && (
                        <span
                          aria-hidden="true"
                          className={`absolute -top-1 -right-1 inline-flex items-center justify-center w-4 h-4 rounded-full bg-white shadow-xs border ${
                            isActive ? 'border-[#2563EB]/30 text-[#15803D]' : 'border-[#15803D]/30 text-[#15803D]'
                          }`}
                        >
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                        </span>
                      )}
                      {!isDone && (isInProgress || isBlocked) && (
                        <span
                          aria-hidden="true"
                          className="absolute -top-1 -right-1 inline-flex items-center justify-center w-4 h-4 rounded-full bg-white shadow-xs border border-[#D97706]/40 text-[#D97706]"
                        >
                          <Clock className="w-2.5 h-2.5" />
                        </span>
                      )}

                      {/* Pure CSS Hover / Focus Tooltip */}
                      <span
                        role="tooltip"
                        className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2.5 py-1 rounded-lg bg-[#0D1B3E] text-white text-xs font-medium whitespace-nowrap shadow-lg opacity-0 translate-y-1 transition-all duration-150 group-hover:opacity-100 group-hover:translate-y-0 group-focus-visible:opacity-100 group-focus-visible:translate-y-0 z-30"
                      >
                        {stageLabel}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Active Stage Name & Compact Progress / Auth Slot */}
              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 ml-auto">
                <span className="text-sm sm:text-base font-bold text-[#172033] whitespace-nowrap">
                  {t(`stage.${activeStage}` as 'stage.learn')}
                </span>

                {!isVerifiedSignedIn ? (
                  <button
                    type="button"
                    onClick={() => void signInWithGoogle()}
                    disabled={authBusy}
                    className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl cursor-pointer disabled:opacity-60 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
                  >
                    <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">{t('player.googleLogin')}</span>
                  </button>
                ) : !enrollment ? (
                  <button
                    type="button"
                    onClick={() => void handleEnroll()}
                    disabled={enrollBusy || !cloudActionStatus.ok}
                    className="px-3 py-2 min-h-[40px] text-xs font-semibold text-[#172033] bg-[#F4A62A] hover:bg-[#E5981D] rounded-xl cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#142B4A]"
                  >
                    {enrollBusy ? t('common.processing') : t('player.startEnroll')}
                  </button>
                ) : (
                  <span className="text-xs sm:text-sm font-bold text-[#15803D] tabular-nums whitespace-nowrap">
                    {completedStagesInModule}/5
                  </span>
                )}
              </div>
            </div>

            {isVerifiedSignedIn && !enrollment && !cloudActionStatus.ok && (
              <div className="p-2.5 rounded-xl bg-[#FFFBEB] border border-[#D97706]/30 flex flex-wrap items-center justify-between gap-2 text-xs text-[#92400E]">
                <span>{cloudActionStatus.message}</span>
                {cloudActionStatus.reason === 'profile_missing' && (
                  <button
                    type="button"
                    onClick={() => void retryLoadUserData()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#D97706]/35 font-semibold text-[#172033] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D97706]"
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>प्रोफाइल पुनः लोड</span>
                  </button>
                )}
              </div>
            )}

            {enrollFeedback && (
              <p role="status" aria-live="polite" aria-atomic="true" className="text-xs font-medium text-[#15803D]">
                {enrollFeedback}
              </p>
            )}
            {enrollError && (
              <p role="alert" aria-live="assertive" aria-atomic="true" className="text-xs font-medium text-[#DC2626]">
                {enrollError}
              </p>
            )}
          </div>

          {/* 3. Single-Bite Lesson Content Window (Only Active Stage Mounted) */}
          <div ref={stageCardAnchorRef} className="scroll-mt-24 space-y-6">
            {/* A. Learn Window (with Sub-Cards) */}
            {activeStage === 'learn' && (
              <div
                key="stage-learn"
                ref={learnSectionRef}
                className="step-fade-in rounded-2xl bg-white border border-[#E5EAF2] shadow-xs p-6 sm:p-8 space-y-6 scroll-mt-24"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <p className="text-xs sm:text-sm font-semibold text-[#2563EB] tabular-nums">
                      {t('stage.learn')} · {currentModuleSummary.learnSubProgress.confirmedLessons}/
                      {currentModuleSummary.learnSubProgress.totalLessons} ·{' '}
                      {t(`stage.status.${currentModuleSummary.stages.learn.status}` as 'stage.status.completed')}
                    </p>
                    <h3 className="font-display text-2xl sm:text-[1.65rem] font-bold text-[#172033] leading-snug">
                      {currentLearnBite.title}
                    </h3>
                  </div>
                </div>

                {/* Compact Single-Line Arrow Stepper inside Learn */}
                {learnBites.length > 1 && (() => {
                  const activeBiteRecord =
                    biteCheckMap[buildLessonBiteKey(currentLesson.id, currentLearnBite.id)];
                  const isActiveBitePassed = activeBiteRecord?.status === 'passed';
                  const isActiveBiteSkipped = activeBiteRecord?.status === 'skipped';
                  return (
                    <div className="space-y-2 pb-3 border-b border-[#E5EAF2]">
                      <div
                        role="navigation"
                        aria-label={t('player.subPartsAria')}
                        className="flex items-center justify-between gap-2 sm:gap-3 rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] px-1.5 py-1.5"
                      >
                        <button
                          type="button"
                          onClick={() => selectLearnBite(safeLearnBiteIndex - 1)}
                          disabled={isFirstLearnBite}
                          aria-label={t('player.prevPart')}
                          className="inline-flex items-center justify-center w-11 h-11 sm:w-10 sm:h-10 rounded-lg bg-white border border-[#E5EAF2] text-[#172033] hover:text-[#2563EB] hover:border-[#2563EB]/40 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                        >
                          <ChevronLeft className="w-5 h-5" aria-hidden="true" />
                        </button>

                        <div className="flex items-center justify-center gap-2 min-w-0 px-1 text-center">
                          <span className="text-sm sm:text-base font-bold text-[#2563EB] tabular-nums shrink-0">
                            {safeLearnBiteIndex + 1}/{learnBites.length}
                          </span>
                          <span aria-hidden="true" className="text-[#CBD5E1] shrink-0">
                            ·
                          </span>
                          <span className="text-sm sm:text-base font-semibold text-[#172033] truncate">
                            {currentLearnBite.shortLabel}
                          </span>
                          {isActiveBitePassed && (
                            <CheckCircle2
                              className="w-4 h-4 text-[#15803D] shrink-0"
                              aria-label={t('quiz.passed')}
                            />
                          )}
                          {!isActiveBitePassed && isActiveBiteSkipped && (
                            <FastForward
                              className="w-3.5 h-3.5 text-[#92400E] shrink-0"
                              aria-label={isEnglish ? 'Skipped' : 'छोडिएको'}
                            />
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => selectLearnBite(safeLearnBiteIndex + 1)}
                          disabled={isLastLearnBite}
                          aria-label={t('player.nextPart')}
                          className="inline-flex items-center justify-center w-11 h-11 sm:w-10 sm:h-10 rounded-lg bg-white border border-[#E5EAF2] text-[#172033] hover:text-[#2563EB] hover:border-[#2563EB]/40 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                        >
                          <ChevronRight className="w-5 h-5" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="h-1 w-full rounded-full bg-[#E5EAF2] overflow-hidden">
                        <div
                          className="h-full bg-[#2563EB] transition-all duration-300"
                          style={{
                            width: `${Math.round(((safeLearnBiteIndex + 1) / learnBites.length) * 100)}%`,
                          }}
                        />
                      </div>
                    </div>
                  );
                })()}

                {/* Active Learn Sub-Bite Content OR Quick-Check Gate Window */}
                {biteMode === 'check' ? (
                  <LearnBiteQuickCheck
                    key={`check-${currentLesson.id}-${currentLearnBite.id}`}
                    biteTitle={currentLearnBite.title}
                    questions={currentBiteQuestions}
                    previousRecord={currentBiteCheckRecord}
                    nextLabel={
                      nextLearnBite
                        ? `अर्को भाग: ${nextLearnBite.shortLabel}`
                        : 'अर्को चरण: Watch (हेर्नुहोस्)'
                    }
                    onCompleteResult={handleBiteCheckResult}
                    onSkipAndProceed={handleSkipBiteCheck}
                    onBackToReading={() => setBiteMode('reading')}
                    onProceedNext={handleAdvanceAfterBite}
                    onSharePass={() =>
                      setActiveSharePayload(
                        buildQuizPassSharePayload({
                          levelId: level.id,
                          levelLabel: level.englishTitle.split('–')[0].trim(),
                          moduleIndex: currentLesson.moduleIndex,
                          moduleTitle: currentModule.title,
                          topicTitle: `${currentLesson.title} — ${currentLearnBite.title}`,
                          lessonId: currentLesson.id,
                          contextKind: 'quick_check',
                        })
                      )
                    }
                  />
                ) : (
                  <div
                    key={currentLearnBite.id}
                    className="learn-reader-scalable step-fade-in space-y-6"
                    style={{ '--reader-scale': fontScaleFactor } as React.CSSProperties}
                  >
                  {currentLearnBite.id === 'overview' && (
                    <>
                      <p className="text-sm sm:text-base text-[#172033] leading-relaxed">
                        {enriched ? enriched.introduction.nepaliText : level.detailedSummary}
                      </p>
                      {enriched && (
                        <div className="p-4 rounded-xl bg-[#EFF6FF] border border-[#2563EB]/30 space-y-2 text-xs sm:text-sm text-[#172033]">
                          <p className="font-semibold text-[#2563EB]">महत्व र व्यावहारिक सन्दर्भ:</p>
                          <p>{enriched.introduction.importance}</p>
                          <p className="italic text-[#172033]">&ldquo;{enriched.introduction.openingScenario}&rdquo;</p>
                        </div>
                      )}

                      <div className="pt-4 border-t border-[#E5EAF2] grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2.5">
                          <h4 className="font-display text-base font-semibold text-[#172033] flex items-center gap-2">
                            <ListChecks className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                            <span>सिकाइ उद्देश्य (Learning Objectives)</span>
                          </h4>
                          {enriched && enriched.objectives.length > 0 ? (
                            <ul className="space-y-1.5 text-sm text-[#172033]">
                              {enriched.objectives.map((obj) => (
                                <li key={obj} className="flex items-start gap-2">
                                  <span className="text-[#2563EB] font-bold" aria-hidden="true">
                                    ·
                                  </span>
                                  <span>{obj}</span>
                                </li>
                              ))}
                            </ul>
                          ) : currentModule.objectives && currentModule.objectives.length > 0 ? (
                            <ul className="space-y-1.5 text-sm text-[#172033]">
                              {currentModule.objectives.map((obj) => (
                                <li key={obj} className="flex items-start gap-2">
                                  <span className="text-[#2563EB] font-bold" aria-hidden="true">
                                    ·
                                  </span>
                                  <span>{obj}</span>
                                </li>
                              ))}
                            </ul>
                          ) : currentModule.topics && currentModule.topics.length > 0 ? (
                            <ul className="space-y-1.5 text-sm text-[#172033]">
                              {currentModule.topics.map((topic) => (
                                <li key={topic} className="flex items-start gap-2">
                                  <span className="text-[#2563EB] font-bold" aria-hidden="true">
                                    ·
                                  </span>
                                  <span
                                    className={topic === currentLesson.title ? 'text-[#172033] font-semibold' : ''}
                                  >
                                    {topic}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="text-sm text-[#172033] leading-relaxed">
                              {currentModule.detail}
                            </p>
                          )}
                        </div>

                        <div className="space-y-2.5">
                          <h4 className="font-display text-sm font-semibold text-[#172033]">
                            {enriched
                              ? 'व्यावहारिक सन्दर्भ (Real-World Context)'
                              : 'उदाहरण र सन्दर्भ (Examples)'}
                          </h4>
                          {enriched ? (
                            <div className="space-y-2 text-sm text-[#172033] leading-relaxed">
                              <p>{enriched.introduction.realWorldContext}</p>
                              {currentModule.examples && currentModule.examples.length > 0 && (
                                <ul className="space-y-1 pt-1 text-xs sm:text-sm text-[#64748B]">
                                  {currentModule.examples.map((ex) => (
                                    <li key={ex} className="flex items-start gap-2">
                                      <span className="text-[#2563EB] font-bold" aria-hidden="true">
                                        ·
                                      </span>
                                      <span>{ex}</span>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          ) : currentModule.examples && currentModule.examples.length > 0 ? (
                            <ul className="space-y-1.5 text-sm text-[#172033]">
                              {currentModule.examples.map((ex) => (
                                <li key={ex} className="flex items-start gap-2">
                                  <span className="text-[#2563EB] font-bold" aria-hidden="true">
                                    ·
                                  </span>
                                  <span>{ex}</span>
                                </li>
                              ))}
                            </ul>
                          ) : level.capstone ? (
                            <p className="text-sm text-[#172033] leading-relaxed">
                              <strong className="text-[#172033]">{level.capstone.exampleTitle}:</strong>{' '}
                              {level.capstone.description}
                            </p>
                          ) : (
                            <p className="text-sm text-[#64748B] leading-relaxed">
                              यस पाठका लागि छुट्टै उदाहरण सूची हाल संलग्न गरिएको छैन। माथिको मुख्य
                              व्याख्या र प्रत्यक्ष कार्यशालाबाट अभ्यास गर्नुहोस्।
                            </p>
                          )}
                        </div>
                      </div>
                    </>
                  )}

                  {enriched && currentLearnBite.id === 'notes' && (
                    <EnrichedDetailedNotesBlock enriched={enriched} />
                  )}

                  {enriched && currentLearnBite.id === 'examples' && (
                    <EnrichedExamplesAndStepsBlock enriched={enriched} />
                  )}

                  {enriched && currentLearnBite.id === 'demos' && (
                    <EnrichedDemosAndCasesBlock enriched={enriched} />
                  )}

                  {enriched && currentLearnBite.id === 'mistakes' && (
                    <EnrichedMistakesBlock enriched={enriched} />
                  )}
                </div>
                )}

                {/* Topic Quick-Check Gate Callout (3-5 questions per reading bite) */}
                {biteMode === 'reading' && currentBiteQuestions.length > 0 && (
                  <div className="p-4 rounded-xl bg-[#EFF6FF]/60 border border-[#2563EB]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-[#2563EB] flex items-center gap-1.5 tabular-nums">
                        {currentBiteCheckRecord?.status === 'passed' ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#15803D] shrink-0" aria-hidden="true" />
                        ) : currentBiteCheckRecord?.status === 'skipped' ? (
                          <FastForward className="w-3.5 h-3.5 text-[#D97706] shrink-0" aria-hidden="true" />
                        ) : (
                          <ClipboardCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        )}
                        <span>
                          विषय बुझाइ जाँच ({currentBiteQuestions.length} प्रश्न) ·{' '}
                          {currentBiteCheckRecord?.status === 'passed'
                            ? `उत्तीर्ण (${currentBiteCheckRecord.bestScorePercent}%)`
                            : currentBiteCheckRecord?.status === 'skipped'
                              ? 'पहिले छोडिएको'
                              : '७०%+ उत्तीर्ण · अनगिन्ती प्रयास वा Skip'}
                        </span>
                      </p>
                      <p className="text-xs text-[#64748B]">
                        यो भाग राम्ररी बुझियो कि बुझिएन भनी तुरुन्त जाँच्नुहोस् — अन्तिम प्रमाणपत्र परीक्षा र औपचारिक Test अलग छन्।
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={handleSkipBiteCheck}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[42px] text-xs font-medium text-[#64748B] hover:text-[#172033] bg-white hover:bg-[#F7F9FC] border border-[#E5EAF2] rounded-xl cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
                      >
                        <FastForward className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Skip</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleOpenBiteCheck}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
                      >
                        <ClipboardCheck className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {currentBiteCheckRecord?.status === 'passed'
                            ? 'फेरि अभ्यास गर्नुहोस्'
                            : 'बुझाइ जाँच सुरु गर्नुहोस्'}
                        </span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Explicit Learn Lesson Confirmation Bar (Shown on final bite) */}
                {isLastLearnBite ? (
                  <div className="pt-4 border-t border-[#E5EAF2] space-y-3">
                    <div className="p-4 rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <p className="text-xs sm:text-sm font-semibold text-[#172033]">
                          {isCurrentLessonConfirmed
                            ? 'यो पाठ तपाईँले बुझेको रूपमा स्थानीय IndexedDB मा पुष्टि भइसकेको छ।'
                            : currentModuleSummary.learnSubProgress.totalLessons > 1
                              ? `Learn चरण पूरा गर्न यस मोड्युलका सबै ${currentModuleSummary.learnSubProgress.totalLessons} पाठ पुष्टि गर्नुहोस् (हाल ${currentModuleSummary.learnSubProgress.confirmedLessons}/${currentModuleSummary.learnSubProgress.totalLessons} पाठ)।`
                              : 'पाठ पढी बुझेपछि तलको बटन थिची Learn चरण पुष्टि गर्नुहोस्।'}
                        </p>
                        <p className="text-xs text-[#64748B] flex items-center gap-1.5">
                          <Database className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                          <span>पाठ खोल्दैमा स्वतः पूरा हुँदैन — स्पष्ट पुष्टि स्थानीय IndexedDB मा सुरक्षित हुन्छ।</span>
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={isCurrentLessonConfirmed || busyStage === 'learn'}
                        onClick={() =>
                          void confirmLearnLesson(currentLesson.moduleIndex, currentLesson.id)
                        }
                        className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-xs sm:text-sm font-semibold rounded-xl transition-colors sm:whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] ${
                          isCurrentLessonConfirmed
                            ? 'bg-[#F0FDF4] text-[#15803D] border border-[#15803D]/30 cursor-default'
                            : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed'
                        }`}
                      >
                        <Check className="w-4 h-4" aria-hidden="true" />
                        <span>
                          {busyStage === 'learn'
                            ? 'सुरक्षित हुँदैछ...'
                            : isCurrentLessonConfirmed
                              ? 'यो पाठ बुझेको पुष्टि भयो'
                              : 'मैले यो पाठ बुझेँ (Confirm Lesson)'}
                        </span>
                      </button>
                    </div>

                    {stageNotice?.stageId === 'learn' && (
                      <p role="status" aria-live="polite" aria-atomic="true" className="text-xs font-medium text-[#15803D]">
                        {stageNotice.message}
                      </p>
                    )}
                    {stageError?.stageId === 'learn' && (
                      <p role="alert" aria-live="assertive" aria-atomic="true" className="text-xs font-medium text-[#DC2626]">
                        {stageError.message}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="pt-3 border-t border-[#E5EAF2] flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
                    <span className="tabular-nums">
                      अर्को भाग: <strong className="text-[#172033]">{nextLearnBite?.title}</strong>
                      {nextLearnBite ? ` — ${nextLearnBite.teaser}` : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => selectLearnBite(learnBites.length - 1)}
                      className="text-xs font-semibold text-[#2563EB] hover:text-[#172033] underline cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] rounded px-1"
                    >
                      पुष्टि भागमा जानुहोस्
                    </button>
                  </div>
                )}

                {/* Learn Window Stage / Bite Footer Controls */}
                <div className="pt-4 border-t border-[#E5EAF2] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={isFirstLearnBite}
                    onClick={() => selectLearnBite(safeLearnBiteIndex - 1)}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-xs sm:text-sm font-medium text-[#172033] bg-[#F7F9FC] hover:bg-[#F1F5FB] border border-[#E5EAF2] rounded-xl transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
                  >
                    <ArrowLeft className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                    <span>
                      {prevLearnBite
                        ? `${t('common.prev')}: ${prevLearnBite.shortLabel}`
                        : isEnglish
                          ? 'Start of Learn'
                          : 'Learn को सुरुवात'}
                    </span>
                  </button>

                  {nextLearnBite ? (
                    <button
                      type="button"
                      onClick={() => selectLearnBite(safeLearnBiteIndex + 1)}
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] text-xs sm:text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
                    >
                      <span>{t('player.nextPartWithLabel', { label: nextLearnBite.shortLabel })}</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleStageClick('watch')}
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] text-xs sm:text-sm font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-xl transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
                    >
                      <span>अर्को चरण: Watch (हेर्नुहोस्)</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* B. Watch Window */}
            {activeStage === 'watch' && (
              <div
                key="stage-watch"
                ref={watchSectionRef}
                className="step-fade-in rounded-2xl bg-white border border-[#E5EAF2] shadow-xs p-6 sm:p-8 space-y-6 scroll-mt-24"
              >
              <div className="space-y-1">
                <p className="text-xs font-semibold text-[#2563EB]">
                  भिडियो र दृश्य सामग्री (Watch) · स्थिति:{' '}
                  {STAGE_STATUS_LABELS[currentModuleSummary.stages.watch.status]}
                </p>
                <h3 className="font-display text-xl font-medium text-[#172033]">
                  पाठ भिडियो र सिकाइ चित्र
                </h3>
              </div>

              {/* Responsive Video Viewing Area */}
              {videoInfo.kind !== 'none' && !onlineState.isOnline ? (
                <div className="aspect-video w-full rounded-xl border border-[#D97706]/35 bg-[#FFFBEB] p-6 sm:p-8 flex flex-col items-center justify-center text-center space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-white border border-[#D97706]/35 flex items-center justify-center">
                    <Video className="w-6 h-6 text-[#D97706]" aria-hidden="true" />
                  </div>
                  <h4 className="font-display text-base font-semibold text-[#172033]">
                    Offline content unavailable – This lesson or feature needs an internet connection.
                  </h4>
                  <p className="text-xs sm:text-sm text-[#92400E] max-w-md leading-relaxed">
                    भिडियो स्ट्रिम अफलाइनमा डाउनलोड वा प्ले हुँदैन। तपाईँ अनलाइन भएपछि मात्र
                    भिडियो हेरी Watch चरण पुष्टि गर्न सक्नुहुन्छ।
                  </p>
                </div>
              ) : videoInfo.kind === 'iframe' ? (
                videoEmbedFailed ? (
                  <div
                    role="alert"
                    className="aspect-video w-full rounded-xl border border-[#D97706]/35 bg-[#FFFBEB] p-6 sm:p-8 flex flex-col items-center justify-center text-center space-y-3"
                  >
                    <div className="w-12 h-12 rounded-2xl bg-white border border-[#D97706]/35 flex items-center justify-center">
                      <AlertTriangle className="w-6 h-6 text-[#D97706]" aria-hidden="true" />
                    </div>
                    <h4 className="font-display text-base font-semibold text-[#172033]">
                      भिडियो एम्बेड प्लेयर लोड हुन सकेन
                    </h4>
                    <p className="text-xs sm:text-sm text-[#92400E] max-w-md leading-relaxed">
                      ब्राउजर प्रतिबन्ध, नेटवर्क अवरोध वा स्रोत नीतिले गर्दा पृष्ठभित्र भिडियो प्ले
                      हुन सकेन। तलको सुरक्षित मूल लिङ्कबाट भिडियो खोल्न सक्नुहुन्छ।
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                      <a
                        href={videoInfo.originalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl whitespace-nowrap"
                      >
                        <span>मूल भिडियो लिङ्क खोल्नुहोस्</span>
                        <ExternalLink className="w-4 h-4" aria-hidden="true" />
                      </a>
                      <button
                        type="button"
                        onClick={() => setVideoEmbedFailed(false)}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] text-xs sm:text-sm font-medium text-[#172033] bg-white hover:bg-[#F7F9FC] border border-[#E5EAF2] rounded-xl cursor-pointer"
                      >
                        <RefreshCw className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                        <span>फेरि प्रयास गर्नुहोस्</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="aspect-video w-full rounded-xl overflow-hidden border border-[#E5EAF2] bg-[#2563EB]">
                      <iframe
                        key={videoInfo.embedUrl}
                        src={videoInfo.embedUrl}
                        title={`${currentLesson.title} भिडियो पाठ`}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        onError={() => setVideoEmbedFailed(true)}
                        className="w-full h-full"
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[#64748B]">
                      <span>भिडियो एम्बेड नखुलेमा सुरक्षित बाह्य लिङ्क प्रयोग गर्नुहोस्:</span>
                      <a
                        href={videoInfo.originalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 font-semibold text-[#2563EB] hover:text-[#172033] underline"
                      >
                        <span>मूल भिडियो खोल्नुहोस्</span>
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                )
              ) : videoInfo.kind === 'video' ? (
                videoEmbedFailed ? (
                  <div
                    role="alert"
                    className="aspect-video w-full rounded-xl border border-[#D97706]/35 bg-[#FFFBEB] p-6 sm:p-8 flex flex-col items-center justify-center text-center space-y-3"
                  >
                    <div className="w-12 h-12 rounded-2xl bg-white border border-[#D97706]/35 flex items-center justify-center">
                      <AlertTriangle className="w-6 h-6 text-[#D97706]" aria-hidden="true" />
                    </div>
                    <h4 className="font-display text-base font-semibold text-[#172033]">
                      भिडियो फाइल प्ले गर्न सकिएन
                    </h4>
                    <p className="text-xs sm:text-sm text-[#92400E] max-w-md leading-relaxed">
                      मिडिया लोड गर्न समस्या आयो। मूल स्रोत लिङ्कबाट खोल्न वा पुनः प्रयास गर्न सक्नुहुन्छ।
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                      <a
                        href={videoInfo.originalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl whitespace-nowrap"
                      >
                        <span>मूल भिडियो लिङ्क खोल्नुहोस्</span>
                        <ExternalLink className="w-4 h-4" aria-hidden="true" />
                      </a>
                      <button
                        type="button"
                        onClick={() => setVideoEmbedFailed(false)}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] text-xs sm:text-sm font-medium text-[#172033] bg-white hover:bg-[#F7F9FC] border border-[#E5EAF2] rounded-xl cursor-pointer"
                      >
                        <RefreshCw className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                        <span>फेरि प्रयास गर्नुहोस्</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="aspect-video w-full rounded-xl overflow-hidden border border-[#E5EAF2] bg-[#2563EB]">
                      <video
                        key={videoInfo.srcUrl}
                        src={videoInfo.srcUrl}
                        controls
                        playsInline
                        preload="metadata"
                        onError={() => setVideoEmbedFailed(true)}
                        className="w-full h-full"
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[#64748B]">
                      <span>सिधा प्ले नभएको खण्डमा सुरक्षित लिङ्क खोल्नुहोस्:</span>
                      <a
                        href={videoInfo.originalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 font-semibold text-[#2563EB] hover:text-[#172033] underline"
                      >
                        <span>मूल भिडियो खोल्नुहोस्</span>
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                )
              ) : videoInfo.kind === 'external' ? (
                <div className="p-6 rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-[#172033]">
                      बाह्य भिडियो स्रोत उपलब्ध छ
                    </p>
                    <p className="text-xs text-[#64748B]">
                      सुरक्षित रूपमा नयाँ ट्याबमा भिडियो खोल्नुहोस् (लिङ्क खोल्दैमा स्वतः Watch पूरा हुँदैन)।
                    </p>
                  </div>
                  <a
                    href={videoInfo.hrefUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl whitespace-nowrap"
                  >
                    <span>भिडियो खोल्नुहोस्</span>
                    <ExternalLink className="w-4 h-4" aria-hidden="true" />
                  </a>
                </div>
              ) : effectiveVideoUrl ? (
                <div className="aspect-video w-full rounded-xl border border-[#D97706]/35 bg-[#FFFBEB] p-6 sm:p-8 flex flex-col items-center justify-center text-center space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-white border border-[#D97706]/35 flex items-center justify-center">
                    <AlertTriangle className="w-6 h-6 text-[#D97706]" aria-hidden="true" />
                  </div>
                  <h4 className="font-display text-base font-semibold text-[#172033]">
                    भिडियो स्रोत लिङ्क मान्य ढाँचामा छैन
                  </h4>
                  <p className="text-xs sm:text-sm text-[#92400E] max-w-lg leading-relaxed">
                    सुरक्षाका लागि असुरक्षित वा अमान्य भिडियो URL एम्बेड गरिएन। कृपया तलको सिकाइ चित्र र कार्यशाला डेमोबाट अध्ययन गर्नुहोस्।
                  </p>
                </div>
              ) : (
                <div className="aspect-video w-full rounded-xl border border-[#E5EAF2] bg-[#F7F9FC] p-6 sm:p-8 flex flex-col items-center justify-center text-center space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-[#EFF6FF] border border-[#2563EB]/25 flex items-center justify-center">
                    <Video className="w-6 h-6 text-[#2563EB]" aria-hidden="true" />
                  </div>
                  <h4 className="font-display text-base font-semibold text-[#172033]">
                    प्रत्यक्ष डेमो र Offline कार्यशाला अवलोकन गतिविधि
                  </h4>
                  <p className="text-xs sm:text-sm text-[#64748B] max-w-lg leading-relaxed">
                    यस मोड्युलमा छुट्टै रिमोट भिडियो URL संलग्न गरिएको छैन। तलको तहगत सिकाइ चित्र
                    र कार्यशाला डेमो अवलोकन गरी अवधारणा कसरी व्यवहारमा प्रयोग हुन्छ भन्ने जाँच
                    गर्नुहोस्, त्यसपछि तलको बटनबाट Watch पुष्टि गर्नुहोस्।
                  </p>
                </div>
              )}

              {/* Lesson / Course Visual & Resources */}
              {(() => {
                const visualSrc = enriched?.illustrationUrl || level.imagePath;
                const visualAlt = enriched?.illustrationCaption || level.imageAlt;
                const isSvgVisual = visualSrc.toLowerCase().endsWith('.svg');

                return (
                  <div className="pt-4 border-t border-[#E5EAF2] grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                    <div
                      className={
                        isSvgVisual
                          ? 'md:col-span-7 w-full rounded-xl overflow-hidden border border-[#E5EAF2] bg-white p-2 sm:p-3'
                          : 'md:col-span-5 aspect-[4/3] rounded-xl overflow-hidden border border-[#E5EAF2] bg-[#F7F9FC]'
                      }
                    >
                      <ResilientImage
                        key={visualSrc}
                        src={visualSrc}
                        alt={visualAlt}
                        fallbackTitle={enriched ? enriched.title : level.englishTitle}
                        className={
                          isSvgVisual
                            ? 'w-full h-auto max-h-[380px] object-contain mx-auto'
                            : 'w-full h-full object-cover'
                        }
                      />
                    </div>
                    <div className={`${isSvgVisual ? 'md:col-span-5' : 'md:col-span-7'} space-y-3`}>
                      <h4 className="font-display text-sm font-semibold text-[#172033] flex items-center gap-2">
                        <ImageIcon className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                        <span>सहायक स्रोत तथा दृश्य अध्ययन</span>
                      </h4>
                      {enriched ? (
                        <div className="space-y-2.5 text-xs sm:text-sm text-[#172033] leading-relaxed">
                          <p className="text-[#172033] font-medium">
                            {enriched.illustrationCaption}
                          </p>
                          {enriched.furtherLearning.resources.length > 0 && (
                            <ul className="space-y-1.5 text-xs sm:text-sm text-[#172033]">
                              {enriched.furtherLearning.resources.map((resTitle) => (
                                <li key={resTitle} className="flex items-start gap-2">
                                  <span className="text-[#2563EB] font-bold" aria-hidden="true">
                                    ·
                                  </span>
                                  <span>{resTitle}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                          <p className="text-xs text-[#2563EB] bg-[#EFF6FF] border border-[#2563EB]/25 rounded-lg p-2.5">
                            <strong>अर्को चरण:</strong> {enriched.furtherLearning.nextActivity}
                          </p>
                        </div>
                      ) : externalResources.length > 0 && !onlineState.isOnline ? (
                        <p className="text-xs sm:text-sm font-medium text-[#92400E] leading-relaxed">
                          Offline content unavailable – This lesson or feature needs an internet connection. बाह्य PDF र सन्दर्भ लिङ्कहरू अनलाइन हुँदा मात्र खुल्छन्।
                        </p>
                      ) : externalResources.length > 0 ? (
                        <ul className="space-y-2">
                          {externalResources.map((res) => (
                            <li key={res.url}>
                              <a
                                href={res.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-2 text-sm font-medium text-[#2563EB] hover:text-[#172033] underline"
                              >
                                <span>{res.title}</span>
                                <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              </a>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-sm text-[#64748B] leading-relaxed">
                          बायाँतर्फको दृश्य चित्र र &ldquo;{currentModule.title}&rdquo; को कार्यशाला
                          नमुना अध्ययन गर्नुहोस्। यस मोड्युलका लागि अतिरिक्त डाउनलोड PDF हाल राखिएको
                          छैन।
                        </p>
                      )}
                      {enriched && externalResources.length > 0 && onlineState.isOnline && (
                        <ul className="space-y-1.5 pt-2 border-t border-[#E5EAF2]">
                          {externalResources.map((res) => (
                            <li key={res.url}>
                              <a
                                href={res.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-[#2563EB] hover:text-[#172033] underline"
                              >
                                <span>{res.title}</span>
                                <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              </a>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* Explicit Watch Stage Confirmation */}
              <div className="pt-4 border-t border-[#E5EAF2] space-y-3">
                <div className="p-4 rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <p className="text-xs sm:text-sm font-semibold text-[#172033]">
                      {currentModuleSummary.stages.watch.status === 'completed'
                        ? 'Watch चरणको दृश्य/डेमो अध्ययन स्थानीय IndexedDB मा पुष्टि भइसकेको छ।'
                        : watchAvailability.watchOfflineVideoBlocked
                          ? 'अफलाइन अवस्थामा रिमोट भिडियो सामग्री उपलब्ध नभएकोले Watch पुष्टि रोकिएको छ।'
                          : watchAvailability.hasMedia
                            ? 'भिडियो वा दृश्य सामग्री पूरा हेरी बुझेपछि मात्र पुष्टि बटन थिच्नुहोस्।'
                            : 'तहगत सिकाइ चित्र र Offline कार्यशाला डेमो अवलोकन पूरा गरेपछि पुष्टि गर्नुहोस्।'}
                    </p>
                    <p className="text-xs text-[#64748B]">
                      लिङ्क क्लिक गर्दा वा पृष्ठ स्क्रोल गर्दा Watch चरण स्वतः पूरा मानिँदैन।
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={
                      currentModuleSummary.stages.watch.status === 'completed' ||
                      watchAvailability.watchOfflineVideoBlocked ||
                      busyStage === 'watch'
                    }
                    onClick={() => void confirmWatchStage(currentLesson.moduleIndex)}
                    className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-xs sm:text-sm font-semibold rounded-xl transition-colors sm:whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] ${
                      currentModuleSummary.stages.watch.status === 'completed'
                        ? 'bg-[#F0FDF4] text-[#15803D] border border-[#15803D]/30 cursor-default'
                        : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed'
                    }`}
                  >
                    <Check className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {busyStage === 'watch'
                        ? 'सुरक्षित हुँदैछ...'
                        : currentModuleSummary.stages.watch.status === 'completed'
                          ? 'Watch चरण पुष्टि भयो'
                          : watchAvailability.watchOfflineVideoBlocked
                            ? 'अफलाइनमा भिडियो उपलब्ध छैन'
                            : watchAvailability.hasMedia
                              ? 'मैले भिडियो/दृश्य सामग्री हेरेँ (Confirm Watch)'
                              : 'मैले डेमो र दृश्य अध्ययन पूरा गरेँ (Confirm Watch)'}
                    </span>
                  </button>
                </div>

                {stageNotice?.stageId === 'watch' && (
                  <p role="status" aria-live="polite" aria-atomic="true" className="text-xs font-medium text-[#15803D]">
                    {stageNotice.message}
                  </p>
                )}
                {stageError?.stageId === 'watch' && (
                  <p role="alert" aria-live="assertive" aria-atomic="true" className="text-xs font-medium text-[#DC2626]">
                    {stageError.message}
                  </p>
                )}
              </div>

              {/* Watch Window Stage Navigation Footer */}
              <div className="pt-4 border-t border-[#E5EAF2] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => handleStageClick('learn')}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-xs sm:text-sm font-medium text-[#172033] bg-[#F7F9FC] hover:bg-[#F1F5FB] border border-[#E5EAF2] rounded-xl transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
                >
                  <ArrowLeft className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                  <span>अघिल्लो चरण: Learn (सिक्नुहोस्)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleStageClick('practice')}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] text-xs sm:text-sm font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-xl transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
                >
                  <span>अर्को चरण: Practice (अभ्यास गर्नुहोस्)</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
            )}

            {/* C. Practical Activity & Capstone Window (Practice) */}
            {activeStage === 'practice' && (
              <div
                key="stage-practice"
                ref={practiceSectionRef}
                className="step-fade-in rounded-2xl bg-white border border-[#E5EAF2] shadow-xs p-6 sm:p-8 space-y-6 scroll-mt-24"
              >
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#E5EAF2]">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-[#2563EB] tabular-nums">
                    व्यावहारिक अभ्यास (Practice) ·{' '}
                    {currentModuleSummary.practiceSubProgress.completedActivities}/
                    {currentModuleSummary.practiceSubProgress.totalActivities} गतिविधि पूरा · स्थिति:{' '}
                    {STAGE_STATUS_LABELS[currentModuleSummary.stages.practice.status]}
                  </p>
                  <h3 className="font-display text-xl font-medium text-[#172033]">
                    अन्तर्क्रियात्मक अभ्यास र गतिविधि
                  </h3>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                    <NetworkStatusBadge onlineState={onlineState} />
                    <SyncStatusIndicator snapshot={syncSnapshot} isSignedIn={isVerifiedSignedIn} />
                  </div>
                </div>

                {onOpenPractice && (
                  <button
                    type="button"
                    onClick={() => onOpenPractice(level.id, currentLesson.id)}
                    className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] text-xs sm:text-sm font-semibold text-[#172033] bg-[#F7F9FC] hover:bg-[#F1F5FB] border border-[#E5EAF2] rounded-xl transition-colors sm:whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>पूर्ण अभ्यास प्रयोगशाला (Practice Lab)</span>
                    <ArrowRight className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                  </button>
                )}
              </div>

              {/* Multi-activity switcher for Advanced modules (5 activities per module) */}
              {currentModuleMap && currentModuleMap.practiceActivityIds.length > 1 && (
                <div className="p-4 rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] space-y-2.5">
                  <p className="text-xs font-semibold text-[#172033] tabular-nums">
                    मोड्युल ०{currentLesson.moduleIndex + 1} का सबै{' '}
                    {currentModuleMap.practiceActivityIds.length} अभ्यास गतिविधि (सबै पूरा भएपछि मात्र Practice पूरा हुन्छ):
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {moduleLessonsList.map((modLesson) => {
                      const actDone = Boolean(practiceMap[modLesson.id]?.completed);
                      const isCurrent = modLesson.id === currentLesson.id;
                      return (
                        <button
                          key={modLesson.id}
                          type="button"
                          onClick={() => selectLesson(modLesson.globalIndex, 'practice')}
                          className={`px-3 py-2.5 min-h-[42px] rounded-lg border text-left flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
                            isCurrent
                              ? 'bg-[#2563EB] text-white border-[#2563EB] font-semibold'
                              : actDone
                                ? 'bg-[#F0FDF4] text-[#172033] border-[#15803D]/30'
                                : 'bg-white text-[#172033] border-[#E5EAF2] hover:border-[#2563EB]/45'
                          }`}
                        >
                          <span className="truncate">
                            {modLesson.lessonIndexInModule + 1}. {modLesson.title}
                          </span>
                          <span
                            className={`shrink-0 font-semibold ${
                              actDone
                                ? isCurrent
                                  ? 'text-[#F4A62A]'
                                  : 'text-[#15803D]'
                                : isCurrent
                                  ? 'text-slate-300'
                                  : 'text-[#64748B]'
                            }`}
                          >
                            {actDone ? 'पूरा' : 'बाँकी'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {(() => {
                const lessonActivity = getPracticeActivityById(currentLesson.id);
                if (!lessonActivity) {
                  return (
                    <div className="p-4 rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] space-y-1.5">
                      <p className="text-sm font-semibold text-[#172033]">
                        अभ्यास कार्यपत्र उपलब्ध छैन
                      </p>
                      <p className="text-sm text-[#64748B] leading-relaxed">
                        यस पाठका लागि अभ्यास गतिविधि फेला परेन।
                      </p>
                    </div>
                  );
                }

                const completedActs = currentModuleSummary.practiceSubProgress.completedActivities;
                const totalActs = currentModuleSummary.practiceSubProgress.totalActivities;
                const allModuleActsCompleted = totalActs > 0 && completedActs === totalActs;
                const practiceStageDone = currentModuleSummary.stages.practice.status === 'completed';

                return (
                  <div className="space-y-5">
                    <ActivityRunner
                      activity={lessonActivity}
                      submission={practiceMap[lessonActivity.id]}
                      onUpdateSubmission={updateSubmission}
                      compact
                    />

                    <div className="p-4 rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <span className="text-xs sm:text-sm text-[#172033] font-medium block tabular-nums">
                          {practiceStageDone
                            ? `यो मोड्युलको Practice चरण (${completedActs}/${totalActs} गतिविधि) स्थानीय IndexedDB मा पूरा पुष्टि भइसकेको छ।`
                            : allModuleActsCompleted
                              ? `मोड्युलका सबै ${totalActs}/${totalActs} अभ्यास गतिविधि पूरा भएका छन्। अब Practice चरण पुष्टि गर्नुहोस्।`
                              : `Practice चरण पूरा पुष्टि गर्न यस मोड्युलका सबै ${totalActs} गतिविधि पूरा गर्नुहोस् (हाल ${completedActs}/${totalActs} पूरा)।`}
                        </span>
                        <span className="text-xs text-[#64748B] block">
                          अतिथि (Guest) र लगइन दुवै प्रयोगकर्ताका लागि स्थानीय IndexedDB मा सुरक्षित हुन्छ।
                        </span>
                      </div>

                      <button
                        type="button"
                        disabled={!allModuleActsCompleted || practiceStageDone || busyStage === 'practice'}
                        onClick={() => void confirmPracticeStage(currentLesson.moduleIndex)}
                        className={`inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] text-xs font-semibold rounded-xl sm:whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] ${
                          practiceStageDone
                            ? 'bg-[#F0FDF4] text-[#15803D] border border-[#15803D]/30 cursor-default'
                            : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {busyStage === 'practice'
                            ? 'सुरक्षित हुँदैछ...'
                            : practiceStageDone
                              ? 'Practice चरण पुष्टि भयो'
                              : 'Practice चरण पूरा पुष्टि गर्नुहोस्'}
                        </span>
                      </button>
                    </div>

                    {stageNotice?.stageId === 'practice' && (
                      <p role="status" aria-live="polite" aria-atomic="true" className="text-xs font-medium text-[#15803D]">
                        {stageNotice.message}
                      </p>
                    )}
                    {stageError?.stageId === 'practice' && (
                      <p role="alert" aria-live="assertive" aria-atomic="true" className="text-xs font-medium text-[#DC2626]">
                        {stageError.message}
                      </p>
                    )}
                  </div>
                );
              })()}

              {level.capstone && (
                <div className="pt-5 border-t border-[#E5EAF2] space-y-4">
                  <p className="text-sm text-[#172033] leading-relaxed">
                    <strong className="text-[#172033]">
                      {level.capstone.title} — {level.capstone.exampleTitle}:
                    </strong>{' '}
                    {level.capstone.description}
                  </p>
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
                  <div className="pt-3 border-t border-[#E5EAF2] flex items-start gap-2.5 text-xs sm:text-sm text-[#172033] leading-relaxed">
                    <ShieldCheck
                      className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>{level.capstone.reviewNote}</span>
                  </div>
                </div>
              )}

              {/* Practice Window Stage Navigation Footer */}
              <div className="pt-4 border-t border-[#E5EAF2] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => handleStageClick('watch')}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-xs sm:text-sm font-medium text-[#172033] bg-[#F7F9FC] hover:bg-[#F1F5FB] border border-[#E5EAF2] rounded-xl transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
                >
                  <ArrowLeft className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                  <span>अघिल्लो चरण: Watch (हेर्नुहोस्)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleStageClick('test')}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] text-xs sm:text-sm font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-xl transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
                >
                  <span>अर्को चरण: Test (परीक्षण गर्नुहोस्)</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
            )}

            {/* D. Summary & Test Assessment Window (Test) */}
            {activeStage === 'test' && (
              <div
                key="stage-test"
                ref={summarySectionRef}
                className="step-fade-in rounded-2xl bg-white border border-[#E5EAF2] shadow-xs p-6 sm:p-8 space-y-4 scroll-mt-24"
              >
              <div className="space-y-1">
                <p className="text-xs font-semibold text-[#2563EB] tabular-nums">
                  सारांश र मूल्याङ्कन (Test) · स्थिति:{' '}
                  {STAGE_STATUS_LABELS[currentModuleSummary.stages.test.status]}
                </p>
                <h3 className="font-display text-xl font-medium text-[#172033]">
                  पाठ सारांश र मोड्युल मूल्याङ्कन (Test)
                </h3>
              </div>

              <p className="text-sm sm:text-base text-[#172033] leading-relaxed">
                {currentModule.summary || currentModule.detail}
              </p>

              <div className="pt-3 border-t border-[#E5EAF2] space-y-1.5">
                <p className="text-xs font-semibold text-[#2563EB]">यस तहको अपेक्षित नतिजा</p>
                <p className="text-sm text-[#172033] leading-relaxed">{level.practicalOutcome}</p>
              </div>

              {enriched && <EnrichedTestSupplement enriched={enriched} />}

              {/* Test Stage Assessment Launch OR Honest Blocked Notice */}
              {!currentModuleSummary.testSubProgress.hasDedicatedQuizQuestions ? (
                <div
                  role="status"
                  className="mt-4 p-5 rounded-xl bg-[#FFFBEB] border border-[#D97706]/35 space-y-3"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="w-5 h-5 text-[#D97706] shrink-0 mt-0.5" aria-hidden="true" />
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-[#92400E]">
                        यस मोड्युलको Test चरण हाल रोकिएको छ (Missing Module Questions)
                      </p>
                      <p className="text-xs sm:text-sm text-[#172033] leading-relaxed">
                        &ldquo;{currentModule.title}&rdquo; का लागि मानवीय समीक्षाबाट स्वीकृत
                        छुट्टै प्रश्न नमुना हाल उपलब्ध नभएकोले Test चरण पूरा गर्न मिल्दैन। अन्य
                        मोड्युलको समग्र प्रश्न सेटलाई यसको सट्टा प्रयोग गरिएको छैन।
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled
                      className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs sm:text-sm font-semibold text-[#64748B] bg-white border border-[#E5EAF2] rounded-xl cursor-not-allowed opacity-70"
                    >
                      <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
                      <span>मोड्युल Test उपलब्ध छैन (Blocked)</span>
                    </button>
                    {onOpenReviewerPreview && (
                      <button
                        type="button"
                        onClick={onOpenReviewerPreview}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[44px] text-xs font-semibold text-[#92400E] bg-white hover:bg-[#FEF3C7] border border-[#D97706]/35 rounded-xl transition-colors sm:whitespace-nowrap cursor-pointer leading-snug"
                      >
                        <Eye className="w-3.5 h-3.5 text-[#D97706]" aria-hidden="true" />
                        <span>Reviewer Preview</span>
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                onOpenQuiz && (
                  <div className="pt-4 border-t border-[#E5EAF2] space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-[#2563EB] tabular-nums">
                          Test चरण मूल्याङ्कन (७०% उत्तीर्ण · प्रयास{' '}
                          {currentModuleSummary.testSubProgress.attemptsUsed}/
                          {currentModuleSummary.testSubProgress.maxAttempts})
                        </p>
                        <p className="text-xs sm:text-sm text-[#172033] leading-relaxed">
                          {currentModuleSummary.testSubProgress.hasPassedAndConfirmed
                            ? `तपाईँले उत्कृष्ट ${currentModuleSummary.testSubProgress.bestScorePercent ?? 0}% अङ्कसहित यो मोड्युलको Test चरण पूरा पुष्टि गरिसक्नुभएको छ।`
                            : currentModuleSummary.testSubProgress.hasPassedAttempt
                              ? `तपाईँले ${currentModuleSummary.testSubProgress.bestScorePercent ?? 0}% अङ्क प्राप्त गरिसक्नुभएको छ; अब क्विज नतिजा स्क्रिनमा "Confirm Test Completion" पुष्टि गर्न बाँकी छ।`
                              : level.id === 'advanced'
                                ? isEnglish
                                  ? 'Answer 15 mixed questions (MCQ, True/False, multi-select, and scenario) and score at least 70% to confirm completion (max 3 attempts).'
                                  : '15 मिश्रित प्रश्न (MCQ, True/False, बहु-उत्तर र Scenario) मा उत्तर दिई कम्तीमा 70% ल्याएर स्पष्ट पुष्टि गर्नुहोस् (अधिकतम 3 प्रयास)।'
                                : isEnglish
                                  ? 'Answer MCQ and True/False questions and score at least 70% to confirm completion (max 3 attempts).'
                                  : 'MCQ र True/False प्रश्नमा उत्तर दिई कम्तीमा 70% ल्याएर स्पष्ट पुष्टि गर्नुहोस् (अधिकतम 3 प्रयास)।'}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onOpenQuiz(level.id, currentLesson.moduleIndex, currentLesson.id)}
                          className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs sm:text-sm font-semibold text-[#172033] bg-[#F4A62A] hover:bg-[#E5981D] rounded-xl transition-colors sm:whitespace-nowrap cursor-pointer leading-snug focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#142B4A]"
                        >
                          <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
                          <span>
                            {currentModuleSummary.testSubProgress.hasPassedAndConfirmed
                              ? t('player.viewQuizHistory')
                              : currentModuleSummary.testSubProgress.hasPassedAttempt
                                ? t('player.openQuizBtn')
                                : t('player.openQuizBtn')}
                          </span>
                        </button>
                        {currentModuleSummary.testSubProgress.hasPassedAttempt && (
                          <button
                            type="button"
                            onClick={() =>
                              setActiveSharePayload(
                                buildQuizPassSharePayload({
                                  levelId: level.id,
                                  levelLabel: level.englishTitle.split('–')[0].trim(),
                                  moduleIndex: currentLesson.moduleIndex,
                                  moduleTitle: currentModule.title,
                                  topicTitle: currentLesson.title,
                                  lessonId: currentLesson.id,
                                  contextKind: 'module_quiz',
                                })
                              )
                            }
                            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs sm:text-sm font-semibold text-[#15803D] bg-[#F0FDF4] hover:bg-[#DCFCE7] border border-[#15803D]/30 rounded-xl transition-colors sm:whitespace-nowrap cursor-pointer leading-snug focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803D]"
                          >
                            <Share2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>{t('player.shareQuizSuccess')}</span>
                          </button>
                        )}
                        {onOpenReviewerPreview && (
                          <button
                            type="button"
                            onClick={onOpenReviewerPreview}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[44px] text-xs font-semibold text-[#92400E] bg-[#FFFBEB] hover:bg-[#FEF3C7] border border-[#D97706]/35 rounded-xl transition-colors sm:whitespace-nowrap cursor-pointer leading-snug focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D97706]"
                          >
                            <Eye className="w-3.5 h-3.5 text-[#D97706]" aria-hidden="true" />
                            <span>Reviewer Preview</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )
              )}
              {/* Test Window Stage Navigation Footer */}
              <div className="pt-4 border-t border-[#E5EAF2] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => handleStageClick('practice')}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-xs sm:text-sm font-medium text-[#172033] bg-[#F7F9FC] hover:bg-[#F1F5FB] border border-[#E5EAF2] rounded-xl transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
                >
                  <ArrowLeft className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                  <span>अघिल्लो चरण: Practice (अभ्यास गर्नुहोस्)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleStageClick('apply')}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] text-xs sm:text-sm font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-xl transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
                >
                  <span>अर्को चरण: Apply (प्रयोग गर्नुहोस्)</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
            )}

            {/* E. Module-Specific Apply Reflection & Verification Window */}
            {activeStage === 'apply' && (
              <div
                key="stage-apply"
                ref={notesSectionRef}
                className="step-fade-in rounded-2xl bg-white border border-[#E5EAF2] shadow-xs p-6 sm:p-8 space-y-6 scroll-mt-24"
              >
              {enriched && <EnrichedApplyTaskGuide applyTask={enriched.applyTask} />}

              <ModuleApplyPanel
                level={level}
                moduleIndex={currentLesson.moduleIndex}
                module={currentModule}
                moduleSummary={currentModuleSummary}
                persistedRecord={currentModuleRecord}
                isOnline={onlineState.isOnline}
                busy={busyStage === 'apply'}
                noticeMessage={stageNotice?.stageId === 'apply' ? stageNotice.message : null}
                errorMessage={stageError?.stageId === 'apply' ? stageError.message : null}
                onSaveApply={(input) => saveApplyStage(currentLesson.moduleIndex, input)}
                onClearMessages={clearStageMessages}
              />

              {/* Secondary Legacy Level-Wide Cloud Notes (Preserved separately; NEVER counts as Module Apply) */}
              <details className="pt-5 border-t border-[#E5EAF2] group">
                <summary className="cursor-pointer list-none flex items-center justify-between gap-2 text-xs sm:text-sm font-semibold text-[#172033] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] rounded-md px-1 py-0.5">
                  <span className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                    <span>
                      तहगत अतिरिक्त क्लाउड नोट्स (Legacy Level Notes — मोड्युल Apply को सट्टा होइन)
                    </span>
                  </span>
                  <ChevronDown className="w-4 h-4 text-[#64748B] group-open:rotate-180 transition-transform" aria-hidden="true" />
                </summary>

                <div className="pt-4 space-y-3">
                  {!isVerifiedSignedIn ? (
                    <div className="p-4 rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <p className="text-xs sm:text-sm text-[#172033]">
                        ऐच्छिक तहगत क्लाउड नोट सुरक्षित गर्न प्रमाणित Google खाताबाट लगइन गर्नुहोस्।
                      </p>
                      <button
                        type="button"
                        onClick={() => void signInWithGoogle()}
                        disabled={authBusy}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2 min-h-[40px] text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
                      >
                        <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>लगइन गर्नुहोस्</span>
                      </button>
                    </div>
                  ) : (
                    <>
                      <label
                        htmlFor="legacy-study-notes-textarea"
                        className="flex items-center justify-between text-xs text-[#64748B] tabular-nums"
                      >
                        <span className="font-medium text-[#172033]">{level.englishTitle.split('–')[0].trim()} — तहगत नोट्स</span>
                        <span>
                          {draftNotes.length}/{BLUEPRINT_LIMITS.SAVED_NOTES_MAX} अक्षर
                        </span>
                      </label>
                      <textarea
                        id="legacy-study-notes-textarea"
                        rows={3}
                        maxLength={BLUEPRINT_LIMITS.SAVED_NOTES_MAX}
                        value={draftNotes}
                        onChange={(e) => {
                          const nextValue = e.target.value;
                          draftNotesRef.current = nextValue;
                          setDraftNotes(nextValue);
                          setNotesSavedMsg(null);
                          setNotesErrorMsg(null);
                        }}
                        placeholder="तहगत व्यक्तिगत नोट लेख्नुहोस्..."
                        className="w-full px-4 py-3 text-base sm:text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] text-[#172033] placeholder:text-[#64748B]/70 focus:outline-none focus:border-[#2563EB] focus:bg-white focus-visible:ring-2 focus-visible:ring-[#2563EB] leading-relaxed"
                      />

                      {profileLoading && (
                        <p role="status" aria-live="polite" aria-atomic="true" className="text-xs font-medium text-[#2563EB]">
                          तपाईँको क्लाउड प्रोफाइल विवरण लोड हुँदैछ। कृपया केही क्षण प्रतीक्षा गर्नुहोस्।
                        </p>
                      )}

                      {(profileError || (!profileLoading && !profile)) && (
                        <div
                          role="alert"
                          aria-live="assertive"
                          aria-atomic="true"
                          className="p-3 rounded-xl bg-[#FEF2F2] border border-[#DC2626]/30 flex flex-wrap items-center justify-between gap-2 text-xs text-[#DC2626]"
                        >
                          <span>
                            {profileError ||
                              'प्रोफाइल विवरण उपलब्ध नभएकाले क्लाउड नोट सुरक्षित गर्न सकिँदैन।'}
                          </span>
                          <button
                            type="button"
                            onClick={() => void retryLoadUserData()}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#DC2626]/35 font-semibold text-[#172033] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626]"
                          >
                            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>पुनः लोड</span>
                          </button>
                        </div>
                      )}

                      {notesSavedMsg && (
                        <p role="status" aria-live="polite" aria-atomic="true" className="text-xs font-medium text-[#15803D] flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>{notesSavedMsg}</span>
                        </p>
                      )}
                      {notesErrorMsg && (
                        <p role="alert" aria-live="assertive" aria-atomic="true" className="text-xs font-medium text-[#DC2626]">
                          {notesErrorMsg}
                        </p>
                      )}

                      {!onlineState.isOnline && (
                        <p role="status" aria-live="polite" aria-atomic="true" className="text-xs font-medium text-[#92400E]">
                          Offline content unavailable – तहगत क्लाउड नोट सुरक्षित गर्न इन्टरनेट आवश्यक पर्छ (तपाईँको लेखिएको मस्यौदा सुरक्षित राखिएको छ र Apply जस्ता स्थानीय प्रगति अफलाइनमै चल्छन्)।
                        </p>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <span className="text-xs text-[#64748B]">
                          {hasUnsavedNotes
                            ? onlineState.isOnline
                              ? 'परिवर्तन सुरक्षित गर्न बाँकी छ।'
                              : 'परिवर्तन सुरक्षित गर्न बाँकी छ (अनलाइन भएपछि सुरक्षित गर्नुहोस्)।'
                            : 'तहगत नोट हालको अवस्थासँग मिल्दो छ।'}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleSaveNotes()}
                          disabled={notesSaving || !hasUnsavedNotes || !cloudActionStatus.ok}
                          className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                        >
                          <Save className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{notesSaving ? 'सुरक्षित हुँदैछ...' : 'तहगत नोट सुरक्षित गर्नुहोस्'}</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </details>

              {/* Apply Window Stage Navigation Footer */}
              <div className="pt-4 border-t border-[#E5EAF2] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => handleStageClick('test')}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-xs sm:text-sm font-medium text-[#172033] bg-[#F7F9FC] hover:bg-[#F1F5FB] border border-[#E5EAF2] rounded-xl transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
                >
                  <ArrowLeft className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                  <span>अघिल्लो चरण: Test (परीक्षण गर्नुहोस्)</span>
                </button>
                <div className="flex flex-wrap items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setActiveSharePayload(lessonSharePayload)}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-xs sm:text-sm font-semibold text-[#172033] bg-[#F7F9FC] hover:bg-[#EFF6FF] border border-[#E5EAF2] rounded-xl transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                  >
                    <Share2 className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                    <span>पाठ सेयर गर्नुहोस्</span>
                  </button>
                  {hasNext ? (
                    <button
                      type="button"
                      onClick={() => selectLesson(selectedLessonIndex + 1, 'learn')}
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] text-xs sm:text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
                    >
                      <span>अर्को पाठ सुरु गर्नुहोस्</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  ) : (
                    <span className="text-xs font-semibold text-[#15803D] text-center sm:text-right px-1">
                      यो तहको अन्तिम पाठको Apply चरण
                    </span>
                  )}
                </div>
              </div>
            </div>
            )}
          </div>

          {/* 4. Previous / Next Lesson Navigation Bar (Cleanly below active stage window) */}
          <div className="rounded-2xl bg-white border border-[#E5EAF2] shadow-xs p-5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <button
              type="button"
              disabled={!hasPrevious}
              onClick={() => selectLesson(selectedLessonIndex - 1)}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] text-sm font-medium text-[#172033] bg-[#F7F9FC] hover:bg-[#F1F5FB] border border-[#E5EAF2] rounded-xl transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
            >
              <ArrowLeft className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
              <span>अघिल्लो पाठ (Previous)</span>
            </button>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <span className="text-xs font-medium text-[#64748B] text-center tabular-nums">
                पाठ {selectedLessonIndex + 1} / {lessons.length}
              </span>
              <button
                type="button"
                onClick={() => setActiveSharePayload(lessonSharePayload)}
                aria-label="यो पाठ सोसल मिडियामा सेयर गर्नुहोस्"
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold text-[#2563EB] bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#BFDBFE] rounded-xl transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
              >
                <Share2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Share Lesson</span>
              </button>
            </div>

            <button
              type="button"
              disabled={!hasNext}
              onClick={() => selectLesson(selectedLessonIndex + 1)}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
            >
              <span>
                {hasNext ? 'अर्को पाठ (Next Lesson)' : 'तहको अन्तिम पाठ'}
              </span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      <LessonShareModal
        isOpen={activeSharePayload !== null}
        payload={activeSharePayload ?? lessonSharePayload}
        onClose={() => setActiveSharePayload(null)}
      />
    </section>
  );
}
