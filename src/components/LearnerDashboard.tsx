import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Database,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogIn,
  LogOut,
  Mail,
  PlayCircle,
  RefreshCw,
  Save,
  Share2,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import {
  AUDIENCE_GROUPS,
  BLUEPRINT_LIMITS,
  LearnerGroupId,
  LevelId,
  MethodStepId,
  TrainingMode,
} from '../data/platformContent';
import { useAuth } from '../contexts/AuthContext';
import { useCmsContent } from '../contexts/CmsContentContext';
import { Timestamp } from 'firebase/firestore';
import { SyncStatusIndicator } from './practice/SyncStatusIndicator';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { NetworkStatusBadge } from './pwa/NetworkStatusBar';
import { PWAInstallButton } from './pwa/PWAInstallButton';
import { useDashboardProgress } from '../hooks/useDashboardProgress';
import {
  LEVEL_STATUS_LABELS,
  resolveLevelContinueTarget,
} from '../lib/progress/dashboardProgressController';
import { LevelModulesProgressList } from './dashboard/LevelModulesProgressList';
import { LessonShareModal } from './course/LessonShareModal';
import {
  buildCourseCompleteSharePayload,
  LessonSharePayload,
} from '../lib/lessonShareCard';
import { useLanguage } from '../contexts/LanguageContext';

export type DashboardTab = 'overview' | 'learning' | 'notes' | 'inquiries' | 'profile';

interface LearnerDashboardProps {
  activeTab: DashboardTab;
  onChangeTab: (tab: DashboardTab) => void;
  onSelectLevel: (levelId: LevelId) => void;
  onOpenCoursePlayer: (levelId: LevelId, lessonId?: string, stageId?: MethodStepId) => void;
  onOpenPractice: (levelId: LevelId) => void;
  onNavigateHome: (sectionId?: 'home' | 'courses' | 'levels' | 'contact') => void;
  onOpenAdminCms?: () => void;
}

const TRAINING_MODE_LABELS: Record<TrainingMode, string> = {
  online: 'Online मात्र',
  offline: 'Offline कार्यशाला',
  hybrid: 'Online + Offline (Hybrid)',
};

function formatNepaliDate(ts?: Timestamp): string {
  if (!ts || typeof ts.toDate !== 'function') {
    return 'भर्खरै अद्यावधिक गरिएको';
  }
  try {
    return new Intl.DateTimeFormat('ne-NP', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(ts.toDate());
  } catch {
    return ts.toDate().toLocaleDateString();
  }
}

function firstGrapheme(word: string): string {
  const cleaned = word.replace(/^[^\p{L}\p{N}]+/u, '');
  if (!cleaned) return '';
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const segmenter = new Intl.Segmenter('ne', { granularity: 'grapheme' });
    const first = segmenter.segment(cleaned)[Symbol.iterator]().next();
    if (!first.done && first.value?.segment) {
      return first.value.segment;
    }
  }
  return Array.from(cleaned)[0] ?? '';
}

function getInitials(name: string): string {
  const withoutParens = name.replace(/\([^)]*\)/g, ' ').trim();
  const source = withoutParens || name.trim();
  const parts = source
    .split(/\s+/)
    .map((part) => part.replace(/^[^\p{L}\p{N}]+/u, ''))
    .filter(Boolean);
  if (parts.length === 0) return 'AS';
  if (parts.length === 1) return Array.from(parts[0]).slice(0, 2).join('').toUpperCase();
  return `${firstGrapheme(parts[0])}${firstGrapheme(parts[parts.length - 1])}`.toUpperCase() || 'AS';
}

