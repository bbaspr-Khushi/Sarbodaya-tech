import { useCallback, useEffect, useRef, useState } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { CmsContentProvider, useCmsContent } from './contexts/CmsContentContext';
import { useLanguage } from './contexts/LanguageContext';
import type { TranslationKey } from './i18n/translations';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomeSectionTarget, Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { AboutSection } from './components/AboutSection';
import { LearningLevelsSection } from './components/LearningLevelsSection';
import { AudienceSection } from './components/AudienceSection';
import { LearningMethodSection } from './components/LearningMethodSection';
import { WhyAiSikauSection } from './components/WhyAiSikauSection';
import { CtaAndContactSection } from './components/CtaAndContactSection';
import { Footer } from './components/Footer';
import { ScrollProgressBar } from './components/motion/ScrollAtmosphere';
import { LevelModal } from './components/LevelModal';
import { LegalModal } from './components/LegalModal';
import { DashboardTab, LearnerDashboard } from './components/LearnerDashboard';
import { CoursePlayer } from './components/CoursePlayer';
import { PracticeWorkspace } from './components/PracticeWorkspace';
import { LevelId, MethodStepId } from './data/platformContent';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { usePwaLifecycle } from './hooks/usePwaLifecycle';
import { NetworkStatusBar } from './components/pwa/NetworkStatusBar';
import { MobileBottomNav } from './components/pwa/MobileBottomNav';
import { QuizPrototypeWorkspace } from './components/quiz/QuizPrototypeWorkspace';
import { ReviewerPrototypeWorkspace } from './components/quiz/ReviewerPrototypeWorkspace';
import { buildCourseHash, buildQuizHash } from './lib/progress/coursePlayerController';
import { WorkshopMVP } from './components/WorkshopMVP';
import { AILessonPlanner } from './components/AILessonPlanner';
import { CertificateVerificationView } from './components/CertificateVerificationView';
import { AdminCmsPanel } from './components/admin/AdminCmsPanel';
import { buildCertificateVerificationHash } from './lib/exam/workshopFirestore';
import { FaqSection } from './components/FaqSection';
import { syncDocumentSeo } from './lib/seo';
import { InstitutionalProgramsView } from './components/exam/InstitutionalProgramsView';

function parseLevelId(raw?: string): LevelId | null {
  if (raw === 'basic' || raw === 'intermediate' || raw === 'advanced') {
    return raw;
  }
  return null;
}

function parseStageId(raw?: string): MethodStepId | undefined {
  if (raw === 'learn' || raw === 'watch' || raw === 'practice' || raw === 'test' || raw === 'apply') {
    return raw;
  }
  return undefined;
}

function parseCourseHash(
  hash: string
): { levelId: LevelId; lessonId?: string; stageId?: MethodStepId } | null {
  if (!hash.startsWith('#course/')) return null;
  const parts = hash.replace('#course/', '').split('/');
  const levelId = parseLevelId(parts[0]);
  if (!levelId) return null;
  const lessonId = parts[1] && /^[a-zA-Z0-9_-]+$/.test(parts[1]) ? parts[1] : undefined;
  const stageId = lessonId ? parseStageId(parts[2]) : undefined;
  return { levelId, lessonId, stageId };
}

function parsePracticeHash(hash: string): { levelId: LevelId; activityId?: string } | null {
  if (!hash.startsWith('#practice/')) return null;
  const parts = hash.replace('#practice/', '').split('/');
  const levelId = parseLevelId(parts[0]);
  if (!levelId) return null;
  const activityId = parts[1] && /^[a-zA-Z0-9_-]+$/.test(parts[1]) ? parts[1] : undefined;
  return { levelId, activityId };
}

function parseQuizHash(
  hash: string
): { levelId: LevelId; moduleIndex?: number; lessonId?: string } | null {
  if (!hash.startsWith('#quiz/')) return null;
  const parts = hash.replace('#quiz/', '').split('/');
  const levelId = parseLevelId(parts[0]);
  if (!levelId) return null;
  const modNum = parts[1] && /^\d+$/.test(parts[1]) ? Number(parts[1]) : undefined;
  const lessonId =
    modNum !== undefined && parts[2] && /^[a-zA-Z0-9_-]+$/.test(parts[2])
      ? parts[2]
      : undefined;
  return { levelId, moduleIndex: modNum, lessonId };
}