export function LearnerDashboard({
  activeTab,
  onChangeTab,
  onSelectLevel,
  onOpenCoursePlayer,
  onOpenPractice,
  onNavigateHome,
  onOpenAdminCms,
}: LearnerDashboardProps) {
  const { isAdmin, levels } = useCmsContent();
  const { t, isEnglish } = useLanguage();
  const {
    profileLoading,
    profileError,
    user,
    profile,
    enrollments,
    inquiries,
    authBusy,
    authNotice,
    retryLoadUserData,
    signInWithGoogle,
    signOutUser,
    updateLearnerPreferences,
    enrollInLevel,
    saveLevelNotes,
  } = useAuth();
  const onlineState = useOnlineStatus();

  const {
    authReady,
    isVerifiedSignedIn,
    actorScope,
    loading: progressLoading,
    error: progressError,
    snapshot,
    syncSnapshot,
    refresh: refreshProgress,
  } = useDashboardProgress(profile?.activeLevel);

  const [avatarFailed, setAvatarFailed] = useState(false);
  const [courseSharePayload, setCourseSharePayload] = useState<LessonSharePayload | null>(null);

  // Collapsible module list states
  const [spotlightModulesExpanded, setSpotlightModulesExpanded] = useState(false);
  const [expandedLearningLevels, setExpandedLearningLevels] = useState<Record<LevelId, boolean>>({
    basic: true,
    intermediate: false,
    advanced: false,
  });

  // Cloud enrollment action state (metadata only — never fakes module progress)
  const [learningBusyKey, setLearningBusyKey] = useState<string | null>(null);
  const [learningFeedback, setLearningFeedback] = useState<string | null>(null);
  const [learningError, setLearningError] = useState<string | null>(null);

  // Study Notes state
  const [notesLevel, setNotesLevel] = useState<LevelId>('basic');
  const [draftNotes, setDraftNotes] = useState('');
  const [notesSaving, setNotesSaving] = useState(false);
  const [notesSavedMsg, setNotesSavedMsg] = useState<string | null>(null);
  const [notesErrorMsg, setNotesErrorMsg] = useState<string | null>(null);

  // Profile preferences state
  const [prefSaving, setPrefSaving] = useState(false);
  const [prefMessage, setPrefMessage] = useState<string | null>(null);
  const [prefError, setPrefError] = useState<string | null>(null);

  useEffect(() => {
    setAvatarFailed(false);
  }, [profile?.photoURL, user?.photoURL]);

  useEffect(() => {
    if (profile?.activeLevel) {
      setNotesLevel(profile.activeLevel);
    }
  }, [profile?.activeLevel]);

  // Expand the active/resumed level automatically in My Learning when snapshot arrives
  useEffect(() => {
    if (!snapshot) return;
    const targetLevel = snapshot.continueTarget.levelId;
    setExpandedLearningLevels((prev) => {
      if (prev[targetLevel]) return prev;
      return { ...prev, [targetLevel]: true };
    });
  }, [snapshot]);

  const savedNotesForSelectedLevel = enrollments[notesLevel]?.savedNotes ?? '';
  useEffect(() => {
    setDraftNotes(savedNotesForSelectedLevel);
  }, [notesLevel, savedNotesForSelectedLevel]);

  useEffect(() => {
    setNotesSavedMsg(null);
    setNotesErrorMsg(null);
  }, [notesLevel]);

  // 1. Friendly Loading Skeleton — prevents premature 0% flash before hydration completes
  if (!authReady || progressLoading || (isVerifiedSignedIn && profileLoading && !profile)) {
    return (
      <section
        aria-label={t('dashboard.loading')}
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20"
      >
        <div className="rounded-2xl bg-white border border-[#E5EAF2] shadow-xs p-8 sm:p-10 space-y-6 animate-pulse motion-reduce:animate-none">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-[#E5EAF2] shrink-0" />
            <div className="space-y-2.5 flex-1 max-w-sm">
              <div className="h-5 bg-[#E5EAF2] rounded w-2/3" />
              <div className="h-3.5 bg-[#F1F5FB] rounded w-1/2" />
            </div>
          </div>
          <p className="text-sm font-medium text-[#2563EB]">
            {t('dashboard.loading')}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((slot) => (
              <div key={slot} className="h-24 rounded-xl bg-[#F7F9FC] border border-[#E5EAF2]" />
            ))}
          </div>
          <div className="h-36 rounded-2xl bg-[#F7F9FC] border border-[#E5EAF2]" />
        </div>
      </section>
    );
  }

  // 2. IndexedDB Load Error Recovery State (no faked 0% fallback)
  if (progressError || !snapshot) {
    return (
      <section className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
        <div className="rounded-2xl bg-white border border-[#DC2626]/35 shadow-sm p-8 space-y-5">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-6 h-6 text-[#DC2626] shrink-0" aria-hidden="true" />
            <h1 className="font-display text-2xl font-bold text-[#172033]">
              {t('dashboard.loadErrTitle')}
            </h1>
          </div>
          <p role="alert" className="text-sm sm:text-base text-[#DC2626] leading-relaxed">
            {progressError || t('dashboard.loadErrDesc')}
          </p>
          {!onlineState.isOnline && (
            <p role="status" className="text-xs sm:text-sm font-medium text-[#92400E]">
              {t('pwa.offlineBanner')}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void refreshProgress()}
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>{t('common.retry')}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateHome('home')}
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-medium text-[#172033] bg-[#F7F9FC] hover:bg-[#F1F5FB] border border-[#E5EAF2] rounded-xl transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
              <span>गृहपृष्ठमा फर्कनुहोस्</span>
            </button>
          </div>
        </div>
      </section>
    );
  }

  const { platformSummary, levelResumes, corruptedCount, continueTarget, metrics } = snapshot;

  const displayName = isVerifiedSignedIn
    ? profile?.displayName || user?.displayName || 'Ai Sikau Learner'
    : 'अतिथि शिक्षार्थी (Guest)';
  const photoUrl =
    isVerifiedSignedIn && !avatarFailed
      ? profile?.photoURL || user?.photoURL || undefined
      : undefined;
  const activeGroupId: LearnerGroupId = profile?.learnerGroup ?? 'students';
  const activeGroupObj =
    AUDIENCE_GROUPS.find((g) => g.id === activeGroupId) ?? AUDIENCE_GROUPS[0];
  const spotlightLevelId: LevelId =
    isVerifiedSignedIn && profile?.activeLevel ? profile.activeLevel : continueTarget.levelId;
  const spotlightLevelObj =
    levels.find((l) => l.id === spotlightLevelId) ?? levels[0];
  const spotlightLevelSummary = platformSummary.levels[spotlightLevelObj.id];
  const spotlightContinueTarget = resolveLevelContinueTarget({
    levelSummary: spotlightLevelSummary,
    levelResume: levelResumes[spotlightLevelObj.id],
  });

  const handleEnroll = async (levelId: LevelId) => {
    if (!isVerifiedSignedIn) return;
    setLearningBusyKey(`enroll-${levelId}`);
    setLearningFeedback(null);
    setLearningError(null);
    try {
      await enrollInLevel(levelId);
      setLearningFeedback('तपाईँको खातामा यस तहको भर्ना अभिलेख सुरक्षित गरियो।');
    } catch {
      setLearningError('तह भर्ना अभिलेख सुरक्षित गर्न समस्या भयो। कृपया पुनः प्रयास गर्नुहोस्।');
    } finally {
      setLearningBusyKey(null);
    }
  };

  const handleSaveNotes = async () => {
    if (!isVerifiedSignedIn) return;
    if (!profile) {
      setNotesErrorMsg('प्रोफाइल विवरण लोड नभएकाले नोट सुरक्षित गर्न सकिएन। कृपया पुनः लोड गर्नुहोस्।');
      return;
    }
    if (draftNotes.length > BLUEPRINT_LIMITS.SAVED_NOTES_MAX) {
      setNotesErrorMsg(
        `नोट अधिकतम ${BLUEPRINT_LIMITS.SAVED_NOTES_MAX} अक्षरभित्र हुनुपर्छ।`
      );
      return;
    }
    setNotesSaving(true);
    setNotesSavedMsg(null);
    setNotesErrorMsg(null);
    try {
      await saveLevelNotes(notesLevel, draftNotes);
      setNotesSavedMsg('तपाईँको अध्ययन नोट सुरक्षित गरियो।');
    } catch {
      setNotesErrorMsg('नोट सुरक्षित गर्न सकिएन। इन्टरनेट जडान जाँच गरी पुनः प्रयास गर्नुहोस्।');
    } finally {
      setNotesSaving(false);
    }
  };

  const handleUpdatePreferences = async (updates: {
    learnerGroup?: LearnerGroupId;
    activeLevel?: LevelId;
  }) => {
    if (!isVerifiedSignedIn) return;
    if (!profile) {
      setPrefError('प्रोफाइल विवरण लोड नभएकाले प्राथमिकता सुरक्षित गर्न सकिएन। कृपया पुनः लोड गर्नुहोस्।');
      return;
    }
    setPrefSaving(true);
    setPrefMessage(null);
    setPrefError(null);
    try {
      await updateLearnerPreferences(updates);
      setPrefMessage('प्रोफाइल प्राथमिकता सुरक्षित गरियो।');
    } catch {
      setPrefError('प्राथमिकता अद्यावधिक गर्न सकिएन। कृपया पुनः प्रयास गर्नुहोस्।');
    } finally {
      setPrefSaving(false);
    }
  };

  const toggleLearningLevelExpanded = (levelId: LevelId) => {
    setExpandedLearningLevels((prev) => ({
      ...prev,
      [levelId]: !prev[levelId],
    }));
  };

  const navItems: {
    id: DashboardTab;
    label: string;
    english: string;
    icon: typeof LayoutDashboard;
    requiresAuth?: boolean;
  }[] = [
    { id: 'overview', label: t('dashboard.tabOverview'), english: 'Dashboard', icon: LayoutDashboard },
    { id: 'learning', label: t('dashboard.tabLearning'), english: 'My Learning', icon: BookOpen },
    { id: 'notes', label: t('dashboard.tabNotes'), english: 'Study Notes', icon: FileText, requiresAuth: true },
    { id: 'inquiries', label: t('dashboard.tabInquiries'), english: 'Inquiries', icon: Mail, requiresAuth: true },
    { id: 'profile', label: t('nav.profile'), english: 'Profile', icon: UserIcon, requiresAuth: true },
  ];

  const hasUnsavedNoteChanges = draftNotes !== savedNotesForSelectedLevel;
  const isCloudOnlyTabLocked =
    !isVerifiedSignedIn && (activeTab === 'notes' || activeTab === 'inquiries' || activeTab === 'profile');

  return (
    <section
      id="dashboard"
      aria-label={t('dashboard.aria')}
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-12"
    >
      {/* Top Learner Banner */}
      <div className="rounded-2xl bg-white border border-[#E5EAF2] shadow-xs p-4 sm:p-8 mb-4 sm:mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6">
        <div className="flex items-center gap-4 min-w-0">
          {photoUrl ? (
            <img
              src={photoUrl}
              alt={displayName}
              referrerPolicy="no-referrer"
              onError={() => setAvatarFailed(true)}
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-full object-cover border-2 border-[#2563EB]/40 shrink-0 bg-[#F7F9FC]"
            />
          ) : (
            <div
              aria-hidden="true"
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-[#2563EB] text-white font-display font-bold text-lg flex items-center justify-center shrink-0"
            >
              {getInitials(displayName)}
            </div>
          )}

          <div className="min-w-0 space-y-1">
            <p className="text-xs font-semibold text-[#2563EB]">
              Sarbodaya Tech – Ai Sikau ·{' '}
              {actorScope.actorType === 'authenticated'
                ? t('dashboard.verifiedMode')
                : t('dashboard.guestMode')}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#172033] truncate py-0.5">
              {t('dashboard.welcome', { name: displayName })}
            </h1>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-[#64748B]">
              {isVerifiedSignedIn ? (
                <>
                  <span className="font-medium text-[#172033]">{activeGroupObj.nepaliName}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {t('dashboard.activeLevel')}: {spotlightLevelObj.englishTitle.split('–')[0].trim()}
                  </span>
                </>
              ) : (
                <span>
                  {t('dashboard.guestNotice')}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigateHome('courses')}
            className="hidden lg:inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium text-[#172033] bg-[#F7F9FC] hover:bg-[#F1F5FB] border border-[#E5EAF2] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
          >
            <BookOpen className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
            <span>{t('nav.courses')}</span>
          </button>

          {isVerifiedSignedIn ? (
            <button
              type="button"
              onClick={() => void signOutUser()}
              disabled={authBusy}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium text-[#172033] bg-white hover:bg-[#F1F5FB] border border-[#E5EAF2] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
            >
              <LogOut className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
              <span>{t('nav.logout')}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              disabled={authBusy || !onlineState.isOnline}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              <span>{authBusy ? t('common.processing') : t('player.googleLogin')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Contextual Notices (Guest Isolation, Cloud Profile Warning, Corrupted/Invalid Resume Alerts) */}
      <div className="space-y-3 mb-6">
        {!isVerifiedSignedIn && (
          <div className="rounded-xl bg-[#EFF6FF] border border-[#2563EB]/25 px-4 py-3 text-xs sm:text-sm text-[#1E3A8A] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="space-y-0.5">
              <p className="font-semibold">
                अतिथि सत्र (Guest Mode) — स्थानीय प्रगति अलग सुरक्षित छ
              </p>
              <p className="text-xs text-[#1E3A8A]/90">
                तपाईँको हालको सिकाइ प्रगति यस ब्राउजरको स्थानीय भण्डारणमा मात्र सुरक्षित छ। Google खाताबाट लगइन गर्दा अतिथि प्रगति खातामा स्वतः स्थानान्तरण हुँदैन।
              </p>
              {authNotice && (
                <p role="alert" className="text-xs font-semibold text-[#B45309] pt-1">
                  {authNotice}
                </p>
              )}
            </div>
          </div>
        )}

        {isVerifiedSignedIn && profileError && (
          <div
            role="alert"
            className="rounded-xl bg-[#FEF2F2] border border-[#DC2626]/30 px-4 py-3 text-xs sm:text-sm text-[#991B1B] flex flex-wrap items-center justify-between gap-3"
          >
            <span>क्लाउड प्रोफाइल लोड गर्न समस्या भयो ({profileError}) — स्थानीय प्रगति सुरक्षित रूपमा देखाइएको छ।</span>
            <button
              type="button"
              onClick={() => void retryLoadUserData()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-lg bg-white border border-[#DC2626]/30 text-xs font-semibold text-[#991B1B] hover:bg-[#FEE2E2] cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>क्लाउड पुनः लोड</span>
            </button>
          </div>
        )}

        {corruptedCount > 0 && (
          <div
            role="status"
            className="rounded-xl bg-[#FFFBEB] border border-[#D97706]/35 px-4 py-2.5 text-xs sm:text-sm text-[#92400E] flex items-center gap-2"
          >
            <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0" aria-hidden="true" />
            <span>
              {corruptedCount} अमान्य स्थानीय अभिलेख सुरक्षित रूपमा छोडियो — प्रगति केवल मान्य चरणहरूबाट मात्र गणना गरिएको छ।
            </span>
          </div>
        )}

        {continueTarget.hasIgnoredInvalidResume && (
          <div
            role="status"
            className="rounded-xl bg-[#FFFBEB] border border-[#D97706]/35 px-4 py-2.5 text-xs sm:text-sm text-[#92400E] flex items-center gap-2"
          >
            <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0" aria-hidden="true" />
            <span>
              पुरानो वा अमान्य Resume स्थान सुरक्षित रूपमा हटाइयो र अर्को उपयुक्त पाठमा सेट गरियो।
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-col lg:flex-row gap-5 lg:gap-8 items-start">
        {/* Mobile / Tablet Scrollable 5-Tab Dashboard Bar */}
        <nav
          aria-label={t('dashboard.menuAria')}
          className="w-full lg:hidden flex items-center gap-1.5 overflow-x-auto snap-x snap-mandatory no-scrollbar pb-1 -mx-1 px-1"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                aria-label={item.label}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[44px] snap-start text-xs sm:text-sm rounded-xl border whitespace-nowrap shrink-0 transition-all cursor-pointer active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                  isActive
                    ? 'bg-[#2563EB] text-white border-[#2563EB] font-semibold shadow-xs'
                    : 'bg-white text-[#172033] border-[#E5EAF2] hover:border-[#2563EB]/40 font-medium'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-[#2563EB]'}`}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Desktop Sidebar Navigation */}
        <aside className="hidden lg:block w-64 shrink-0 rounded-2xl bg-white border border-[#E5EAF2] shadow-xs p-4 space-y-2 sticky top-24">
          <p className="px-3 pt-1 pb-2 text-xs font-semibold text-[#64748B]">
            {isEnglish ? 'Navigation' : 'नेभिगेसन'}
          </p>
          <nav aria-label={t('dashboard.sidebarAria')} className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangeTab(item.id)}
                  className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 min-h-[44px] text-sm rounded-xl transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] ${
                    isActive
                      ? 'bg-[#2563EB] text-white font-semibold'
                      : 'text-[#172033] hover:bg-[#F7F9FC] hover:text-[#2563EB] border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#F4A62A]' : 'text-[#2563EB]'}`}
                      aria-hidden="true"
                    />
                    <span className="truncate py-0.5">{item.label}</span>
                  </span>
                </button>
              );
            })}
          </nav>

          <div className="pt-3 mt-3 border-t border-[#E5EAF2] space-y-1">
            <button
              type="button"
              onClick={() => onNavigateHome('courses')}
              className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 min-h-[44px] text-sm text-[#172033] hover:bg-[#F7F9FC] hover:text-[#2563EB] rounded-xl transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <BookOpen className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />
                <span>{t('nav.courses')}</span>
              </span>
            </button>
            {isVerifiedSignedIn && (
              <button
                type="button"
                onClick={() => void signOutUser()}
                disabled={authBusy}
                className="w-full flex items-center gap-2.5 px-3.5 py-2.5 min-h-[44px] text-sm text-[#172033] hover:bg-[#F7F9FC] hover:text-[#DC2626] rounded-xl transition-colors cursor-pointer disabled:opacity-60"
              >
                <LogOut className="w-4 h-4 text-[#64748B] shrink-0" aria-hidden="true" />
                <span>{t('nav.logout')}</span>
              </button>
            )}
          </div>
        </aside>

        {/* Main Workspace Content */}
        <div className="flex-1 min-w-0 w-full space-y-8">
          {/* Cloud-only tab guard for Guest */}
          {isCloudOnlyTabLocked && (
            <div className="rounded-2xl bg-white border border-[#E5EAF2] shadow-xs p-8 text-center space-y-5">
              <div className="w-12 h-12 rounded-xl bg-[#EFF6FF] border border-[#2563EB]/25 flex items-center justify-center mx-auto">
                <UserIcon className="w-6 h-6 text-[#2563EB]" aria-hidden="true" />
              </div>
              <div className="space-y-2 max-w-md mx-auto">
                <h2 className="font-display text-xl font-bold text-[#172033]">
                  {t('dashboard.authRequiredTitle')}
                </h2>
                <p className="text-sm text-[#64748B] leading-relaxed">
                  {t('dashboard.authRequiredDesc')}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  disabled={authBusy || !onlineState.isOnline}
                  className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl cursor-pointer disabled:opacity-60"
                >
                  <LogIn className="w-4 h-4" aria-hidden="true" />
                  <span>{t('nav.loginWithGoogle')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeTab('overview')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium text-[#172033] bg-[#F7F9FC] hover:bg-[#F1F5FB] border border-[#E5EAF2] rounded-xl cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                  <span>{t('dashboard.backToOverview')}</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-8">
              {/* Honest Local Storage & Offline Bar */}
              <div className="rounded-2xl bg-white border border-[#E5EAF2] shadow-xs px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <NetworkStatusBadge onlineState={onlineState} />
                  <SyncStatusIndicator
                    snapshot={syncSnapshot}
                    isSignedIn={isVerifiedSignedIn}
                  />
                </div>
                <p className="inline-flex items-center gap-1.5 text-xs text-[#64748B]">
                  <Database className="w-3.5 h-3.5 text-[#2563EB] shrink-0" aria-hidden="true" />
                  <span>
                    मोड्युल प्रगति स्थानीय IndexedDB मा सुरक्षित छ · Cloud Sync हाल निष्क्रिय (Local-Only)
                  </span>
                </p>
              </div>

              {/* KPI Summary Grid (Strictly Rule-Driven: /17 modules, /85 stages) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="p-5 rounded-2xl bg-white border border-[#E5EAF2] shadow-xs space-y-1.5">
                  <p className="text-xs font-medium text-[#64748B]">पूरा भएका मोड्युल</p>
                  <p className="font-display text-2xl font-bold text-[#172033] tabular-nums">
                    {metrics.completedModulesCount}/{metrics.totalModules}
                  </p>
                  <p className="text-xs font-semibold text-[#2563EB] tabular-nums">
                    {metrics.inProgressModulesCount} प्रक्रियामा · {metrics.completedLevelsCount}/
                    {metrics.totalLevels} तह सम्पन्न
                  </p>
                </div>

                <div className="p-5 rounded-2xl bg-white border border-[#E5EAF2] shadow-xs space-y-1.5">
                  <p className="text-xs font-medium text-[#64748B]">पूरा भएका चरण एकाइ</p>
                  <p className="font-display text-2xl font-bold text-[#172033] tabular-nums">
                    {metrics.completedStagesCount}/{metrics.totalStages}
                  </p>
                  <p className="text-xs text-[#64748B]">Learn → Watch → Practice → Test → Apply</p>
                </div>

                <div className="p-5 rounded-2xl bg-white border border-[#E5EAF2] shadow-xs space-y-1.5">
                  <p className="text-xs font-medium text-[#64748B]">समग्र सिकाइ प्रगति</p>
                  <p className="font-display text-2xl font-bold text-[#172033] tabular-nums">
                    {metrics.overallProgressPercent}%
                  </p>
                  <div className="h-2 w-full rounded-full bg-[#E5EAF2] overflow-hidden">
                    <div
                      className="h-full bg-[#0EA5E9] transition-all duration-300"
                      style={{ width: `${metrics.overallProgressPercent}%` }}
                    />
                  </div>
                </div>

                {isVerifiedSignedIn ? (
                  <div className="p-5 rounded-2xl bg-white border border-[#E5EAF2] shadow-xs space-y-1.5">
                    <p className="text-xs font-medium text-[#64748B]">तालिम अनुरोधहरू</p>
                    <p className="font-display text-2xl font-bold text-[#172033] tabular-nums">
                      {inquiries.length}
                    </p>
                    <button
                      type="button"
                      onClick={() => onChangeTab('inquiries')}
                      className="text-xs font-semibold text-[#2563EB] hover:text-[#172033] underline cursor-pointer"
                    >
                      विवरण हेर्नुहोस्
                    </button>
                  </div>
                ) : (
                  <div className="p-5 rounded-2xl bg-white border border-[#E5EAF2] shadow-xs space-y-1.5">
                    <p className="text-xs font-medium text-[#64748B]">भण्डारण अवस्था</p>
                    <p className="font-display text-lg font-bold text-[#172033]">
                      स्थानीय IndexedDB
                    </p>
                    <p className="text-xs text-[#64748B]">
                      {metrics.hasAnyProgress ? 'अतिथि प्रगति सुरक्षित छ' : 'सुरु गर्न तयार'}
                    </p>
                  </div>
                )}
              </div>

              {/* Global Continue Learning Hero Card */}
              {continueTarget.kind === 'all_completed' ? (
                <div className="rounded-2xl bg-[#F0FDF4] border border-[#15803D]/35 shadow-xs p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                  <div className="space-y-2 max-w-2xl">
                    <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#15803D]">
                      <Award className="w-4 h-4" aria-hidden="true" />
                      <span>सबै तह सम्पन्न · १७/१७ मोड्युल · ८५/८५ चरण (१००%)</span>
                    </div>
                    <h2 className="font-display text-2xl font-bold text-[#172033]">
                      हार्दिक बधाई छ! सबै सिकाइ तह पूरा गर्नुभयो
                    </h2>
                    <p className="text-sm text-[#172033] leading-relaxed">
                      Basic, Intermediate र Advanced (Teacher AI Assistant Capstone सहित) सबै १७ मोड्युल सफलतापूर्वक पूरा भएका छन्। चाहनुहुन्छ भने कुनै पनि पाठ पुनः समीक्षा गर्न सक्नुहुन्छ।
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onOpenCoursePlayer(
                          continueTarget.levelId,
                          continueTarget.lessonId,
                          continueTarget.stageId
                        )
                      }
                      className="inline-flex items-center gap-2 px-5 py-3 min-h-[44px] text-sm font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <PlayCircle className="w-4 h-4" aria-hidden="true" />
                      <span>पाठ समीक्षा गर्नुहोस्</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl bg-[#2563EB] text-white shadow-sm p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                  <div className="space-y-2 max-w-2xl">
                    <p className="text-xs font-semibold text-[#F4A62A] tabular-nums">
                      {continueTarget.kind === 'resume'
                        ? 'अन्तिम पटक छोडेको स्थान (Continue Learning)'
                        : metrics.hasAnyProgress
                          ? 'अर्को बाँकी चरण (Next Recommended Step)'
                          : 'नयाँ सिकाइ यात्रा सुरु गर्नुहोस् (Start Learning)'}
                    </p>
                    <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                      {continueTarget.levelCode} · मोड्युल ०{continueTarget.moduleIndex + 1}:{' '}
                      {continueTarget.moduleTitle}
                    </h2>
                    <p className="text-sm text-slate-200 leading-relaxed">
                      पाठ: <span className="font-medium text-white">{continueTarget.lessonTitle}</span>{' '}
                      <span aria-hidden="true">·</span>{' '}
                      चरण:{' '}
                      <span className="font-semibold text-[#F4A62A]">
                        {continueTarget.stageEnglishLabel} ({continueTarget.stageNepaliLabel})
                      </span>
                    </p>
                    {!metrics.hasAnyProgress && (
                      <p className="text-xs text-slate-300">
                        अहिलेसम्म कुनै चरण पूरा भएको छैन — Basic तहको मोड्युल ०१ (Learn चरण) बाट सुरु गर्नुहोस्।
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onOpenCoursePlayer(
                          continueTarget.levelId,
                          continueTarget.lessonId,
                          continueTarget.stageId
                        )
                      }
                      className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] text-sm font-semibold text-[#172033] bg-[#F4A62A] hover:bg-[#E5981D] rounded-xl shadow-xs transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4A62A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#142B4A]"
                    >
                      <PlayCircle className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {continueTarget.kind === 'resume'
                          ? 'Continue Learning · जारी राख्नुहोस्'
                          : metrics.hasAnyProgress
                            ? 'अर्को चरण खोल्नुहोस्'
                            : 'Basic मोड्युल ०१ सुरु गर्नुहोस्'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeTab('learning')}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-3 min-h-[44px] text-sm font-medium text-white bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4A62A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#142B4A]"
                    >
                      <span>सबै १७ मोड्युल</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}

              {/* Active Level Spotlight */}
              <div className="rounded-2xl bg-white border border-[#2563EB]/35 shadow-xs p-6 sm:p-8 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-2 max-w-2xl">
                    <p className="text-xs font-semibold text-[#2563EB] tabular-nums">
                      तह फोकस · {spotlightLevelObj.code} ·{' '}
                      {LEVEL_STATUS_LABELS[spotlightLevelSummary.levelStatus].badgeText}
                    </p>
                    <h2 className="font-display text-2xl font-semibold text-[#172033]">
                      {spotlightLevelObj.englishTitle}
                    </h2>
                    <p className="text-sm font-semibold text-[#2563EB]">
                      {spotlightLevelObj.nepaliTitle}
                    </p>
                    {spotlightLevelObj.audienceNote && (
                      <div className="inline-flex items-start gap-2 text-xs font-medium text-[#172033] bg-[#EFF6FF] border border-[#2563EB]/25 rounded-lg px-3 py-1.5 pt-1">
                        <GraduationCap
                          className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>{spotlightLevelObj.audienceNote}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onOpenCoursePlayer(
                          spotlightContinueTarget.levelId,
                          spotlightContinueTarget.lessonId,
                          spotlightContinueTarget.stageId
                        )
                      }
                      className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] text-sm font-semibold text-[#172033] bg-[#F4A62A] hover:bg-[#E5981D] rounded-xl shadow-xs transition-colors sm:whitespace-nowrap shrink-0 cursor-pointer leading-snug"
                    >
                      <PlayCircle className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {spotlightContinueTarget.kind === 'level_completed'
                          ? 'सामग्री समीक्षा गर्नुहोस्'
                          : spotlightContinueTarget.kind === 'resume'
                            ? `जारी राख्नुहोस् (मोड्युल ०${spotlightContinueTarget.moduleIndex + 1})`
                            : 'कोर्स प्लेयर खोल्नुहोस्'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenPractice(spotlightLevelObj.id)}
                      className="inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[44px] text-sm font-medium text-[#172033] bg-[#F7F9FC] hover:bg-[#F1F5FB] border border-[#E5EAF2] rounded-xl transition-colors sm:whitespace-nowrap shrink-0 cursor-pointer leading-snug"
                    >
                      <span>अभ्यास प्रयोगशाला</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectLevel(spotlightLevelObj.id)}
                      className="inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[44px] text-sm font-medium text-[#64748B] hover:text-[#172033] bg-white hover:bg-[#F7F9FC] border border-[#E5EAF2] rounded-xl transition-colors sm:whitespace-nowrap shrink-0 cursor-pointer leading-snug"
                    >
                      <span>तह सारांश</span>
                      <ArrowRight className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="space-y-2 pt-3 border-t border-[#E5EAF2]">
                  <div className="flex items-center justify-between text-xs font-medium text-[#172033] tabular-nums">
                    <span>
                      प्रगति: {spotlightLevelSummary.completedModulesCount}/
                      {spotlightLevelSummary.totalModules} मोड्युल पूरा ·{' '}
                      {spotlightLevelSummary.completedStagesCount}/
                      {spotlightLevelSummary.totalStages} चरण एकाइ
                    </span>
                    <span className="text-[#2563EB] font-semibold">
                      {spotlightLevelSummary.progressPercent}%
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#E5EAF2] overflow-hidden">
                    <div
                      className="h-full bg-[#0EA5E9] transition-all duration-300"
                      style={{ width: `${spotlightLevelSummary.progressPercent}%` }}
                    />
                  </div>
                </div>

                <LevelModulesProgressList
                  level={spotlightLevelObj}
                  levelSummary={spotlightLevelSummary}
                  levelResume={levelResumes[spotlightLevelObj.id]}
                  expanded={spotlightModulesExpanded}
                  onToggleExpand={() => setSpotlightModulesExpanded((prev) => !prev)}
                  onOpenModule={(lvlId, lessonId, stageId) =>
                    onOpenCoursePlayer(lvlId, lessonId, stageId)
                  }
                />
              </div>

              {/* Quick Preview of All 3 Levels */}
              <div className="rounded-2xl bg-white border border-[#E5EAF2] shadow-xs p-6 sm:p-8 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-xl font-semibold text-[#172033]">
                      सबै ३ सिकाइ तहको संक्षिप्त अवस्था
                    </h2>
                    <p className="text-xs sm:text-sm text-[#64748B]">
                      Basic (२० चरण), Intermediate (२५ चरण) र Advanced (४० चरण) को यथार्थ प्रगति
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onChangeTab('learning')}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2563EB] hover:text-[#172033] cursor-pointer"
                  >
                    <span>सबै मोड्युल विवरण हेर्नुहोस्</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="divide-y divide-[#E5EAF2]">
                  {levels.map((level) => {
                    const lvlSummary = platformSummary.levels[level.id];
                    const lvlTarget = resolveLevelContinueTarget({
                      levelSummary: lvlSummary,
                      levelResume: levelResumes[level.id],
                    });
                    const statusText = LEVEL_STATUS_LABELS[lvlSummary.levelStatus].nepali;

                    return (
                      <div
                        key={level.id}
                        className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] tabular-nums">
                            <span className="text-[#2563EB] font-semibold">{level.code}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-[#172033]">{statusText}</span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {lvlSummary.completedModulesCount}/{lvlSummary.totalModules} मोड्युल
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {lvlSummary.completedStagesCount}/{lvlSummary.totalStages} चरण (
                              {lvlSummary.progressPercent}%)
                            </span>
                          </div>
                          <p className="font-display text-base font-semibold text-[#172033]">
                            {level.englishTitle}
                          </p>
                          <p className="text-xs text-[#64748B]">{level.nepaliTitle}</p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              onOpenCoursePlayer(
                                lvlTarget.levelId,
                                lvlTarget.lessonId,
                                lvlTarget.stageId
                              )
                            }
                            className="inline-flex items-center gap-2 px-4 py-2 min-h-[44px] text-xs sm:text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <PlayCircle className="w-3.5 h-3.5 text-[#F4A62A]" aria-hidden="true" />
                            <span>
                              {lvlTarget.kind === 'level_completed'
                                ? 'समीक्षा गर्नुहोस्'
                                : lvlTarget.kind === 'resume'
                                  ? 'जारी राख्नुहोस्'
                                  : 'कोर्स खोल्नुहोस्'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onSelectLevel(level.id)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] text-xs font-medium text-[#172033] hover:bg-[#F7F9FC] bg-white border border-[#E5EAF2] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <span>सारांश</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: MY LEARNING & RULE-DRIVEN MODULE PROGRESS */}
          {activeTab === 'learning' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-[#2563EB]">
                    सिकाइ प्रगति विवरण (८५ चरण एकाइ · १७ मोड्युल)
                  </p>
                  <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#172033]">
                    मेरो सिकाइ (My Learning)
                  </h2>
                  <p className="text-sm text-[#64748B]">
                    प्रत्येक मोड्युलका Learn → Watch → Practice → Test → Apply चरण Course Player र Practice/Quiz बाट पूरा हुँदा यहाँ स्वचालित रूपमा गणना हुन्छ।
                  </p>
                  <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-1.5">
                    <NetworkStatusBadge onlineState={onlineState} />
                    <SyncStatusIndicator
                      snapshot={syncSnapshot}
                      isSignedIn={isVerifiedSignedIn}
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateHome('courses')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium text-[#172033] bg-white hover:bg-[#F1F5FB] border border-[#E5EAF2] rounded-xl transition-colors sm:whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>कोर्स विवरण पृष्ठमा जानुहोस्</span>
                </button>
              </div>

              {learningFeedback && (
                <div
                  role="status"
                  className="p-3.5 rounded-xl bg-[#F0FDF4] border border-[#15803D]/35 text-sm font-medium text-[#15803D] flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{learningFeedback}</span>
                </div>
              )}
              {learningError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#DC2626]/35 text-sm font-medium text-[#DC2626]"
                >
                  {learningError}
                </div>
              )}

              <div className="space-y-6">
                {levels.map((level) => {
                  const enrollment = enrollments[level.id];
                  const lvlSummary = platformSummary.levels[level.id];
                  const lvlTarget = resolveLevelContinueTarget({
                    levelSummary: lvlSummary,
                    levelResume: levelResumes[level.id],
                  });
                  const isCompleted = lvlSummary.levelStatus === 'completed';
                  const statusLabel = LEVEL_STATUS_LABELS[lvlSummary.levelStatus].badgeText;
                  const legacySteps = lvlSummary.legacyEnrollment.legacyCompletedSteps;

                  return (
                    <article
                      key={level.id}
                      className={`rounded-2xl border bg-white shadow-xs p-6 sm:p-8 space-y-6 ${
                        level.id === 'advanced' ? 'border-[#2563EB]/40' : 'border-[#E5EAF2]'
                      }`}
                    >
                      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                        <div className="space-y-2 max-w-2xl">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] tabular-nums">
                            <span className="text-[#2563EB] font-semibold">{level.code}</span>
                            <span aria-hidden="true">·</span>
                            <span>{level.formatLabel}</span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                isCompleted
                                  ? 'text-[#15803D] font-semibold'
                                  : 'text-[#172033] font-medium'
                              }
                            >
                              {statusLabel}
                            </span>
                          </div>

                          <h3 className="font-display text-xl sm:text-2xl font-medium text-[#172033]">
                            {level.englishTitle}
                          </h3>
                          <p className="text-sm font-semibold text-[#2563EB]">
                            {level.nepaliTitle}
                          </p>

                          {level.audienceNote && (
                            <div className="inline-flex items-start gap-2 text-xs font-medium text-[#172033] bg-[#EFF6FF] border border-[#2563EB]/25 rounded-lg px-3 py-1.5 pt-1">
                              <GraduationCap
                                className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5"
                                aria-hidden="true"
                              />
                              <span>{level.audienceNote}</span>
                            </div>
                          )}

                          <p className="text-sm text-[#172033] leading-relaxed">
                            {level.shortDescription}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                          {isVerifiedSignedIn && !enrollment && (
                            <button
                              type="button"
                              onClick={() => void handleEnroll(level.id)}
                              disabled={learningBusyKey === `enroll-${level.id}`}
                              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-[#172033] bg-[#F4A62A] hover:bg-[#E5981D] rounded-xl transition-colors sm:whitespace-nowrap cursor-pointer disabled:opacity-60 leading-snug"
                            >
                              {learningBusyKey === `enroll-${level.id}`
                                ? 'सुरक्षित हुँदैछ...'
                                : 'भर्ना अभिलेख थप्नुहोस्'}
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() =>
                              onOpenCoursePlayer(
                                lvlTarget.levelId,
                                lvlTarget.lessonId,
                                lvlTarget.stageId
                              )
                            }
                            className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-semibold rounded-xl transition-colors sm:whitespace-nowrap cursor-pointer leading-snug ${
                              lvlTarget.kind === 'resume' || lvlSummary.completedStagesCount > 0
                                ? 'text-white bg-[#2563EB] hover:bg-[#1D4ED8]'
                                : 'text-[#172033] bg-[#F7F9FC] hover:bg-[#F1F5FB] border border-[#E5EAF2]'
                            }`}
                          >
                            <PlayCircle
                              className={`w-4 h-4 ${
                                lvlTarget.kind === 'resume' || lvlSummary.completedStagesCount > 0
                                  ? 'text-[#F4A62A]'
                                  : 'text-[#2563EB]'
                              }`}
                              aria-hidden="true"
                            />
                            <span>
                              {lvlTarget.kind === 'level_completed'
                                ? 'सामग्री समीक्षा गर्नुहोस्'
                                : lvlTarget.kind === 'resume'
                                  ? `Continue Learning (मोड्युल ०${lvlTarget.moduleIndex + 1} · ${lvlTarget.stageEnglishLabel})`
                                  : 'कोर्स प्लेयर खोल्नुहोस्'}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onOpenPractice(level.id)}
                            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[44px] text-xs sm:text-sm font-medium text-[#172033] bg-[#F7F9FC] hover:bg-[#F1F5FB] border border-[#E5EAF2] rounded-xl transition-colors sm:whitespace-nowrap cursor-pointer leading-snug"
                          >
                            <span>अभ्यास प्रयोगशाला</span>
                          </button>

                          {lvlSummary.totalModules > 0 &&
                            lvlSummary.completedModulesCount === lvlSummary.totalModules && (
                              <button
                                type="button"
                                onClick={() =>
                                  setCourseSharePayload(
                                    buildCourseCompleteSharePayload({
                                      levelId: level.id,
                                      levelLabel: level.englishTitle.split('–')[0].trim(),
                                      courseTitleEnglish: level.englishTitle,
                                      courseTitleNepali: level.nepaliTitle,
                                      completedModulesCount: lvlSummary.completedModulesCount,
                                      totalModules: lvlSummary.totalModules,
                                      topicTitles: level.modules.map((m) => m.title),
                                      artworkPath: level.imagePath,
                                      learnerName:
                                        profile?.displayName || user?.displayName || undefined,
                                    })
                                  )
                                }
                                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] text-xs sm:text-sm font-semibold text-[#15803D] bg-[#F0FDF4] hover:bg-[#DCFCE7] border border-[#15803D]/35 rounded-xl transition-colors sm:whitespace-nowrap cursor-pointer leading-snug"
                              >
                                <Share2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                                <span>कोर्स सेयर (Share)</span>
                              </button>
                            )}

                          <button
                            type="button"
                            onClick={() => onSelectLevel(level.id)}
                            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[44px] text-xs sm:text-sm font-medium text-[#64748B] hover:text-[#172033] bg-white hover:bg-[#F7F9FC] border border-[#E5EAF2] rounded-xl transition-colors sm:whitespace-nowrap cursor-pointer leading-snug"
                          >
                            <span>सारांश</span>
                            <ArrowRight className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      {/* Level Progress Bar */}
                      <div className="space-y-2 pt-3 border-t border-[#E5EAF2]">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-[#172033] tabular-nums">
                          <span>
                            प्रगति: {lvlSummary.completedModulesCount}/{lvlSummary.totalModules}{' '}
                            मोड्युल पूरा · {lvlSummary.completedStagesCount}/{lvlSummary.totalStages}{' '}
                            चरण एकाइ
                          </span>
                          <span className="text-[#2563EB] font-semibold">
                            {lvlSummary.progressPercent}%
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-[#E5EAF2] overflow-hidden">
                          <div
                            className="h-full bg-[#0EA5E9] transition-all duration-300"
                            style={{ width: `${lvlSummary.progressPercent}%` }}
                          />
                        </div>
                      </div>

                      {/* Expandable Rule-Driven Module Breakdown */}
                      <LevelModulesProgressList
                        level={level}
                        levelSummary={lvlSummary}
                        levelResume={levelResumes[level.id]}
                        expanded={Boolean(expandedLearningLevels[level.id])}
                        onToggleExpand={() => toggleLearningLevelExpanded(level.id)}
                        onOpenModule={(lvlId, lessonId, stageId) =>
                          onOpenCoursePlayer(lvlId, lessonId, stageId)
                        }
                      />

                      {/* Separate Legacy Cloud Enrollment Record (Read-Only, Excluded from Progress %) */}
                      {lvlSummary.legacyEnrollment.present && legacySteps.length > 0 && (
                        <div className="rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] px-4 py-2.5 text-xs text-[#64748B] flex flex-wrap items-center justify-between gap-2">
                          <span>
                            विरासत क्लाउड अभिलेख (Legacy Cloud Enrollment Steps):{' '}
                            <span className="font-medium text-[#172033]">
                              {legacySteps.join(', ')}
                            </span>
                          </span>
                          <span>मोड्युल प्रगति प्रतिशतमा गणना हुँदैन</span>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: STUDY NOTES (Signed-in Cloud Tab) */}
          {activeTab === 'notes' && isVerifiedSignedIn && (
            <div className="space-y-6">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-[#2563EB]">व्यक्तिगत सिकाइ अभिलेख</p>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#172033]">
                  अध्ययन नोट्स (Study Notes)
                </h2>
                <p className="text-sm text-[#64748B]">
                  प्रत्येक सिकाइ तहका लागि आफ्ना व्यक्तिगत नोट, प्रश्न वा सिकाइ लक्ष्य सुरक्षित
                  राख्नुहोस्। यी नोटहरू तपाईँको खातामा मात्र निजी रहन्छन्।
                </p>
              </div>

              <div className="rounded-2xl bg-white border border-[#E5EAF2] shadow-xs p-6 sm:p-8 space-y-6">
                {/* Level Selector Tabs */}
                <div className="flex flex-wrap items-center gap-2">
                  {levels.map((level) => {
                    const selected = notesLevel === level.id;
                    const existingNote = (enrollments[level.id]?.savedNotes ?? '').trim();
                    return (
                      <button
                        key={level.id}
                        type="button"
                        onClick={() => setNotesLevel(level.id)}
                        className={`px-4 py-2.5 min-h-[44px] text-sm font-medium rounded-xl border transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] ${
                          selected
                            ? 'bg-[#2563EB] text-white border-[#2563EB] font-semibold'
                            : 'bg-[#F7F9FC] text-[#172033] border-[#E5EAF2] hover:border-[#2563EB]/45'
                        }`}
                      >
                        {level.englishTitle.split('–')[0].trim()} · {existingNote ? 'नोट छ' : 'खाली'}
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="dashboard-study-notes"
                      className="text-sm font-semibold text-[#172033]"
                    >
                      {levels.find((l) => l.id === notesLevel)?.englishTitle} — अध्ययन नोट
                    </label>
                    <span className="text-xs text-[#64748B] tabular-nums">
                      {draftNotes.length}/{BLUEPRINT_LIMITS.SAVED_NOTES_MAX} अक्षर
                    </span>
                  </div>

                  <textarea
                    id="dashboard-study-notes"
                    rows={6}
                    disabled={!profile}
                    maxLength={BLUEPRINT_LIMITS.SAVED_NOTES_MAX}
                    value={draftNotes}
                    onChange={(e) => {
                      setDraftNotes(e.target.value);
                      setNotesSavedMsg(null);
                      setNotesErrorMsg(null);
                    }}
                    placeholder="यस तहमा सिकेका मुख्य बुँदा, अभ्यासका विचार वा कक्षाकोठामा प्रयोग गर्ने योजना लेख्नुहोस्..."
                    className="w-full px-4 py-3 text-base rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] text-[#172033] placeholder:text-[#64748B]/70 focus:outline-none focus:border-[#2563EB] focus-visible:ring-2 focus-visible:ring-[#2563EB] focus:bg-white leading-relaxed disabled:opacity-60"
                  />
                </div>

                {notesSavedMsg && (
                  <div
                    role="status"
                    className="flex items-center gap-2 text-sm font-medium text-[#15803D]"
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{notesSavedMsg}</span>
                  </div>
                )}

                {notesErrorMsg && (
                  <p role="alert" className="text-sm font-medium text-[#DC2626]">
                    {notesErrorMsg}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-[#64748B]">
                    {!profile
                      ? 'क्लाउड प्रोफाइल लोड भएपछि नोट सुरक्षित गर्न सकिन्छ।'
                      : hasUnsavedNoteChanges
                        ? 'परिवर्तन सुरक्षित गर्न बाँकी छ।'
                        : 'नोट हालको अवस्थासँग मिल्दो छ।'}
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleSaveNotes()}
                    disabled={!profile || notesSaving || !hasUnsavedNoteChanges}
                    className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
                  >
                    <Save className="w-4 h-4" aria-hidden="true" />
                    <span>{notesSaving ? 'सुरक्षित हुँदैछ...' : 'नोट सुरक्षित गर्नुहोस्'}</span>
                  </button>
                </div>

                {/* All Saved Notes Summary */}
                <div className="pt-6 border-t border-[#E5EAF2] space-y-4">
                  <h3 className="font-display text-sm font-semibold text-[#172033]">
                    तहअनुसार सुरक्षित नोटहरू
                  </h3>
                  <div className="divide-y divide-[#E5EAF2]">
                    {levels.map((level) => {
                      const saved = (enrollments[level.id]?.savedNotes ?? '').trim();
                      return (
                        <div
                          key={level.id}
                          className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                        >
                          <div className="space-y-1 min-w-0">
                            <p className="text-xs font-semibold text-[#2563EB]">
                              {level.englishTitle.split('–')[0].trim()} · {level.nepaliTitle}
                            </p>
                            <p className="text-sm text-[#172033] whitespace-pre-wrap break-words">
                              {saved || 'यस तहका लागि अहिलेसम्म कुनै नोट लेखिएको छैन।'}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setNotesLevel(level.id)}
                            className="inline-flex items-center min-h-[44px] px-2 text-xs font-semibold text-[#2563EB] hover:text-[#172033] underline shrink-0 self-start cursor-pointer"
                          >
                            {notesLevel === level.id ? 'खोलिएको छ' : 'सम्पादन गर्नुहोस्'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: TRAINING INQUIRIES (Signed-in Cloud Tab) */}
          {activeTab === 'inquiries' && isVerifiedSignedIn && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-[#2563EB]">पठाइएका प्रशिक्षण विवरण</p>
                  <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#172033]">
                    तालिम अनुरोधहरू (Training Inquiries)
                  </h2>
                  <p className="text-sm text-[#64748B]">
                    तपाईँले Sarbodaya Tech – Ai Sikau मा पठाउनुभएका व्यक्तिगत वा संस्थागत तालिम
                    अनुरोधहरूको अभिलेख।
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigateHome('contact')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-[#172033] bg-[#F4A62A] hover:bg-[#E5981D] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>नयाँ अनुरोध पठाउनुहोस्</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              {inquiries.length === 0 && profileError ? (
                <div
                  role="alert"
                  className="rounded-2xl bg-white border border-[#DC2626]/30 shadow-xs p-8 text-center space-y-4"
                >
                  <AlertTriangle className="w-8 h-8 text-[#DC2626] mx-auto" aria-hidden="true" />
                  <div className="space-y-1.5">
                    <h3 className="font-display text-lg font-medium text-[#172033]">
                      तालिम अनुरोध विवरण लोड गर्न सकिएन
                    </h3>
                    <p className="text-sm text-[#64748B] max-w-md mx-auto">
                      {profileError}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void retryLoadUserData()}
                    className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
                  >
                    <RefreshCw className="w-4 h-4" aria-hidden="true" />
                    <span>पुनः लोड गर्नुहोस्</span>
                  </button>
                </div>
              ) : inquiries.length === 0 ? (
                <div className="rounded-2xl bg-white border border-[#E5EAF2] shadow-xs p-8 sm:p-10 text-center space-y-4">
                  <Mail className="w-8 h-8 text-[#2563EB] mx-auto" aria-hidden="true" />
                  <div className="space-y-1.5">
                    <h3 className="font-display text-lg font-medium text-[#172033]">
                      अहिलेसम्म कुनै तालिम अनुरोध पठाइएको छैन
                    </h3>
                    <p className="text-sm text-[#64748B] max-w-md mx-auto">
                      यदि तपाईँ व्यक्तिगत सिकाइ, विद्यालय तालिम वा कार्यशालाबारे बुझ्न चाहनुहुन्छ
                      भने सम्पर्क फारममार्फत सन्देश पठाउन सक्नुहुन्छ।
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigateHome('contact')}
                    className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
                  >
                    <span>सम्पर्क फारम खोल्नुहोस्</span>
                  </button>
                </div>
              ) : (
                <div className="rounded-2xl bg-white border border-[#E5EAF2] shadow-xs divide-y divide-[#E5EAF2]">
                  {inquiries.map((inq) => {
                    const levelObj = levels.find((l) => l.id === inq.interestedLevel);
                    const groupObj = AUDIENCE_GROUPS.find((g) => g.id === inq.audienceRole);
                    return (
                      <article key={inq.id} className="p-6 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B] tabular-nums">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[#2563EB] font-semibold">
                              {levelObj?.englishTitle || inq.interestedLevel}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{groupObj?.nepaliName || inq.audienceRole}</span>
                            <span aria-hidden="true">·</span>
                            <span>{TRAINING_MODE_LABELS[inq.trainingMode] || inq.trainingMode}</span>
                          </div>
                          <span>पठाइएको मिति: {formatNepaliDate(inq.createdAt)}</span>
                        </div>
                        <p className="text-sm sm:text-base text-[#172033] leading-relaxed whitespace-pre-wrap break-words">
                          {inq.message}
                        </p>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 5: PROFILE (Signed-in Cloud Tab) */}
          {activeTab === 'profile' && isVerifiedSignedIn && user && (
            <div className="space-y-6">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-[#2563EB]">खाता तथा सिकाइ प्राथमिकता</p>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#172033]">
                  मेरो प्रोफाइल (Learner Profile)
                </h2>
                <p className="text-sm text-[#64748B]">
                  तपाईँको Google खातासँग जोडिएको Ai Sikau प्रोफाइल विवरण र सिकाइ प्राथमिकता।
                </p>
              </div>

              <div className="rounded-2xl bg-white border border-[#E5EAF2] shadow-xs p-6 sm:p-8 space-y-8">
                {/* Identity Summary */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-6 border-b border-[#E5EAF2]">
                  {photoUrl ? (
                    <img
                      src={photoUrl}
                      alt={`${displayName} को प्रोफाइल फोटो`}
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarFailed(true)}
                      className="w-16 h-16 rounded-full object-cover border-2 border-[#2563EB]/40 shrink-0 bg-[#F7F9FC]"
                    />
                  ) : (
                    <div
                      aria-hidden="true"
                      className="w-16 h-16 rounded-full bg-[#2563EB] text-white font-display font-bold text-xl flex items-center justify-center shrink-0"
                    >
                      {getInitials(displayName)}
                    </div>
                  )}

                  <div className="space-y-1 min-w-0">
                    <h3 className="font-display text-xl font-medium text-[#172033] truncate py-0.5">
                      {displayName}
                    </h3>
                    <p className="text-xs font-medium text-[#2563EB]">
                      Google प्रमाणित खाता · निजी सिकाइ अभिलेख
                    </p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#64748B] tabular-nums pt-1">
                      <span>खाता सिर्जना: {formatNepaliDate(profile?.createdAt)}</span>
                      <span aria-hidden="true">·</span>
                      <span>अन्तिम अद्यावधिक: {formatNepaliDate(profile?.updatedAt)}</span>
                    </div>
                  </div>
                </div>

                {/* Editable Existing Profile Preferences */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <label className="block space-y-2">
                    <span className="text-sm font-medium text-[#172033]">
                      तपाईँको सिकाइ समूह (Learner Group)
                    </span>
                    <select
                      value={activeGroupId}
                      disabled={prefSaving || !profile}
                      onChange={(e) =>
                        void handleUpdatePreferences({
                          learnerGroup: e.target.value as LearnerGroupId,
                        })
                      }
                      className="w-full px-3.5 py-2.5 min-h-[44px] text-base sm:text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] text-[#172033] focus:outline-none focus:border-[#2563EB] focus-visible:ring-2 focus-visible:ring-[#2563EB] focus:bg-white disabled:opacity-60"
                    >
                      {AUDIENCE_GROUPS.map((group) => (
                        <option key={group.id} value={group.id}>
                          {group.nepaliName} ({group.englishName})
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-2">
                    <span className="text-sm font-medium text-[#172033]">
                      सक्रिय सिकाइ तह (Active Level)
                    </span>
                    <select
                      value={spotlightLevelObj.id}
                      disabled={prefSaving || !profile}
                      onChange={(e) =>
                        void handleUpdatePreferences({
                          activeLevel: e.target.value as LevelId,
                        })
                      }
                      className="w-full px-3.5 py-2.5 min-h-[44px] text-base sm:text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] text-[#172033] focus:outline-none focus:border-[#2563EB] focus-visible:ring-2 focus-visible:ring-[#2563EB] focus:bg-white disabled:opacity-60"
                    >
                      {levels.map((lvl) => (
                        <option key={lvl.id} value={lvl.id}>
                          {lvl.englishTitle}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {prefMessage && (
                  <div
                    role="status"
                    className="flex items-center gap-2 text-sm font-medium text-[#15803D]"
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{prefMessage}</span>
                  </div>
                )}
                {prefError && (
                  <p role="alert" className="text-sm font-medium text-[#DC2626]">
                    {prefError}
                  </p>
                )}

                <div className="pt-6 border-t border-[#E5EAF2] space-y-3">
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold text-[#172033]">
                      {t('nav.workspaceAccessTitle')}
                    </h3>
                    <p className="text-xs text-[#64748B]">
                      {t('nav.workspaceAccessDesc')}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => onChangeTab('overview')}
                      className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                    >
                      <LayoutDashboard className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{t('nav.openDashboardOverview')}</span>
                    </button>
                    {isVerifiedSignedIn && isAdmin && onOpenAdminCms && (
                      <button
                        type="button"
                        onClick={onOpenAdminCms}
                        className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
                      >
                        <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>{t('nav.adminPanel')}</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="pt-4 border-t border-[#E5EAF2] space-y-3">
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold text-[#172033]">
                      एप इन्स्टल गर्नुहोस् (Install Ai Sikau)
                    </h3>
                    <p className="text-xs text-[#64748B]">
                      छिटो पहुँचका लागि Ai Sikau लाई आफ्नो मोबाइल वा कम्प्युटरको होम स्क्रिनमा थप्नुहोस्।
                    </p>
                  </div>
                  <div className="max-w-xs">
                    <PWAInstallButton fullWidth />
                  </div>
                </div>

                <div className="pt-4 border-t border-[#E5EAF2] flex flex-wrap items-center justify-between gap-4">
                  <p className="text-xs text-[#64748B]">
                    सत्र सुरक्षित रूपमा समाप्त गर्न लगआउट बटन प्रयोग गर्नुहोस्।
                  </p>
                  <button
                    type="button"
                    onClick={() => void signOutUser()}
                    disabled={authBusy}
                    className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-medium text-[#172033] bg-[#F7F9FC] hover:bg-[#F1F5FB] border border-[#E5EAF2] rounded-xl transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <LogOut className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                    <span>Google खाताबाट लगआउट</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
      {courseSharePayload && (
        <LessonShareModal
          isOpen={true}
          payload={courseSharePayload}
          onClose={() => setCourseSharePayload(null)}
        />
      )}
    </section>
  );
}