function parseVerifyHash(hash: string): { certificateId?: string } | null {
  if (hash === '#verify' || hash === '#verify/') {
    return { certificateId: undefined };
  }
  if (!hash.startsWith('#verify/')) return null;
  const rawId = decodeURIComponent(hash.slice('#verify/'.length)).trim();
  return { certificateId: rawId || undefined };
}

function parseWorkshopHash(hash: string): { levelId?: LevelId } | null {
  if (hash === '#workshop' || hash === '#workshop/') {
    return { levelId: undefined };
  }
  if (!hash.startsWith('#workshop/')) return null;
  const rawLevel = hash.slice('#workshop/'.length).split('/')[0];
  const levelId = parseLevelId(rawLevel);
  return levelId ? { levelId } : { levelId: undefined };
}

function isReviewerPreviewHash(hash: string): boolean {
  return hash === '#reviewer-preview';
}

function isKnownHomeHash(hash: string): boolean {
  return (
    hash === '' ||
    hash === '#' ||
    hash === '#home' ||
    hash === '#about' ||
    hash === '#courses' ||
    hash === '#levels' ||
    hash === '#faq' ||
    hash === '#contact'
  );
}

function isAdminHash(hash: string): boolean {
  return hash === '#admin' || hash === '#admin/';
}

function isUnavailableRouteOnBoot(): boolean {
  if (typeof window === 'undefined') return false;
  const pathname = window.location.pathname;
  if (pathname !== '/' && pathname !== '/index.html') {
    return true;
  }
  const hash = window.location.hash;
  if (!hash) return false;
  if (
    hash === '#dashboard' ||
    parseWorkshopHash(hash) !== null ||
    hash === '#ai-planner' ||
    parseVerifyHash(hash) !== null ||
    isReviewerPreviewHash(hash) ||
    isAdminHash(hash)
  ) {
    return false;
  }
  if (parsePracticeHash(hash) || parseCourseHash(hash) || parseQuizHash(hash)) return false;
  return !isKnownHomeHash(hash);
}

function HomePageContent() {
  const { authReady, user } = useAuth();
  const { siteSettings, isAdmin } = useCmsContent();
  const { locale, t } = useLanguage();
  const onlineState = useOnlineStatus();
  const pwaState = usePwaLifecycle();
  const [viewMode, setViewMode] = useState<
    'home' | 'dashboard' | 'course' | 'practice' | 'quiz' | 'reviewer_preview' | 'unavailable' | 'workshop' | 'ai_planner' | 'verify' | 'admin' | 'institutional'
  >(() => {
    if (typeof window === 'undefined') return 'home';
    if (isUnavailableRouteOnBoot()) return 'unavailable';
    if (window.location.hash === '#dashboard') return 'dashboard';
    if (window.location.hash === '#institutional') return 'institutional';
    if (parseWorkshopHash(window.location.hash)) return 'workshop';
    if (window.location.hash === '#ai-planner') return 'ai_planner';
    if (parseVerifyHash(window.location.hash)) return 'verify';
    if (isAdminHash(window.location.hash)) return 'admin';
    if (isReviewerPreviewHash(window.location.hash)) return 'reviewer_preview';
    if (parseQuizHash(window.location.hash)) return 'quiz';
    if (parsePracticeHash(window.location.hash)) return 'practice';
    if (parseCourseHash(window.location.hash)) return 'course';
    return 'home';
  });
  const [workshopLevel, setWorkshopLevel] = useState<LevelId>(() => {
    if (typeof window === 'undefined') return 'basic';
    return parseWorkshopHash(window.location.hash)?.levelId ?? 'basic';
  });
  const [workshopReturnLevel, setWorkshopReturnLevel] = useState<LevelId | null>(null);
  const [workshopExamActive, setWorkshopExamActive] = useState(false);
  const [workshopParticipantSession, setWorkshopParticipantSession] = useState<{
    uid: string;
    confirmedName: string;
    phoneInput: string;
    detailsConfirmed: boolean;
    nameEdited?: boolean;
    phoneEdited?: boolean;
    phonePrefillApplied?: boolean;
  } | null>(null);
  const [verifyCertificateId, setVerifyCertificateId] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    return parseVerifyHash(window.location.hash)?.certificateId ?? '';
  });
  const [courseLevelId, setCourseLevelId] = useState<LevelId>(() => {
    if (typeof window === 'undefined') return 'basic';
    return parseCourseHash(window.location.hash)?.levelId ?? 'basic';
  });
  const [courseLessonId, setCourseLessonId] = useState<string | undefined>(() => {
    if (typeof window === 'undefined') return undefined;
    return parseCourseHash(window.location.hash)?.lessonId;
  });
  const [courseStageId, setCourseStageId] = useState<MethodStepId | undefined>(() => {
    if (typeof window === 'undefined') return undefined;
    return parseCourseHash(window.location.hash)?.stageId;
  });
  const [hasActiveCourseSession, setHasActiveCourseSession] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return Boolean(parseCourseHash(window.location.hash));
  });
  const [practiceLevelId, setPracticeLevelId] = useState<LevelId>(() => {
    if (typeof window === 'undefined') return 'basic';
    return parsePracticeHash(window.location.hash)?.levelId ?? 'basic';
  });
  const [practiceActivityId, setPracticeActivityId] = useState<string | undefined>(() => {
    if (typeof window === 'undefined') return undefined;
    return parsePracticeHash(window.location.hash)?.activityId;
  });
  const [quizLevelId, setQuizLevelId] = useState<LevelId>(() => {
    if (typeof window === 'undefined') return 'basic';
    return parseQuizHash(window.location.hash)?.levelId ?? 'basic';
  });
  const [quizModuleIndex, setQuizModuleIndex] = useState<number | undefined>(() => {
    if (typeof window === 'undefined') return undefined;
    return parseQuizHash(window.location.hash)?.moduleIndex;
  });
  const [quizLessonId, setQuizLessonId] = useState<string | undefined>(() => {
    if (typeof window === 'undefined') return undefined;
    return parseQuizHash(window.location.hash)?.lessonId;
  });

  const [dashboardTab, setDashboardTab] = useState<DashboardTab>('overview');
  const [selectedLevel, setSelectedLevel] = useState<LevelId | null>(null);
  const [legalType, setLegalType] = useState<'privacy' | 'terms' | null>(null);
  const [pendingSection, setPendingSection] = useState<HomeSectionTarget | null>(null);

  const wasSignedInRef = useRef<boolean | null>(null);
  const viewModeRef = useRef(viewMode);
  viewModeRef.current = viewMode;
  const lastSyncedHashRef = useRef<string>(
    typeof window !== 'undefined' ? window.location.hash : ''
  );
  const isVerifiedUser = Boolean(user && user.emailVerified);

  // Sync document title, description, robots directive, and canonical metadata per view & locale
  useEffect(() => {
    syncDocumentSeo(viewMode);
    const titleKeyMap: Record<typeof viewMode, TranslationKey> = {
      home: 'seo.homeTitle',
      course: 'seo.courseTitle',
      practice: 'seo.practiceTitle',
      quiz: 'seo.quizTitle',
      dashboard: 'seo.dashboardTitle',
      workshop: 'seo.workshopTitle',
      verify: 'seo.verifyTitle',
      ai_planner: 'seo.plannerTitle',
      reviewer_preview: 'seo.reviewerTitle',
      admin: 'seo.adminTitle',
      unavailable: 'seo.unavailableTitle',
      institutional: 'seo.workshopTitle',
    };
    const localizedTitle = t(titleKeyMap[viewMode]);
    if (locale === 'en' || viewMode !== 'home') {
      document.title = localizedTitle;
    }
  }, [viewMode, locale, t]);

  // Open dashboard automatically when a user completes Google Sign-In from home view
  useEffect(() => {
    if (!authReady) return;
    if (wasSignedInRef.current === false && isVerifiedUser) {
      if (
        viewModeRef.current !== 'course' &&
        viewModeRef.current !== 'practice' &&
        viewModeRef.current !== 'quiz' &&
        viewModeRef.current !== 'reviewer_preview' &&
        viewModeRef.current !== 'workshop' &&
        viewModeRef.current !== 'ai_planner' &&
        viewModeRef.current !== 'verify' &&
        viewModeRef.current !== 'admin'
      ) {
        setViewMode('dashboard');
        setDashboardTab('overview');
        if (typeof window !== 'undefined' && window.location.hash !== '#dashboard') {
          window.history.replaceState(null, '', '#dashboard');
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } else if (wasSignedInRef.current === true && !user) {
      if (viewModeRef.current === 'dashboard') {
        setViewMode('home');
        if (typeof window !== 'undefined' && window.location.hash === '#dashboard') {
          window.history.replaceState(null, '', '#home');
        }
      }
    }
    wasSignedInRef.current = isVerifiedUser;
  }, [authReady, user, isVerifiedUser]);

  // Clear temporary in-memory participant info on sign-out or authenticated user change
  useEffect(() => {
    if (!authReady) return;
    if (!user || !isVerifiedUser) {
      setWorkshopParticipantSession(null);
      return;
    }
    setWorkshopParticipantSession((prev) => (prev && prev.uid !== user.uid ? null : prev));
  }, [authReady, user, isVerifiedUser]);

  // Keep hash navigation (#dashboard, #course/<levelId>, #practice/<levelId>, #quiz/<levelId>, #reviewer-preview) synchronized without loops
  useEffect(() => {
    const syncFromBrowserLocation = () => {
      const currentHash = window.location.hash;
      if (currentHash === lastSyncedHashRef.current) {
        return;
      }
      lastSyncedHashRef.current = currentHash;

      if (currentHash === '#dashboard') {
        setViewMode('dashboard');
        return;
      }
      if (currentHash === '#institutional') {
        setViewMode('institutional');
        return;
      }
      const parsedWorkshop = parseWorkshopHash(currentHash);
      if (parsedWorkshop) {
        if (parsedWorkshop.levelId) {
          setWorkshopLevel(parsedWorkshop.levelId);
        }
        setViewMode('workshop');
        return;
      }
      if (currentHash === '#ai-planner') {
        setViewMode('ai_planner');
        return;
      }
      const parsedVerify = parseVerifyHash(currentHash);
      if (parsedVerify) {
        setVerifyCertificateId(parsedVerify.certificateId ?? '');
        setViewMode('verify');
        return;
      }
      if (isAdminHash(currentHash)) {
        setViewMode('admin');
        return;
      }
      if (isReviewerPreviewHash(currentHash)) {
        setViewMode('reviewer_preview');
        return;
      }
      const parsedQuiz = parseQuizHash(currentHash);
      if (parsedQuiz) {
        setQuizLevelId(parsedQuiz.levelId);
        setQuizModuleIndex(parsedQuiz.moduleIndex);
        setQuizLessonId(parsedQuiz.lessonId);
        setViewMode('quiz');
        return;
      }
      const parsedPractice = parsePracticeHash(currentHash);
      if (parsedPractice) {
        setPracticeLevelId(parsedPractice.levelId);
        setPracticeActivityId(parsedPractice.activityId);
        setViewMode('practice');
        return;
      }
      const parsedCourse = parseCourseHash(currentHash);
      if (parsedCourse) {
        setCourseLevelId(parsedCourse.levelId);
        setCourseLessonId(parsedCourse.lessonId);
        setCourseStageId(parsedCourse.stageId);
        setHasActiveCourseSession(true);
        setViewMode('course');
        return;
      }
      if (isKnownHomeHash(currentHash)) {
        setViewMode('home');
        return;
      }
      setViewMode('unavailable');
    };
    window.addEventListener('hashchange', syncFromBrowserLocation);
    window.addEventListener('popstate', syncFromBrowserLocation);
    return () => {
      window.removeEventListener('hashchange', syncFromBrowserLocation);
      window.removeEventListener('popstate', syncFromBrowserLocation);
    };
  }, []);

  const navigateToHome = useCallback((sectionId?: HomeSectionTarget) => {
    setWorkshopReturnLevel(null);
    setViewMode('home');
    if (typeof window !== 'undefined') {
      const targetHash = sectionId ? `#${sectionId}` : '#home';
      lastSyncedHashRef.current = targetHash;
      window.history.replaceState(null, '', `/${targetHash}`);
    }
    if (sectionId) {
      setPendingSection(sectionId);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const navigateToDashboard = useCallback(() => {
    setWorkshopReturnLevel(null);
    setViewMode('dashboard');
    if (typeof window !== 'undefined') {
      lastSyncedHashRef.current = '#dashboard';
      window.history.replaceState(null, '', '#dashboard');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const navigateToDashboardTab = useCallback((tab: DashboardTab) => {
    setWorkshopReturnLevel(null);
    setDashboardTab(tab);
    setViewMode('dashboard');
    if (typeof window !== 'undefined') {
      lastSyncedHashRef.current = '#dashboard';
      window.history.replaceState(null, '', '#dashboard');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const navigateToCoursePlayer = useCallback(
    (levelId: LevelId, lessonId?: string, stageId?: MethodStepId) => {
      setSelectedLevel(null);
      setCourseLevelId(levelId);
      setCourseLessonId(lessonId);
      setCourseStageId(stageId);
      setHasActiveCourseSession(true);
      setViewMode('course');
      if (typeof window !== 'undefined') {
        const nextHash = buildCourseHash(levelId, lessonId, stageId);
        lastSyncedHashRef.current = nextHash;
        if (window.location.hash !== nextHash) {
          window.history.replaceState(null, '', nextHash);
        }
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const syncCourseHash = useCallback(
    (
      levelId: LevelId,
      lessonId: string,
      stageId: MethodStepId,
      mode: 'push' | 'replace' = 'replace'
    ) => {
      if (typeof window === 'undefined' || viewModeRef.current !== 'course') return;
      const nextHash = buildCourseHash(levelId, lessonId, stageId);
      if (window.location.hash === nextHash) {
        lastSyncedHashRef.current = nextHash;
        return;
      }
      lastSyncedHashRef.current = nextHash;
      if (mode === 'push') {
        window.history.pushState(null, '', nextHash);
      } else {
        window.history.replaceState(null, '', nextHash);
      }
    },
    []
  );

  const navigateToPractice = useCallback((levelId: LevelId, activityId?: string) => {
    setSelectedLevel(null);
    setPracticeLevelId(levelId);
    setPracticeActivityId(activityId);
    setViewMode('practice');
    if (typeof window !== 'undefined') {
      const nextHash = activityId ? `#practice/${levelId}/${activityId}` : `#practice/${levelId}`;
      lastSyncedHashRef.current = nextHash;
      window.history.replaceState(null, '', nextHash);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const navigateToQuiz = useCallback(
    (levelId: LevelId, moduleIndex?: number, lessonId?: string) => {
      setSelectedLevel(null);
      setQuizLevelId(levelId);
      setQuizModuleIndex(moduleIndex);
      setQuizLessonId(lessonId);
      setViewMode('quiz');
      if (typeof window !== 'undefined') {
        const nextHash = buildQuizHash(levelId, moduleIndex, lessonId);
        lastSyncedHashRef.current = nextHash;
        window.history.replaceState(null, '', nextHash);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const navigateToWorkshop = useCallback((levelId?: LevelId) => {
    setSelectedLevel(null);
    setWorkshopReturnLevel(null);
    if (levelId) {
      setWorkshopLevel(levelId);
    }
    setViewMode('workshop');
    if (typeof window !== 'undefined') {
      const nextHash = levelId ? `#workshop/${levelId}` : '#workshop';
      lastSyncedHashRef.current = nextHash;
      window.history.replaceState(null, '', nextHash);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const navigateToAiPlanner = useCallback(() => {
    setSelectedLevel(null);
    setViewMode('ai_planner');
    if (typeof window !== 'undefined') {
      lastSyncedHashRef.current = '#ai-planner';
      window.history.replaceState(null, '', '#ai-planner');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const navigateToVerify = useCallback((certificateId?: string) => {
    setSelectedLevel(null);
    const cleaned = (certificateId ?? '').trim();
    setVerifyCertificateId(cleaned);
    setViewMode('verify');
    if (typeof window !== 'undefined') {
      const nextHash = cleaned ? buildCertificateVerificationHash(cleaned) : '#verify';
      lastSyncedHashRef.current = nextHash;
      window.history.replaceState(null, '', nextHash);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const navigateToReviewerPreview = useCallback(() => {
    setSelectedLevel(null);
    setViewMode('reviewer_preview');
    if (typeof window !== 'undefined') {
      lastSyncedHashRef.current = '#reviewer-preview';
      window.history.replaceState(null, '', '#reviewer-preview');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const navigateToAdmin = useCallback(() => {
    setSelectedLevel(null);
    setViewMode('admin');
    if (typeof window !== 'undefined') {
      lastSyncedHashRef.current = '#admin';
      window.history.replaceState(null, '', '#admin');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    if (viewMode === 'home' && pendingSection) {
      const target = document.getElementById(pendingSection);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
      }
      setPendingSection(null);
    }
  }, [viewMode, pendingSection]);

  const scrollToLevels = () => {
    const el = document.getElementById('levels');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const showBottomNav =
    viewMode === 'home' ||
    viewMode === 'dashboard' ||
    viewMode === 'course' ||
    viewMode === 'practice' ||
    viewMode === 'verify' ||
    (viewMode === 'workshop' && !workshopExamActive);

  const bottomNavLevelId: LevelId =
    viewMode === 'practice'
      ? practiceLevelId
      : viewMode === 'course'
        ? courseLevelId
        : viewMode === 'workshop'
          ? workshopLevel
          : 'basic';

  return (
    <div
      className={`min-h-dvh-safe flex flex-col bg-[#F7F9FC] text-[#172033] ${
        showBottomNav ? 'safe-bottom-nav-offset' : ''
      }`}
    >
      <Navbar
        activeView={viewMode}
        onNavigateHome={navigateToHome}
        onNavigateDashboard={() => navigateToDashboardTab('overview')}
        onNavigateProfile={() => navigateToDashboardTab('profile')}
        onNavigateWorkshop={navigateToWorkshop}
        onNavigateAiPlanner={navigateToAiPlanner}
        onNavigateAdmin={navigateToAdmin}
      />

      <NetworkStatusBar onlineState={onlineState} pwaState={pwaState} hasBottomNav={showBottomNav} />

      {siteSettings.announcementEnabled && siteSettings.announcementBanner.trim() && (
        <div
          role="region"
          aria-label="सूचना"
          className="bg-[#EFF6FF] border-b border-[#BFDBFE] px-4 py-2 text-center text-xs sm:text-sm font-medium text-[#1E3A8A] print:hidden"
        >
          {siteSettings.announcementBanner}
        </div>
      )}

      <main className="flex-1">
        {viewMode === 'unavailable' ? (
          <section
            aria-label={t('unavailable.title')}
            className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24"
          >
            <div className="rounded-2xl bg-white border border-[#E5EAF2] shadow-sm p-8 sm:p-10 space-y-5 text-center">
              <p className="text-sm font-semibold text-[#D97706]">
                {onlineState.isOnline
                  ? t('unavailable.badgeOnline')
                  : t('unavailable.badgeOffline')}
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#172033]">
                {onlineState.isOnline
                  ? t('unavailable.title')
                  : t('unavailable.titleOffline')}
              </h1>
              <p className="text-sm sm:text-base text-[#475569] max-w-lg mx-auto leading-relaxed">
                {onlineState.isOnline
                  ? t('unavailable.desc')
                  : t('unavailable.descOffline')}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => navigateToHome('home')}
                  className="px-5 py-2.5 min-h-[44px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  {t('unavailable.homeBtn')}
                </button>
                <button
                  type="button"
                  onClick={() => navigateToCoursePlayer('basic')}
                  className="px-4 py-2.5 min-h-[44px] rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  Course Player
                </button>
                <button
                  type="button"
                  onClick={() => navigateToPractice('basic')}
                  className="px-4 py-2.5 min-h-[44px] rounded-xl bg-white hover:bg-[#F7F9FC] border border-[#E5EAF2] text-[#172033] text-sm font-medium transition-colors cursor-pointer"
                >
                  Practice Lab
                </button>
                <button
                  type="button"
                  onClick={navigateToDashboard}
                  className="px-4 py-2.5 min-h-[44px] rounded-xl bg-white hover:bg-[#F7F9FC] border border-[#E5EAF2] text-[#172033] text-sm font-medium transition-colors cursor-pointer"
                >
                  {t('nav.dashboard')}
                </button>
              </div>
            </div>
          </section>
        ) : viewMode === 'admin' ? (
          <AdminCmsPanel
            onBackToHome={() => navigateToHome('home')}
            onOpenVerify={navigateToVerify}
          />
        ) : viewMode === 'institutional' ? (
          <InstitutionalProgramsView />
        ) : viewMode === 'verify' ? (
          <CertificateVerificationView
            initialCertificateId={verifyCertificateId}
            onBackToHome={() => navigateToHome('home')}
            onOpenWorkshop={() => navigateToWorkshop()}
          />
        ) : viewMode === 'workshop' ? (
          !siteSettings.certificatePortalEnabled && !isAdmin ? (
            <section className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
              <div className="rounded-2xl bg-white border border-[#E5EAF2] p-8 space-y-4">
                <h1 className="font-display text-xl font-bold text-[#172033]">
                  प्रमाणपत्र पोर्टल हाल स्थगित गरिएको छ
                </h1>
                <p className="text-sm text-[#475569]">
                  प्रशासकद्वारा हाल प्रमाणपत्र पोर्टल मर्मत वा अद्यावधिकका लागि बन्द गरिएको छ।
                </p>
                <button
                  type="button"
                  onClick={() => navigateToHome('home')}
                  className="px-5 py-2.5 min-h-[44px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold cursor-pointer"
                >
                  गृहपृष्ठमा फर्कनुहोस्
                </button>
              </div>
            </section>
          ) : (
            <WorkshopMVP
              initialLevel={workshopLevel}
              onSelectedLevelChange={setWorkshopLevel}
              participantSession={workshopParticipantSession}
              onParticipantSessionChange={setWorkshopParticipantSession}
              onBackToHome={() => navigateToHome('home')}
              onOpenCourse={(lvl, returnFromAssessmentLevel) => {
                setWorkshopReturnLevel(returnFromAssessmentLevel ?? lvl);
                navigateToCoursePlayer(lvl);
              }}
              onOpenQuiz={(lvl, returnFromAssessmentLevel) => {
                setWorkshopReturnLevel(returnFromAssessmentLevel ?? lvl);
                navigateToQuiz(lvl);
              }}
              onOpenVerify={navigateToVerify}
              onExamActiveChange={setWorkshopExamActive}
              onOpenAdminCms={navigateToAdmin}
            />
          )
        ) : viewMode === 'ai_planner' ? (
          !siteSettings.aiPlannerEnabled && !isAdmin ? (
            <section className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
              <div className="rounded-2xl bg-white border border-[#E5EAF2] p-8 space-y-4">
                <h1 className="font-display text-xl font-bold text-[#172033]">
                  AI Lesson Planner हाल उपलब्ध छैन
                </h1>
                <p className="text-sm text-[#475569]">
                  प्रशासकद्वारा यो सुविधा हाल अस्थायी रूपमा निष्क्रिय गरिएको छ।
                </p>
                <button
                  type="button"
                  onClick={() => navigateToHome('home')}
                  className="px-5 py-2.5 min-h-[44px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold cursor-pointer"
                >
                  गृहपृष्ठमा फर्कनुहोस्
                </button>
              </div>
            </section>
          ) : (
            <AILessonPlanner onBack={() => navigateToHome('home')} />
          )
        ) : viewMode === 'reviewer_preview' ? (
          <ReviewerPrototypeWorkspace
            onBackToHome={() => navigateToHome('home')}
            onOpenQuizPrototype={(lvl) => navigateToQuiz(lvl)}
          />
        ) : viewMode === 'quiz' ? (
          <QuizPrototypeWorkspace
            levelId={quizLevelId}
            initialModuleIndex={quizModuleIndex}
            initialLessonId={quizLessonId}
            returnToAssessmentLevel={workshopReturnLevel}
            onReturnToAssessment={(lvl) => navigateToWorkshop(lvl)}
            onChangeLevel={(lvl) => navigateToQuiz(lvl)}
            onBackToLesson={(lvl, lId, stg) =>
              navigateToCoursePlayer(lvl, lId, stg ?? 'test')
            }
            onOpenPractice={(lvl) => navigateToPractice(lvl)}
            onBackToDashboard={navigateToDashboard}
            onOpenReviewerPreview={navigateToReviewerPreview}
          />
        ) : viewMode === 'practice' ? (
          <PracticeWorkspace
            levelId={practiceLevelId}
            initialActivityId={practiceActivityId}
            onChangeLevel={navigateToPractice}
            onBackToLesson={navigateToCoursePlayer}
            onBackToCatalogue={() => navigateToHome('courses')}
            onBackToDashboard={navigateToDashboard}
          />
        ) : viewMode === 'course' ? (
          <CoursePlayer
            levelId={courseLevelId}
            initialLessonId={courseLessonId}
            initialStageId={courseStageId}
            returnToAssessmentLevel={workshopReturnLevel}
            onReturnToAssessment={(lvl) => navigateToWorkshop(lvl)}
            onChangeLevel={(lvl) => navigateToCoursePlayer(lvl)}
            onSyncCourseLocation={syncCourseHash}
            onOpenCourseOverview={(levelId) => setSelectedLevel(levelId)}
            onOpenPractice={navigateToPractice}
            onOpenQuiz={navigateToQuiz}
            onOpenReviewerPreview={navigateToReviewerPreview}
            onBackToCatalogue={() => navigateToHome('courses')}
            onBackToDashboard={navigateToDashboard}
          />
        ) : viewMode === 'dashboard' ? (
          <LearnerDashboard
            activeTab={dashboardTab}
            onChangeTab={setDashboardTab}
            onSelectLevel={(levelId) => setSelectedLevel(levelId)}
            onOpenCoursePlayer={(lvl, lessonId, stageId) =>
              navigateToCoursePlayer(lvl, lessonId, stageId)
            }
            onOpenPractice={(lvl) => navigateToPractice(lvl)}
            onNavigateHome={navigateToHome}
            onOpenAdminCms={navigateToAdmin}
          />
        ) : (
          <>
            <ScrollProgressBar />
            <HeroSection
              onStartLearning={() => navigateToCoursePlayer('basic')}
              onSelectLevel={(levelId) => setSelectedLevel(levelId)}
            />
            <AboutSection />
            <LearningLevelsSection onSelectLevel={(levelId) => setSelectedLevel(levelId)} />
            <AudienceSection onSelectLevel={(levelId) => setSelectedLevel(levelId)} />
            <LearningMethodSection />
            <WhyAiSikauSection
              onOpenCertificate={() => navigateToWorkshop()}
              onOpenVerify={() => navigateToVerify()}
            />
            <FaqSection
              onExploreLevels={scrollToLevels}
              onOpenVerify={() => navigateToVerify()}
              onOpenContact={() => {
                const el = document.getElementById('contact');
                if (el) el.scrollIntoView({ behavior: 'smooth' });
              }}
              onOpenLegal={(type) => setLegalType(type)}
            />
            <CtaAndContactSection onExploreCourses={scrollToLevels} />
          </>
        )}
      </main>

      <Footer
        onOpenLegal={(type) => setLegalType(type)}
        onNavigateHome={navigateToHome}
        onOpenQuizPrototype={() => navigateToQuiz('basic')}
        onOpenReviewerPreview={navigateToReviewerPreview}
        onOpenVerify={() => navigateToVerify()}
        onlineState={onlineState}
      />

      <LevelModal
        levelId={selectedLevel}
        onClose={() => setSelectedLevel(null)}
        onOpenCoursePlayer={(lvl) => navigateToCoursePlayer(lvl)}
      />
      <LegalModal type={legalType} onClose={() => setLegalType(null)} />
      {showBottomNav && (
        <MobileBottomNav
          activeView={viewMode}
          activeDashboardTab={dashboardTab}
          activeLevelId={bottomNavLevelId}
          isSignedIn={isVerifiedUser}
          onSelectHome={() => navigateToHome('home')}
          onSelectCourses={() => {
            if (viewMode === 'course') {
              window.scrollTo({ top: 0, behavior: 'smooth' });
            } else if (hasActiveCourseSession) {
              navigateToCoursePlayer(courseLevelId, courseLessonId, courseStageId);
            } else {
              navigateToHome('levels');
            }
          }}
          onSelectPractice={(lvl) => navigateToPractice(lvl)}
          onSelectCertificate={() => navigateToWorkshop()}
          onSelectProfile={() => navigateToDashboardTab(isVerifiedUser ? 'profile' : 'overview')}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <CmsContentProvider>
          <HomePageContent />
        </CmsContentProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
