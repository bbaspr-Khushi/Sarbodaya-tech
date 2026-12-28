import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Timestamp } from 'firebase/firestore';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  FileDown,
  GraduationCap,
  HelpCircle,
  History,
  Loader2,
  Lock,
  Phone,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  Square,
  Trophy,
  User,
  Users,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useCmsContent } from '../contexts/CmsContentContext';
import { useCertificateTemplateConfig } from '../lib/exam/certificateConfig';
import { COURSE_LEVELS, LevelId } from '../data/platformContent';
import { MasterExamQuestion } from '../data/masterExamData';
import { getCurriculumLevelMap } from '../lib/progress/curriculumMap';
import { localProgressRepository } from '../lib/progress/progressRepository';
import { PlatformProgressSummary } from '../lib/progress/progressEngine';
import {
  CarriedOverLevelScores,
  evaluateCourseRequirementsForLevel,
  findValidCertificateForLevel,
  getAttemptsForLevel,
  getBestAttemptForLevel,
  getCertificateLevelDisplayInfo,
  getIncludedLevelsForCertificateLevel,
  getQuestionsForCertificateLevel,
  getUnansweredQuestionNumbers,
  gradeLevelAssessment,
  isMasterQuestionAnswered,
  LevelAssessmentGradeResult,
  MASTER_EXAM_PASS_PERCENT,
  MasterExamAnswers,
  normalizeAndValidateNepalPhone,
  resolveCarriedOverScoresForLevel,
} from '../lib/exam/masterExamEngine';
import {
  adminSetCertificateStatus,
  buildCertificateVerificationUrl,
  checkUserAdminStatus,
  isPermissionDeniedFirestoreError,
  loadAdminWorkshopOverview,
  loadLearnerExamRecords,
  makeValidDocId,
  MasterExamAttemptRecord,
  saveMasterExamAttemptAndCertificate,
  syncLocalCertificateToFirestore,
  updateConfirmedDisplayName,
  WorkshopCertificateRecord,
} from '../lib/exam/workshopFirestore';
import {
  exportCertificateAsPng,
  exportCertificateAsPdf,
  safePrintCertificate,
} from '../lib/exam/certificateExporter';
import {
  CertificateEligibilityResult,
  evaluateCertificateEligibility,
} from '../lib/exam/certificateEligibility';
import { isWardCertificateVisibleToLearners } from '../lib/exam/regularCertificateEligibility';
import {
  getLocalCertificates,
  reconcileLocalCertificatesWithRemote,
  saveLocalCertificate,
} from '../lib/exam/localCertificateStore';
import { MunicipalCertificateCard } from './exam/MunicipalCertificateCard';
import { RegularLmsCertificateSection } from './exam/RegularLmsCertificateSection';
import {
  AdminCertificateTypeFilter,
  buildAdminAttemptsCsv,
  computeCertificateMetricsByType,
  filterAdminCertificates,
  getAdminCertificateTypeMeta,
} from '../lib/exam/adminCertificateUtils';
import { AiBrandMark } from './AiBrandMark';
import { LessonShareModal } from './course/LessonShareModal';
import {
  buildCertificateSharePayload,
  LessonSharePayload,
} from '../lib/lessonShareCard';
import { QuestionAnswerReviewList } from './exam/QuestionAnswerReviewList';

export interface WorkshopParticipantSessionState {
  uid: string;
  confirmedName: string;
  phoneInput: string;
  detailsConfirmed: boolean;
  nameEdited?: boolean;
  phoneEdited?: boolean;
  phonePrefillApplied?: boolean;
}

interface WorkshopMVPProps {
  initialLevel?: LevelId;
  onSelectedLevelChange?: (levelId: LevelId) => void;
  participantSession?: WorkshopParticipantSessionState | null;
  onParticipantSessionChange?: (session: WorkshopParticipantSessionState | null) => void;
  onBackToHome: () => void;
  onOpenCourse: (levelId: LevelId, returnFromAssessmentLevel?: LevelId) => void;
  onOpenQuiz: (levelId: LevelId, returnFromAssessmentLevel?: LevelId) => void;
  onOpenVerify: (certificateId?: string) => void;
  onExamActiveChange?: (active: boolean) => void;
  onOpenAdminCms?: () => void;
}

const LEVEL_ORDER: LevelId[] = ['basic', 'intermediate', 'advanced'];

function getQuestionTypeBadge(type: MasterExamQuestion['type']): {
  label: string;
  hint: string;
  badgeClass: string;
} {
  if (type === 'multiple_select') {
    return {
      label: 'बहु-छनोट (Multiple Select)',
      hint: 'एकभन्दा बढी सही उत्तर हुन सक्छन् — सबै सही विकल्प ठीकसँग छान्नुहोस् (आंशिक छनोटमा अङ्क मिल्दैन)।',
      badgeClass: 'bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A]',
    };
  }
  if (type === 'true_false') {
    return {
      label: 'सही / गलत (True / False)',
      hint: 'तथ्य सही हो वा गलत, दुईमध्ये एक विकल्प छान्नुहोस्।',
      badgeClass: 'bg-[#EFF6FF] text-[#1E3A8A] border border-[#BFDBFE]',
    };
  }
  return {
    label: 'एकल छनोट (Single Choice)',
    hint: 'सबैभन्दा उपयुक्त एउटा मात्र उत्तर छान्नुहोस्।',
    badgeClass: 'bg-[#EFF6FF] text-[#2563EB] border border-[#99F6E4]',
  };
}

function formatTimestampNepali(ts?: { toDate?: () => Date }): string {
  if (ts && typeof ts.toDate === 'function') {
    return ts.toDate().toLocaleDateString('ne-NP', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  }
  return new Date().toLocaleDateString('ne-NP', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export function WorkshopMVP({
  initialLevel = 'basic',
  onSelectedLevelChange,
  participantSession = null,
  onParticipantSessionChange,
  onBackToHome,
  onOpenCourse,
  onOpenQuiz,
  onOpenVerify,
  onExamActiveChange,
  onOpenAdminCms,
}: WorkshopMVPProps) {
  const { user, profile, enrollments, signInWithGoogle, signOutUser, authBusy } = useAuth();
  const { t, isEnglish } = useLanguage();
  const { siteSettings, siteSettingsStatus } = useCmsContent();
  const isVerifiedUser = Boolean(user && user.emailVerified);
  const certTemplate = useCertificateTemplateConfig();

  // Assessment level selection (Basic = 10, Intermediate = 20, Advanced/Master = 30)
  const [selectedLevel, setSelectedLevel] = useState<LevelId>(initialLevel);

  useEffect(() => {
    setSelectedLevel(initialLevel);
  }, [initialLevel]);

  const handleSelectAssessmentLevel = useCallback(
    (level: LevelId) => {
      setSelectedLevel(level);
      onSelectedLevelChange?.(level);
      setPortalReviewLevel(level);
      setExamStarted(false);
      setConfirmSubmitOpen(false);
      setExamError(null);
      setShowAnswerReview(false);
      setLatestResult(null);
    },
    [onSelectedLevelChange]
  );

  // Participant Certificate Info: Confirmed Full Name + Private Nepal Mobile Number
  const initialSessionMatchesUser = Boolean(
    user && user.emailVerified && participantSession && participantSession.uid === user.uid
  );
  const [confirmedName, setConfirmedName] = useState(() =>
    initialSessionMatchesUser ? participantSession?.confirmedName ?? '' : ''
  );
  const [phoneInput, setPhoneInput] = useState(() =>
    initialSessionMatchesUser ? participantSession?.phoneInput ?? '' : ''
  );
  const [detailsSavedNotice, setDetailsSavedNotice] = useState(() =>
    initialSessionMatchesUser ? Boolean(participantSession?.detailsConfirmed) : false
  );
  const [detailsSaving, setDetailsSaving] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const hasPrefilledPhoneUidRef = useRef<string | null>(
    initialSessionMatchesUser &&
      (participantSession?.phonePrefillApplied || participantSession?.phoneEdited)
      ? user?.uid ?? null
      : null
  );
  const hasUserEditedNameUidRef = useRef<string | null>(
    initialSessionMatchesUser && participantSession?.nameEdited ? user?.uid ?? null : null
  );
  const hasUserEditedPhoneUidRef = useRef<string | null>(
    initialSessionMatchesUser && participantSession?.phoneEdited ? user?.uid ?? null : null
  );

  // Firestore learner records (attempts + private certificates)
  const [myAttempts, setMyAttempts] = useState<MasterExamAttemptRecord[]>([]);
  const [myCertificates, setMyCertificates] = useState<WorkshopCertificateRecord[]>([]);
  const [cloudSyncedCertificateIds, setCloudSyncedCertificateIds] = useState<Set<string>>(
    () => new Set()
  );
  const [recordsLoading, setRecordsLoading] = useState(false);
  const [cloudNotice, setCloudNotice] = useState<string | null>(null);
  const [cloudSyncSuccessNotice, setCloudSyncSuccessNotice] = useState<string | null>(null);

  // Local IndexedDB platform progress (used for course readiness indicators)
  const [platformProgress, setPlatformProgress] = useState<PlatformProgressSummary | null>(null);

  useEffect(() => {
    let active = true;
    void localProgressRepository
      .loadPlatformProgress(isVerifiedUser ? user?.uid : null)
      .then((res) => {
        if (active) {
          setPlatformProgress(res.summary);
        }
      })
      .catch(() => {
        if (active) setPlatformProgress(null);
      });
    return () => {
      active = false;
    };
  }, [isVerifiedUser, user?.uid]);

  useEffect(() => {
    if (!user || !user.emailVerified) {
      hasPrefilledPhoneUidRef.current = null;
      hasUserEditedNameUidRef.current = null;
      hasUserEditedPhoneUidRef.current = null;
      setConfirmedName('');
      setPhoneInput('');
      setDetailsSavedNotice(false);
      return;
    }

    if (participantSession && participantSession.uid === user.uid) {
      if (participantSession.nameEdited) {
        hasUserEditedNameUidRef.current = user.uid;
      }
      if (participantSession.phoneEdited) {
        hasUserEditedPhoneUidRef.current = user.uid;
      }
      if (participantSession.phonePrefillApplied || participantSession.phoneEdited) {
        hasPrefilledPhoneUidRef.current = user.uid;
      }
      const nextName =
        participantSession.confirmedName ||
        (participantSession.nameEdited ? '' : profile?.displayName || user.displayName || '');
      setConfirmedName(nextName);
      setPhoneInput(participantSession.phoneInput);
      setDetailsSavedNotice(participantSession.detailsConfirmed);
      return;
    }

    if (hasUserEditedNameUidRef.current !== user.uid) {
      setConfirmedName(profile?.displayName || user.displayName || '');
    }
  }, [user, profile, participantSession]);

  // Pre-fill validated Nepal phone ONCE per user session from saved certificate if user has not edited/cleared it
  useEffect(() => {
    if (!user || !user.emailVerified || recordsLoading) return;
    if (hasPrefilledPhoneUidRef.current === user.uid) return;
    if (hasUserEditedPhoneUidRef.current === user.uid) return;
    if (
      participantSession &&
      participantSession.uid === user.uid &&
      (participantSession.phonePrefillApplied || participantSession.phoneEdited)
    ) {
      hasPrefilledPhoneUidRef.current = user.uid;
      return;
    }
    if (!phoneInput.trim() && myCertificates.length > 0) {
      const savedPhone = myCertificates.find((c) => Boolean(c.phoneNumber))?.phoneNumber;
      hasPrefilledPhoneUidRef.current = user.uid;
      if (savedPhone) {
        setPhoneInput(savedPhone);
        onParticipantSessionChange?.({
          uid: user.uid,
          confirmedName: confirmedName || profile?.displayName || user.displayName || '',
          phoneInput: savedPhone,
          detailsConfirmed: participantSession?.uid === user.uid ? participantSession.detailsConfirmed : false,
          nameEdited: hasUserEditedNameUidRef.current === user.uid,
          phoneEdited: false,
          phonePrefillApplied: true,
        });
      }
    }
  }, [
    user,
    recordsLoading,
    myCertificates,
    phoneInput,
    confirmedName,
    profile?.displayName,
    participantSession,
    onParticipantSessionChange,
  ]);

  // Admin/Trainer role verification strictly via Firestore /admins/{uid}
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminCheckError, setAdminCheckError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'learner' | 'admin'>('learner');

  const refreshLearnerAndAdminState = useCallback(async () => {
    if (!user || !user.emailVerified) {
      setMyAttempts([]);
      setMyCertificates([]);
      setCloudSyncedCertificateIds(new Set());
      setIsAdmin(false);
      setAdminCheckError(null);
      setCloudNotice(null);
      setCloudSyncSuccessNotice(null);
      setActiveTab('learner');
      return;
    }

    setRecordsLoading(true);
    setCloudNotice(null);
    setCloudSyncSuccessNotice(null);
    const [adminRes, historyRes] = await Promise.all([
      checkUserAdminStatus(user.uid, user.email, user.emailVerified),
      loadLearnerExamRecords(user.uid).catch((err) => ({ error: err })),
    ]);

    setIsAdmin(adminRes.isAdmin);
    if (!adminRes.isAdmin) {
      setActiveTab('learner');
    }
    if (adminRes.errorReason === 'permission_denied') {
      setAdminCheckError(
        'प्रशिक्षक अनुमति जाँच गर्न सकिएन (नयाँ Firestore Security Rules डिप्लोय हुन बाँकी हुन सक्छ)।'
      );
    } else {
      setAdminCheckError(null);
    }

    if ('error' in historyRes) {
      if (isPermissionDeniedFirestoreError(historyRes.error)) {
        setCloudNotice(
          'अभिलेख लोड हुन सकेन: नयाँ परीक्षा तथा प्रमाणपत्र संग्रहका लागि Firestore Security Rules डिप्लोय आवश्यक छ।'
        );
      } else {
        setCloudNotice('तपाईँको पुराना परीक्षा अभिलेख लोड गर्न अस्थायी समस्या भयो।');
      }
      const localCerts = getLocalCertificates(user.uid);
      if (localCerts.length > 0) {
        setMyCertificates(localCerts);
      }
      setCloudSyncedCertificateIds(new Set());
    } else {
      setMyAttempts(historyRes.attempts);
      const syncedCloudIds = new Set(historyRes.certificates.map((c) => c.certificateId));
      let workingRemoteCerts = [...historyRes.certificates];
      const initialReconciliation = reconcileLocalCertificatesWithRemote(
        workingRemoteCerts,
        user.uid
      );

      const newlySyncedIds: string[] = [];
      const pendingSyncIds: string[] = [];
      let syncRulesDenied = false;

      if (initialReconciliation.unsyncedLocalCertificates.length > 0) {
        for (const localCert of initialReconciliation.unsyncedLocalCertificates) {
          try {
            const synced = await syncLocalCertificateToFirestore({
              uid: user.uid,
              localCert,
              remoteAttempts: historyRes.attempts,
              fallbackLearnerName: profile?.displayName || user.displayName || undefined,
            });
            if (synced) {
              syncedCloudIds.add(synced.certificateId);
              workingRemoteCerts = [
                synced,
                ...workingRemoteCerts.filter((c) => c.certificateId !== synced.certificateId),
              ];
              saveLocalCertificate(user.uid, synced);
              newlySyncedIds.push(synced.certificateId);
            } else {
              pendingSyncIds.push(localCert.certificateId);
            }
          } catch (syncErr) {
            if (isPermissionDeniedFirestoreError(syncErr)) {
              syncRulesDenied = true;
            }
            pendingSyncIds.push(localCert.certificateId);
          }
        }
      }

      const finalReconciled = reconcileLocalCertificatesWithRemote(workingRemoteCerts, user.uid);
      setCloudSyncedCertificateIds(syncedCloudIds);
      setMyCertificates(finalReconciled.merged);

      if (newlySyncedIds.length > 0) {
        setCloudSyncSuccessNotice(
          `प्रमाणपत्र (${newlySyncedIds.join(', ')}) सफलतापूर्वक अनलाइन प्रमाणीकरण प्रणालीमा दर्ता भयो। अब सार्वजनिक जाँचमा तुरुन्त देखिनेछ।`
        );
      }
      if (pendingSyncIds.length > 0) {
        setCloudNotice(
          syncRulesDenied
            ? `प्रमाणपत्र (${pendingSyncIds.join(', ')}) क्लाउडमा दर्ता गर्न Firestore अनुमति उपलब्ध भएन।`
            : `स्थानीय प्रमाणपत्र (${pendingSyncIds.join(', ')}) को अनलाइन परीक्षा अभिलेख नभेटिएकाले सार्वजनिक प्रमाणीकरणका लागि सम्बन्धित तहको परीक्षा पुनः बुझाउनुहोस्।`
        );
      }
    }
    setRecordsLoading(false);
  }, [user, profile?.displayName]);

  useEffect(() => {
    void refreshLearnerAndAdminState();
  }, [refreshLearnerAndAdminState]);

  // Active level assessment state
  const [examStarted, setExamStarted] = useState(false);

  useEffect(() => {
    onExamActiveChange?.(examStarted);
    return () => {
      onExamActiveChange?.(false);
    };
  }, [examStarted, onExamActiveChange]);

  const [activeExamLevel, setActiveExamLevel] = useState<LevelId>('basic');
  const [activeCarriedScores, setActiveCarriedScores] = useState<CarriedOverLevelScores>({});
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<MasterExamAnswers>({});
  const [examError, setExamError] = useState<string | null>(null);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [submittingExam, setSubmittingExam] = useState(false);
  const [latestResult, setLatestResult] = useState<{
    level: LevelId;
    grade: LevelAssessmentGradeResult;
    issuedNewCertificate: boolean;
    reusedExistingCertificate: boolean;
  } | null>(null);
  const [saveAttemptWarning, setSaveAttemptWarning] = useState<string | null>(null);
  const [showAnswerReview, setShowAnswerReview] = useState(false);
  const [portalReviewOpen, setPortalReviewOpen] = useState(false);
  const [portalReviewLevel, setPortalReviewLevel] = useState<LevelId>(initialLevel);
  const [expandedHistoryAttemptId, setExpandedHistoryAttemptId] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [downloadingFormat, setDownloadingFormat] = useState<'png' | 'pdf' | null>(null);
  const [downloadNotice, setDownloadNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const isDownloadingCert = downloadingFormat !== null;
  const [certSharePayload, setCertSharePayload] = useState<LessonSharePayload | null>(null);

  // Selected earned certificate to preview/print (never hidden when viewing other levels)
  const [selectedCertLevel, setSelectedCertLevel] = useState<LevelId>('basic');

  // Admin overview state (only loaded when isAdmin === true)
  const [adminAttempts, setAdminAttempts] = useState<MasterExamAttemptRecord[]>([]);
  const [adminCertificates, setAdminCertificates] = useState<WorkshopCertificateRecord[]>([]);
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminError, setAdminError] = useState<string | null>(null);
  const [adminSearch, setAdminSearch] = useState('');
  const [adminCertTypeFilter, setAdminCertTypeFilter] =
    useState<AdminCertificateTypeFilter>('all');

  const loadAdminData = useCallback(async () => {
    if (!isAdmin) return;
    setAdminLoading(true);
    setAdminError(null);
    try {
      const overview = await loadAdminWorkshopOverview();
      setAdminAttempts(overview.attempts);
      setAdminCertificates(overview.certificates);
    } catch (err) {
      if (isPermissionDeniedFirestoreError(err)) {
        setAdminError(
          'प्रशासकीय डेटा पहुँच अस्वीकृत भयो। कृपया /admins अनुमति र Firestore Rules जाँच गर्नुहोस्।'
        );
      } else {
        setAdminError('सहभागी परीक्षा अभिलेख लोड गर्न समस्या भयो।');
      }
    } finally {
      setAdminLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (activeTab === 'admin' && isAdmin) {
      void loadAdminData();
    }
  }, [activeTab, isAdmin, loadAdminData]);

  const wardCertificates = useMemo(
    () => myCertificates.filter((c) => c.certificateType !== 'AISIKAU_LMS'),
    [myCertificates]
  );

  const regularCertificates = useMemo(
    () => myCertificates.filter((c) => c.certificateType === 'AISIKAU_LMS'),
    [myCertificates]
  );

  // Earned valid Ward certificates per level (kept accessible at all times, untouched)
  const validCertificatesByLevel = useMemo(() => {
    return {
      basic: findValidCertificateForLevel(wardCertificates, 'basic'),
      intermediate: findValidCertificateForLevel(wardCertificates, 'intermediate'),
      advanced: findValidCertificateForLevel(wardCertificates, 'advanced'),
    };
  }, [wardCertificates]);

  const anyValidCertificate = useMemo(
    () =>
      validCertificatesByLevel.advanced ??
      validCertificatesByLevel.intermediate ??
      validCertificatesByLevel.basic ??
      null,
    [validCertificatesByLevel]
  );

  // Ensure selectedCertLevel always points to an earned valid certificate if one exists
  useEffect(() => {
    if (!validCertificatesByLevel[selectedCertLevel] && anyValidCertificate) {
      setSelectedCertLevel(anyValidCertificate.certificateLevel);
    }
  }, [selectedCertLevel, validCertificatesByLevel, anyValidCertificate]);

  const displayedCertificate = validCertificatesByLevel[selectedCertLevel] ?? anyValidCertificate;

  const getEligibilityForCertificate = useCallback(
    (cert?: WorkshopCertificateRecord | null): CertificateEligibilityResult => {
      const isIssued = Boolean(cert && cloudSyncedCertificateIds.has(cert.certificateId));
      const hasPassingAttempt = Boolean(
        cert &&
          (myAttempts.some((a) => a.passed && a.attemptId === cert.attemptId) ||
            (isIssued && cert.status === 'valid'))
      );

      return evaluateCertificateEligibility({
        siteSettings: siteSettingsStatus === 'loaded' ? siteSettings : null,
        availabilityStatus: siteSettingsStatus,
        isVerifiedUser,
        learnerEligible: Boolean(isVerifiedUser && hasPassingAttempt),
        isIssued,
        certificate: cert ?? null,
      });
    },
    [siteSettings, siteSettingsStatus, isVerifiedUser, myAttempts, cloudSyncedCertificateIds]
  );

  const activeCertEligibility = useMemo(
    () => getEligibilityForCertificate(displayedCertificate),
    [getEligibilityForCertificate, displayedCertificate]
  );

  const isWardCertificateVisible = isWardCertificateVisibleToLearners(
    siteSettingsStatus === 'loaded' ? siteSettings : null,
    siteSettingsStatus
  );

  const isRegularCertificateVisible =
    siteSettingsStatus === 'loaded'
      ? siteSettings.regularCertificateEnabled !== false
      : siteSettingsStatus === 'missing';

  // Guard browser Ctrl+P / Cmd+P print shortcut via stylesheet attribute (Ward Official rules untouched)
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const wardPrintAllowed = Boolean(
      isWardCertificateVisible && displayedCertificate && activeCertEligibility.allowed
    );
    if (wardPrintAllowed) {
      document.body.dataset.certPrintTarget = 'ward';
      document.body.dataset.certPrintAllowed = 'true';
    } else {
      const regularAllowed =
        siteSettingsStatus !== 'unavailable' &&
        siteSettingsStatus !== 'loading' &&
        (siteSettingsStatus === 'missing' || siteSettings.regularCertificateEnabled !== false) &&
        regularCertificates.some(
          (c) => c.status === 'valid' && cloudSyncedCertificateIds.has(c.certificateId)
        );
      if (regularAllowed) {
        document.body.dataset.certPrintTarget = 'regular';
        document.body.dataset.certPrintAllowed = 'true';
      } else {
        document.body.dataset.certPrintTarget = 'none';
        document.body.dataset.certPrintAllowed = 'false';
      }
    }
    return () => {
      document.body.dataset.certPrintAllowed = 'false';
      document.body.dataset.certPrintTarget = 'none';
    };
  }, [
    isWardCertificateVisible,
    displayedCertificate,
    activeCertEligibility.allowed,
    siteSettingsStatus,
    siteSettings.regularCertificateEnabled,
    regularCertificates,
    cloudSyncedCertificateIds,
  ]);

  // Questions for the currently active assessment session
  const activeQuestions = useMemo(
    () => getQuestionsForCertificateLevel(examStarted ? activeExamLevel : selectedLevel),
    [examStarted, activeExamLevel, selectedLevel]
  );
  const currentQuestion = activeQuestions[currentQuestionIndex];
  const activeCarriedLevelsSet = useMemo(() => {
    const set = new Set<LevelId>();
    if (examStarted) {
      if (typeof activeCarriedScores.basic === 'number') set.add('basic');
      if (typeof activeCarriedScores.intermediate === 'number') set.add('intermediate');
    }
    return set;
  }, [examStarted, activeCarriedScores]);

  const firstActiveQuestionIndex = useMemo(() => {
    if (!examStarted) return 0;
    const idx = activeQuestions.findIndex((q) => !activeCarriedLevelsSet.has(q.levelId));
    return idx >= 0 ? idx : 0;
  }, [examStarted, activeQuestions, activeCarriedLevelsSet]);

  const carriedCount = useMemo(
    () => activeQuestions.filter((q) => activeCarriedLevelsSet.has(q.levelId)).length,
    [activeQuestions, activeCarriedLevelsSet]
  );

  const newlyAnsweredCount = useMemo(
    () =>
      activeQuestions.filter(
        (q) => !activeCarriedLevelsSet.has(q.levelId) && isMasterQuestionAnswered(q, answers[q.id])
      ).length,
    [activeQuestions, activeCarriedLevelsSet, answers]
  );

  const answeredCount = carriedCount + newlyAnsweredCount;
  const isCurrentQuestionCarried = Boolean(
    currentQuestion && activeCarriedLevelsSet.has(currentQuestion.levelId)
  );

  const selectedLevelCarriedPreview = useMemo(
    () => resolveCarriedOverScoresForLevel(selectedLevel, myAttempts, validCertificatesByLevel),
    [selectedLevel, myAttempts, validCertificatesByLevel]
  );

  const selectedLevelMeta = useMemo(
    () => getCertificateLevelDisplayInfo(selectedLevel),
    [selectedLevel]
  );

  const selectedLevelBestAttempt = useMemo(
    () => getBestAttemptForLevel(myAttempts, selectedLevel),
    [myAttempts, selectedLevel]
  );

  const selectedLevelAttempts = useMemo(
    () => getAttemptsForLevel(myAttempts, selectedLevel),
    [myAttempts, selectedLevel]
  );

  const bestAttemptIdsSet = useMemo(() => {
    const ids = new Set<string>();
    for (const lvl of LEVEL_ORDER) {
      const best = getBestAttemptForLevel(myAttempts, lvl);
      if (best) ids.add(best.attemptId);
    }
    return ids;
  }, [myAttempts]);

  const validateParticipantDetails = (): {
    valid: boolean;
    trimmedName: string;
    normalizedPhone: string;
  } => {
    let ok = true;
    const trimmedName = confirmedName.trim();
    if (trimmedName.length < 2 || trimmedName.length > 80) {
      setNameError('कृपया प्रमाणपत्रका लागि २ देखि ८० अक्षरभित्रको मान्य पूरा नाम प्रविष्ट गर्नुहोस्।');
      ok = false;
    } else {
      setNameError(null);
    }

    const phoneRes = normalizeAndValidateNepalPhone(phoneInput);
    if (!phoneRes.valid) {
      setPhoneError(phoneRes.error);
      ok = false;
      return { valid: false, trimmedName, normalizedPhone: '' };
    }
    setPhoneError(null);
    return { valid: ok, trimmedName, normalizedPhone: phoneRes.normalized };
  };

  const handleSaveParticipantDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !user.emailVerified) return;
    setDetailsSavedNotice(false);
    const check = validateParticipantDetails();
    if (!check.valid) return;

    setDetailsSaving(true);
    try {
      await updateConfirmedDisplayName(user.uid, check.trimmedName);
      setConfirmedName(check.trimmedName);
      setPhoneInput(check.normalizedPhone);
      setDetailsSavedNotice(true);
      onParticipantSessionChange?.({
        uid: user.uid,
        confirmedName: check.trimmedName,
        phoneInput: check.normalizedPhone,
        detailsConfirmed: true,
        nameEdited: true,
        phoneEdited: true,
        phonePrefillApplied: true,
      });
    } catch {
      setConfirmedName(check.trimmedName);
      setPhoneInput(check.normalizedPhone);
      setDetailsSavedNotice(true);
      onParticipantSessionChange?.({
        uid: user.uid,
        confirmedName: check.trimmedName,
        phoneInput: check.normalizedPhone,
        detailsConfirmed: true,
        nameEdited: true,
        phoneEdited: true,
        phonePrefillApplied: true,
      });
    } finally {
      setDetailsSaving(false);
    }
  };

  const handleStartAssessment = (
    levelToStart: LevelId = selectedLevel,
    startFromNewQuestions: boolean = true
  ) => {
    if (!isVerifiedUser) {
      setExamError('कृपया पहिले प्रमाणित Google खाताबाट लगइन गर्नुहोस्।');
      return;
    }
    const check = validateParticipantDetails();
    if (!check.valid) {
      setExamError(
        'मूल्याङ्कन सुरु गर्नुअघि माथि खण्ड १ मा प्रमाणपत्रका लागि पूरा नाम र मान्य नेपाली मोबाइल नम्बर पुष्टि गर्नुहोस्।'
      );
      return;
    }
    const carried = resolveCarriedOverScoresForLevel(
      levelToStart,
      myAttempts,
      validCertificatesByLevel
    );
    setSelectedLevel(levelToStart);
    onSelectedLevelChange?.(levelToStart);
    setActiveExamLevel(levelToStart);
    setActiveCarriedScores(carried);
    setExamError(null);
    setConfirmSubmitOpen(false);
    setLatestResult(null);
    setSaveAttemptWarning(null);
    setShowAnswerReview(false);
    setPortalReviewOpen(false);
    setExpandedHistoryAttemptId(null);
    setAnswers({});

    // Start directly from the new level questions when advancing from previous level
    let startingIndex = 0;
    if (startFromNewQuestions) {
      if (levelToStart === 'intermediate') {
        startingIndex = 10; // Question 11 (Intermediate section)
      } else if (levelToStart === 'advanced') {
        startingIndex = 20; // Question 21 (Advanced section)
        if (typeof carried.basic === 'number' && typeof carried.intermediate !== 'number') {
          startingIndex = 10;
        }
      }
    }
    setCurrentQuestionIndex(startingIndex);
    setExamStarted(true);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleSelectSingleOrTrueFalse = (questionId: string, optionIndex: number) => {
    setExamError(null);
    setConfirmSubmitOpen(false);
    setAnswers((prev) => ({
      ...prev,
      [questionId]: [optionIndex],
    }));
  };

  const handleToggleMultiSelect = (questionId: string, optionIndex: number) => {
    setExamError(null);
    setConfirmSubmitOpen(false);
    setAnswers((prev) => {
      const current = prev[questionId] ?? [];
      const exists = current.includes(optionIndex);
      const next = exists
        ? current.filter((i) => i !== optionIndex)
        : [...current, optionIndex].sort((a, b) => a - b);
      return {
        ...prev,
        [questionId]: next,
      };
    });
  };

  const handleRequestSubmitConfirmation = () => {
    const missing = getUnansweredQuestionNumbers(activeQuestions, answers, activeCarriedLevelsSet);
    if (missing.length > 0) {
      const requiredActiveCount = activeQuestions.length - carriedCount;
      setExamError(
        carriedCount > 0
          ? `अन्तिम मूल्याङ्कन बुझाउनुअघि बाँकी ${requiredActiveCount} सक्रिय प्रश्नहरूको उत्तर दिनुहोस्। बाँकी प्रश्न नं: ${missing.slice(0, 8).join(', ')}${missing.length > 8 ? ` ... (जम्मा ${missing.length} बाँकी)` : ''}`
          : `अन्तिम मूल्याङ्कन बुझाउनुअघि सबै ${activeQuestions.length} प्रश्नहरूको उत्तर दिनुहोस्। बाँकी प्रश्न नं: ${missing.slice(0, 8).join(', ')}${missing.length > 8 ? ` ... (जम्मा ${missing.length} बाँकी)` : ''}`
      );
      setCurrentQuestionIndex(missing[0] - 1);
      setConfirmSubmitOpen(false);
      return;
    }
    setExamError(null);
    setConfirmSubmitOpen(true);
  };

  const handleConfirmFinalSubmit = async () => {
    if (!user || !user.emailVerified) return;
    const missing = getUnansweredQuestionNumbers(activeQuestions, answers, activeCarriedLevelsSet);
    if (missing.length > 0) {
      setConfirmSubmitOpen(false);
      setCurrentQuestionIndex(missing[0] - 1);
      return;
    }

    const phoneRes = normalizeAndValidateNepalPhone(phoneInput);
    if (!phoneRes.valid) {
      setPhoneError(phoneRes.error);
      setConfirmSubmitOpen(false);
      return;
    }

    setSubmittingExam(true);
    setSaveAttemptWarning(null);
    const grade = gradeLevelAssessment(activeExamLevel, answers, undefined, activeCarriedScores);
    const existingCertForLevel = validCertificatesByLevel[activeExamLevel];
    const existingCloudCertForLevel =
      existingCertForLevel && cloudSyncedCertificateIds.has(existingCertForLevel.certificateId)
        ? existingCertForLevel
        : null;
    let issuedNewCertificate = false;
    let reusedExistingCertificate = false;

    // IMMEDIATE LOCAL PERSISTENCE: If the learner met the 60% threshold, guarantee certificate is immediately saved and visible
    let localCert: WorkshopCertificateRecord | null = null;
    if (grade.passed) {
      if (existingCloudCertForLevel) {
        localCert = existingCloudCertForLevel;
        reusedExistingCertificate = true;
      } else if (existingCertForLevel) {
        // Reuse the existing un-synced certificate ID so cloud registration preserves the ID already shown to the learner
        localCert = {
          ...existingCertForLevel,
          learnerName: confirmedName.trim() || user.displayName || existingCertForLevel.learnerName,
          phoneNumber: phoneRes.normalized,
        };
        issuedNewCertificate = false;
      } else {
        const levelPrefix =
          activeExamLevel === 'basic' ? 'ASB' : activeExamLevel === 'intermediate' ? 'ASI' : 'ASW';
        const localCertId = makeValidDocId(levelPrefix, user.uid);
        localCert = {
          certificateId: localCertId,
          userId: user.uid,
          attemptId: makeValidDocId('ATT', user.uid),
          learnerName: confirmedName.trim() || user.displayName || 'Ai Sikau Learner',
          phoneNumber: phoneRes.normalized,
          certificateLevel: activeExamLevel,
          status: 'valid',
          issuedAt: Timestamp.now(),
        };
        issuedNewCertificate = true;
      }
      saveLocalCertificate(user.uid, localCert);
      setMyCertificates((prev) => {
        const filtered = prev.filter((c) => c.certificateId !== localCert!.certificateId);
        return [localCert!, ...filtered];
      });
      setSelectedCertLevel(activeExamLevel);
    }

    try {
      const res = await saveMasterExamAttemptAndCertificate({
        uid: user.uid,
        learnerName: confirmedName.trim() || user.displayName || 'Ai Sikau Learner',
        phoneNumber: phoneRes.normalized,
        assessmentLevel: activeExamLevel,
        grade,
        existingValidCertificate: existingCloudCertForLevel,
        preferredCertificateId: existingCloudCertForLevel ? undefined : localCert?.certificateId,
      });
      setMyAttempts((prev) => [res.attempt, ...prev]);
      issuedNewCertificate = res.issuedNewCertificate;
      reusedExistingCertificate = grade.passed && !res.issuedNewCertificate && Boolean(res.certificate);
      if (res.certificate) {
        saveLocalCertificate(user.uid, res.certificate);
        setCloudSyncedCertificateIds((prev) => {
          const next = new Set(prev);
          next.add(res.certificate!.certificateId);
          return next;
        });
        setMyCertificates((prev) => {
          const filtered = prev.filter(
            (c) =>
              c.certificateId !== res.certificate!.certificateId &&
              c.certificateId !== localCert?.certificateId
          );
          return [res.certificate!, ...filtered];
        });
        setSelectedCertLevel(res.certificate.certificateLevel);
      }
    } catch (err) {
      if (isPermissionDeniedFirestoreError(err)) {
        setSaveAttemptWarning(
          'तपाईँको परीक्षा प्रयास सुरक्षित हुन सकेन (Firestore अनुमति आवश्यक छ)। आधिकारिक प्रमाणपत्र जारी भएपछि मात्र डाउनलोड वा प्रिन्ट उपलब्ध हुनेछ।'
        );
      } else {
        setSaveAttemptWarning(
          'इन्टरनेट वा सर्भर समस्याका कारण प्रमाणपत्र अनलाइन दर्ता हुन सकेन। आधिकारिक रूपमा जारी र कार्यशाला सक्रिय भएपछि मात्र डाउनलोड वा प्रिन्ट गर्न सकिनेछ।'
        );
      }
    } finally {
      setLatestResult({
        level: activeExamLevel,
        grade,
        issuedNewCertificate,
        reusedExistingCertificate,
      });
      setSelectedLevel(activeExamLevel);
      onSelectedLevelChange?.(activeExamLevel);
      setExamStarted(false);
      setConfirmSubmitOpen(false);
      setSubmittingExam(false);
    }
  };

  const handleOpenCertificateSection = (level: LevelId) => {
    if (isWardCertificateVisible) {
      setSelectedCertLevel(level);
      if (typeof document !== 'undefined') {
        const el = document.getElementById('my-certificates-section');
        if (el) {
          el.scrollIntoView({ behavior: 'smooth' });
        }
      }
      return;
    }
    if (isRegularCertificateVisible && typeof document !== 'undefined') {
      const el = document.getElementById('regular-lms-certificate-section');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
      }
    }
  };

  const handleContinueToNextLevel = (nextLevel: LevelId) => {
    handleSelectAssessmentLevel(nextLevel);
    handleStartAssessment(nextLevel, true);
    if (typeof document !== 'undefined') {
      const el = document.getElementById('assessment-workspace-section');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
      }
    }
  };

  const handleDownloadCertificate = async (cert: WorkshopCertificateRecord) => {
    const eligibility = getEligibilityForCertificate(cert);
    if (!eligibility.allowed) {
      setDownloadNotice({
        type: 'error',
        text: isEnglish ? eligibility.reasonEn : eligibility.reasonNe,
      });
      return;
    }
    setDownloadingFormat('png');
    setDownloadNotice(null);
    try {
      const ok = await exportCertificateAsPng(cert, undefined, certTemplate, eligibility);
      if (ok) {
        setDownloadNotice({
          type: 'success',
          text: 'प्रमाणपत्र PNG फाइल सफलतापूर्वक डाउनलोड भयो!',
        });
      } else {
        setDownloadNotice({
          type: 'error',
          text: 'PNG डाउनलोड गर्न समस्या भयो, कृपया पुन: प्रयास गर्नुहोस्।',
        });
      }
    } catch {
      setDownloadNotice({
        type: 'error',
        text: 'PNG डाउनलोड गर्न समस्या भयो, कृपया पुन: प्रयास गर्नुहोस्।',
      });
    } finally {
      setDownloadingFormat(null);
      setTimeout(() => setDownloadNotice(null), 4500);
    }
  };

  const handleDownloadCertificatePdf = async (cert: WorkshopCertificateRecord) => {
    const eligibility = getEligibilityForCertificate(cert);
    if (!eligibility.allowed) {
      setDownloadNotice({
        type: 'error',
        text: isEnglish ? eligibility.reasonEn : eligibility.reasonNe,
      });
      return;
    }
    setDownloadingFormat('pdf');
    setDownloadNotice(null);
    try {
      const ok = await exportCertificateAsPdf(cert, undefined, certTemplate, eligibility);
      if (ok) {
        setDownloadNotice({
          type: 'success',
          text: 'प्रमाणपत्र A4 PDF फाइल सफलतापूर्वक डाउनलोड भयो!',
        });
      } else {
        setDownloadNotice({
          type: 'error',
          text: 'PDF तयार गर्न समस्या भयो। कृपया पुन: प्रयास गर्नुहोस् वा PNG डाउनलोड / प्रिन्ट विकल्प प्रयोग गर्नुहोस्।',
        });
      }
    } catch {
      setDownloadNotice({
        type: 'error',
        text: 'PDF तयार गर्न समस्या भयो। कृपया पुन: प्रयास गर्नुहोस् वा PNG डाउनलोड / प्रिन्ट विकल्प प्रयोग गर्नुहोस्।',
      });
    } finally {
      setDownloadingFormat(null);
      setTimeout(() => setDownloadNotice(null), 5000);
    }
  };

  const handleSafePrint = (cert: WorkshopCertificateRecord) => {
    const eligibility = getEligibilityForCertificate(cert);
    if (!eligibility.allowed) {
      setDownloadNotice({
        type: 'error',
        text: isEnglish ? eligibility.reasonEn : eligibility.reasonNe,
      });
      return;
    }
    if (typeof document !== 'undefined') {
      document.body.dataset.certPrintTarget = 'ward';
      document.body.dataset.certPrintAllowed = 'true';
    }
    const res = safePrintCertificate(eligibility);
    if (res.blocked) {
      setDownloadNotice({
        type: 'error',
        text: res.reason || (isEnglish ? eligibility.reasonEn : eligibility.reasonNe),
      });
      return;
    }
    if (res.fallbackNeeded) {
      void handleDownloadCertificate(cert);
    }
  };

  const handleOpenPortalQuestionReview = (levelToOpen: LevelId = selectedLevel) => {
    setPortalReviewLevel(levelToOpen);
    setPortalReviewOpen(true);
    if (typeof document !== 'undefined') {
      const el = document.getElementById('certificate-qa-review-section');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
      }
    }
  };

  const handleOpenCertificateShare = (
    targetLevel: LevelId,
    cert?: WorkshopCertificateRecord | null
  ) => {
    if (!isWardCertificateVisible) {
      return;
    }
    const eligibility = getEligibilityForCertificate(cert);
    if (!eligibility.allowed) {
      setDownloadNotice({
        type: 'error',
        text: isEnglish ? eligibility.reasonEn : eligibility.reasonNe,
      });
      return;
    }
    const certMeta = getCertificateLevelDisplayInfo(targetLevel);
    const certId = cert?.certificateId;
    setCertSharePayload(
      buildCertificateSharePayload({
        levelId: targetLevel,
        levelLabel: certMeta.englishLabel.split(' ')[0],
        certificateTitle: certMeta.courseTitleLabel,
        learnerName:
          cert?.learnerName || confirmedName.trim() || user?.displayName || undefined,
        certificateId: certId,
        isCloudVerified: certId ? cloudSyncedCertificateIds.has(certId) : false,
      })
    );
  };

  const handleCopyVerifyLink = async (certificateId: string) => {
    const url = buildCertificateVerificationUrl(certificateId);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleAdminToggleCertStatus = async (cert: WorkshopCertificateRecord) => {
    if (!isAdmin) return;
    const nextStatus = cert.status === 'valid' ? 'revoked' : 'valid';
    try {
      await adminSetCertificateStatus(cert.certificateId, nextStatus);
      setAdminCertificates((prev) =>
        prev.map((c) => (c.certificateId === cert.certificateId ? { ...c, status: nextStatus } : c))
      );
    } catch {
      setAdminError('प्रमाणपत्र स्थिति अद्यावधिक गर्न सकिएन।');
    }
  };

  const handleExportAdminCsv = () => {
    if (!isAdmin) return;
    const csvContent = buildAdminAttemptsCsv(
      adminAttempts,
      filteredAdminCertificates,
      adminCertTypeFilter
    );
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `aisikau-workshop-assessments-${adminCertTypeFilter}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const adminCertMetrics = useMemo(
    () => computeCertificateMetricsByType(adminCertificates),
    [adminCertificates]
  );

  const filteredAdminCertificates = useMemo(
    () =>
      filterAdminCertificates(adminCertificates, {
        search: adminSearch,
        typeFilter: adminCertTypeFilter,
      }),
    [adminCertificates, adminSearch, adminCertTypeFilter]
  );

  const filteredAdminAttempts = useMemo(() => {
    const q = adminSearch.trim().toLowerCase();
    if (!q) return adminAttempts;
    return adminAttempts.filter(
      (a) =>
        a.learnerName.toLowerCase().includes(q) ||
        a.attemptId.toLowerCase().includes(q) ||
        a.assessmentLevel.toLowerCase().includes(q)
    );
  }, [adminAttempts, adminSearch]);

  const resultMeta = latestResult ? getCertificateLevelDisplayInfo(latestResult.level) : null;
  const resultBestAttempt = latestResult
    ? getBestAttemptForLevel(myAttempts, latestResult.level)
    : null;
  const resultAttemptsCount = latestResult
    ? getAttemptsForLevel(myAttempts, latestResult.level).length
    : 0;
  const resultIncludedLevels = latestResult
    ? getIncludedLevelsForCertificateLevel(latestResult.level)
    : [];

  return (
    <div className="min-h-dvh-safe bg-[#F7F9FC] py-4 sm:py-8 px-3.5 sm:px-6 lg:px-8 text-[#172033]">
      <div className="max-w-5xl mx-auto space-y-5 sm:space-y-8">
        {isEnglish && (
          <div
            role="note"
            className="rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] px-4 py-2 text-xs sm:text-sm text-[#1E3A8A] print:hidden"
          >
            {t('common.contentInNepaliNote')}
          </div>
        )}
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-4 bg-white rounded-2xl border border-[#E5EAF2] p-3.5 sm:p-6 shadow-xs print:hidden">
          <button
            type="button"
            onClick={onBackToHome}
            className="inline-flex items-center gap-1.5 sm:gap-2 min-h-[44px] px-3 sm:px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#172033] bg-white hover:bg-[#F1F5FB] border border-[#E5EAF2] rounded-xl transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
            <span>{t('nav.home')}</span>
          </button>

          <div className="hidden sm:flex items-center gap-2 text-[#2563EB] text-sm font-bold">
            <GraduationCap className="w-5 h-5" aria-hidden="true" />
            <span>{t('workshop.title')}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenVerify(displayedCertificate?.certificateId)}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#172033] bg-[#F8FAFC] hover:bg-[#E5EAF2] border border-[#CBD5E1] rounded-xl transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
              <span>{t('footer.verifyCert')}</span>
            </button>

            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => setActiveTab('learner')}
                  className={`min-h-[44px] px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl transition-colors cursor-pointer ${
                    activeTab === 'learner'
                      ? 'bg-[#2563EB] text-white shadow-xs'
                      : 'bg-[#F7F9FC] text-[#172033] hover:bg-[#E5EAF2]'
                  }`}
                >
                  परीक्षा र सिकाइ
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('admin')}
                  className={`min-h-[44px] px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl transition-colors cursor-pointer ${
                    activeTab === 'admin'
                      ? 'bg-[#0284C7] text-white shadow-xs'
                      : 'bg-[#F7F9FC] text-[#172033] hover:bg-[#E5EAF2]'
                  }`}
                >
                  प्रशिक्षक / प्रशासक प्यानल
                </button>
              </>
            )}
          </div>
        </div>

        {activeTab === 'admin' ? (
          /* SECURE ADMIN / TRAINER VIEW — strictly gated on Firestore /admins/{uid} */
          <div className="bg-white rounded-2xl border border-[#E5EAF2] p-6 sm:p-8 shadow-xs space-y-6">
            {!isAdmin ? (
              <div className="max-w-md mx-auto py-12 text-center space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-[#FEF2F2] text-[#B91C1C] flex items-center justify-center mx-auto">
                  <Lock className="w-7 h-7" aria-hidden="true" />
                </div>
                <h2 className="font-display text-xl font-bold text-[#172033]">
                  प्रवेश अस्वीकृत (Authorized Trainer Only)
                </h2>
                <p className="text-sm text-[#475569]">
                  यो खण्ड केवल आधिकारिक रूपमा स्वीकृत प्रशिक्षक र प्रशासक (Firestore{' '}
                  <code className="text-xs">/admins</code> अनुमति प्राप्त) का लागि मात्र सीमित छ।
                </p>
                {adminCheckError && (
                  <p className="text-xs text-[#B45309] bg-[#FFFBEB] border border-[#FDE68A] p-3 rounded-xl">
                    {adminCheckError}
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-8">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5EAF2] pb-5">
                  <div>
                    <h2 className="font-display text-2xl font-bold text-[#172033] flex items-center gap-2">
                      <Users className="w-6 h-6 text-[#2563EB]" aria-hidden="true" />
                      <span>प्रशिक्षक / प्रशासक परीक्षा तथा प्रमाणपत्र अनुगमन</span>
                    </h2>
                    <p className="text-xs sm:text-sm text-[#475569] mt-1">
                      प्रत्येक तहका परीक्षा प्रयास, सर्वोत्कृष्ट नतिजा र निजी प्रमाणपत्र अभिलेख (नेपाल फोन नम्बर सहित) केवल अधिकृत प्रशिक्षकका लागि मात्र देखाइन्छ।
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {onOpenAdminCms && (
                      <button
                        type="button"
                        onClick={onOpenAdminCms}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white cursor-pointer shadow-xs"
                      >
                        <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                        <span>पूर्ण Admin CMS (Courses, Videos, Site)</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void loadAdminData()}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-2 rounded-xl border border-[#E5EAF2] text-[#172033] hover:bg-[#F8FAFC] cursor-pointer"
                    >
                      <RefreshCw className="w-4 h-4" aria-hidden="true" />
                      <span>ताजा पार्नुहोस्</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleExportAdminCsv}
                      disabled={adminAttempts.length === 0}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-2 rounded-xl border border-[#E5EAF2] text-[#172033] hover:bg-[#F8FAFC] cursor-pointer disabled:opacity-50"
                    >
                      <Download className="w-4 h-4" aria-hidden="true" />
                      <span>CSV निर्यात</span>
                    </button>
                  </div>
                </div>

                {adminError && (
                  <p
                    role="alert"
                    className="text-xs sm:text-sm text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] p-3.5 rounded-xl"
                  >
                    {adminError}
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-[#EFF6FF] border border-[#BFDBFE] p-5 rounded-2xl">
                    <div className="text-[#1E3A8A] text-xs font-semibold">कुल मूल्याङ्कन प्रयास</div>
                    <div className="text-3xl font-bold text-[#172033] mt-1">
                      {adminAttempts.length}
                    </div>
                    <p className="text-[11px] text-[#15803D] font-semibold mt-1">
                      उत्तीर्ण (≥६०%): {adminAttempts.filter((a) => a.passed).length}
                    </p>
                  </div>
                  <div className="bg-[#0D1B3E]/5 border border-[#0D1B3E]/20 p-5 rounded-2xl">
                    <div className="text-[#0D1B3E] text-xs font-semibold">
                      Regular LMS (AISIKAU_LMS)
                    </div>
                    <div className="text-3xl font-bold text-[#0D1B3E] mt-1 tabular-nums">
                      {adminCertMetrics.regular.total}
                    </div>
                    <p className="text-[11px] text-[#334155] mt-1 tabular-nums">
                      मान्य: <strong className="text-[#15803D]">{adminCertMetrics.regular.valid}</strong> · रद्द:{' '}
                      <strong className="text-[#B91C1C]">{adminCertMetrics.regular.revoked}</strong>
                    </p>
                  </div>
                  <div className="bg-[#EFF6FF] border border-[#BFDBFE] p-5 rounded-2xl">
                    <div className="text-[#1E3A8A] text-xs font-semibold">
                      Ward Official (ward_official)
                    </div>
                    <div className="text-3xl font-bold text-[#1E3A8A] mt-1 tabular-nums">
                      {adminCertMetrics.ward.total}
                    </div>
                    <p className="text-[11px] text-[#334155] mt-1 tabular-nums">
                      मान्य: <strong className="text-[#15803D]">{adminCertMetrics.ward.valid}</strong> · रद्द:{' '}
                      <strong className="text-[#B91C1C]">{adminCertMetrics.ward.revoked}</strong>
                    </p>
                  </div>
                  <div className="bg-[#F0FDF4] border border-[#BBF7D0] p-5 rounded-2xl">
                    <div className="text-[#15803D] text-xs font-semibold">कुल प्रमाणपत्र (All)</div>
                    <div className="text-3xl font-bold text-[#172033] mt-1 tabular-nums">
                      {adminCertMetrics.total}
                    </div>
                    <p className="text-[11px] text-[#334155] mt-1 tabular-nums">
                      मान्य: <strong className="text-[#15803D]">{adminCertMetrics.valid}</strong> · रद्द:{' '}
                      <strong className="text-[#B91C1C]">{adminCertMetrics.revoked}</strong>
                    </p>
                  </div>
                </div>

                {/* Admin Certificates Directory (with Private Nepal Phone Numbers & Type Separation) */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="text-base font-bold text-[#172033]">
                      जारी प्रमाणपत्र र सहभागी सम्पर्क सूची ({filteredAdminCertificates.length})
                    </h3>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label="Filter admin certificates by type"
                        value={adminCertTypeFilter}
                        onChange={(e) =>
                          setAdminCertTypeFilter(e.target.value as AdminCertificateTypeFilter)
                        }
                        className="min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded-xl border border-[#CBD5E1] bg-white text-[#172033]"
                      >
                        <option value="all">सबै प्रकार (All Types)</option>
                        <option value="AISIKAU_LMS">Regular LMS (AISIKAU_LMS)</option>
                        <option value="ward_official">Ward Official (ward_official)</option>
                      </select>
                    </div>
                  </div>
                  {adminLoading ? (
                    <div className="p-6 text-center text-sm text-[#475569]">अभिलेख लोड हुँदैछ...</div>
                  ) : filteredAdminCertificates.length === 0 ? (
                    <div className="p-6 text-center rounded-2xl border border-dashed border-[#CBD5E1] text-sm text-[#475569]">
                      चयन गरिएको फिल्टर अनुसार कुनै प्रमाणपत्र अभिलेख भेटिएन।
                    </div>
                  ) : (
                    <>
                      {/* Mobile card view */}
                      <div className="md:hidden space-y-3">
                        {filteredAdminCertificates.map((cert) => {
                          const lvlInfo = getCertificateLevelDisplayInfo(cert.certificateLevel);
                          const typeMeta = getAdminCertificateTypeMeta(
                            cert.certificateType,
                            cert.rawCertificateType
                          );
                          return (
                            <div
                              key={cert.certificateId}
                              className="p-4 rounded-xl border border-[#E5EAF2] bg-white space-y-2.5 text-xs"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="font-semibold text-sm text-[#172033] break-words">
                                    {cert.learnerName}
                                  </p>
                                  <p className="font-mono text-xs text-[#64748B] mt-0.5">
                                    {cert.phoneNumber || '—'}
                                  </p>
                                </div>
                                <span
                                  className={`shrink-0 px-2.5 py-1 rounded-full text-xs font-semibold ${
                                    cert.status === 'valid'
                                      ? 'bg-[#DCFCE7] text-[#15803D]'
                                      : 'bg-[#FEE2E2] text-[#B91C1C]'
                                  }`}
                                >
                                  {cert.status === 'valid' ? 'मान्य' : 'रद्द'}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                    typeMeta.normalizedType === 'AISIKAU_LMS'
                                      ? 'bg-[#0D1B3E] text-[#FDE68A]'
                                      : 'bg-[#DBEAFE] text-[#1E3A8A]'
                                  }`}
                                >
                                  {typeMeta.normalizedType}
                                </span>
                                {typeMeta.isLegacyAlias && (
                                  <span className="text-[10px] font-mono text-[#64748B]">
                                    (legacy: lms_regular)
                                  </span>
                                )}
                                <span className="text-xs font-semibold text-[#2563EB]">
                                  {lvlInfo.badgeText}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => onOpenVerify(cert.certificateId)}
                                className="inline-flex items-center min-h-[44px] font-mono text-xs text-[#2563EB] underline break-all text-left cursor-pointer"
                              >
                                {cert.certificateId}
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleAdminToggleCertStatus(cert)}
                                className={`w-full min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                                  cert.status === 'valid'
                                    ? 'border-red-200 text-red-700 hover:bg-red-50'
                                    : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                                }`}
                              >
                                {cert.status === 'valid' ? 'रद्द गर्नुहोस्' : 'पुनः मान्य गर्नुहोस्'}
                              </button>
                            </div>
                          );
                        })}
                      </div>

                      {/* Desktop table view */}
                      <div className="hidden md:block overflow-x-auto rounded-xl border border-[#E5EAF2]">
                        <table className="w-full text-left border-collapse text-xs sm:text-sm">
                          <thead>
                            <tr className="bg-[#F8FAFC] border-b border-[#E5EAF2] text-[#475569] font-semibold">
                              <th className="p-3">सहभागीको नाम</th>
                              <th className="p-3">मोबाइल नं (निजी)</th>
                              <th className="p-3">प्रमाणपत्र प्रकार (Type)</th>
                              <th className="p-3">प्रमाणपत्र तह</th>
                              <th className="p-3">Certificate ID</th>
                              <th className="p-3">स्थिति / कार्य</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E5EAF2]">
                            {filteredAdminCertificates.map((cert) => {
                              const lvlInfo = getCertificateLevelDisplayInfo(cert.certificateLevel);
                              const typeMeta = getAdminCertificateTypeMeta(
                                cert.certificateType,
                                cert.rawCertificateType
                              );
                              return (
                                <tr key={cert.certificateId}>
                                  <td className="p-3 font-semibold text-[#172033]">
                                    {cert.learnerName}
                                  </td>
                                  <td className="p-3 font-mono text-xs text-[#172033]">
                                    {cert.phoneNumber || '—'}
                                  </td>
                                  <td className="p-3">
                                    <span
                                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold whitespace-nowrap ${
                                        typeMeta.normalizedType === 'AISIKAU_LMS'
                                          ? 'bg-[#0D1B3E] text-[#FDE68A]'
                                          : 'bg-[#DBEAFE] text-[#1E3A8A]'
                                      }`}
                                    >
                                      {typeMeta.normalizedType}
                                    </span>
                                    {typeMeta.isLegacyAlias && (
                                      <span className="block text-[10px] font-mono text-[#64748B] mt-0.5">
                                        legacy: lms_regular
                                      </span>
                                    )}
                                  </td>
                                  <td className="p-3 text-xs font-semibold text-[#2563EB]">
                                    {lvlInfo.badgeText}
                                  </td>
                                  <td className="p-3">
                                    <button
                                      type="button"
                                      onClick={() => onOpenVerify(cert.certificateId)}
                                      className="font-mono text-xs text-[#2563EB] underline cursor-pointer"
                                    >
                                      {cert.certificateId}
                                    </button>
                                  </td>
                                  <td className="p-3">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span
                                        className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                                          cert.status === 'valid'
                                            ? 'bg-[#DCFCE7] text-[#15803D]'
                                            : 'bg-[#FEE2E2] text-[#B91C1C]'
                                        }`}
                                      >
                                        {cert.status === 'valid' ? 'मान्य' : 'रद्द'}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => void handleAdminToggleCertStatus(cert)}
                                        className={`px-3 py-2 min-h-[44px] rounded-lg text-xs font-semibold border cursor-pointer ${
                                          cert.status === 'valid'
                                            ? 'border-red-200 text-red-700 hover:bg-red-50'
                                            : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                                        }`}
                                      >
                                        {cert.status === 'valid' ? 'रद्द गर्नुहोस्' : 'पुनः मान्य गर्नुहोस्'}
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                </div>

                {/* Admin Exam Attempts Table */}
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="text-base font-bold text-[#172033]">
                      सबै मूल्याङ्कन प्रयास सूची ({filteredAdminAttempts.length})
                    </h3>
                    <div className="relative w-full sm:w-64">
                      <Search
                        className="w-4 h-4 text-[#64748B] absolute left-3 top-3.5"
                        aria-hidden="true"
                      />
                      <input
                        type="text"
                        value={adminSearch}
                        onChange={(e) => setAdminSearch(e.target.value)}
                        placeholder="नाम, तह वा Attempt ID खोज्नुहोस्..."
                        className="w-full min-h-[44px] pl-9 pr-3 py-2 text-base sm:text-sm rounded-xl border border-[#CBD5E1] bg-white"
                      />
                    </div>
                  </div>

                  {adminLoading ? (
                    <div className="p-8 text-center text-sm text-[#475569]">अभिलेख लोड हुँदैछ...</div>
                  ) : filteredAdminAttempts.length === 0 ? (
                    <div className="p-8 text-center rounded-2xl border border-dashed border-[#CBD5E1] text-sm text-[#475569]">
                      अहिलेसम्म कुनै मूल्याङ्कन प्रयास अभिलेख भएको छैन।
                    </div>
                  ) : (
                    <>
                      {/* Mobile card view */}
                      <div className="md:hidden space-y-3">
                        {filteredAdminAttempts.map((a) => {
                          const lvlInfo = getCertificateLevelDisplayInfo(a.assessmentLevel);
                          return (
                            <div
                              key={a.attemptId}
                              className="p-4 rounded-xl border border-[#E5EAF2] bg-white space-y-2 text-xs"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="font-semibold text-sm text-[#172033] break-words">
                                    {a.learnerName}
                                  </p>
                                  <p className="font-mono text-xs text-[#64748B] break-all mt-0.5">
                                    {a.attemptId}
                                  </p>
                                </div>
                                <span
                                  className={`shrink-0 px-2.5 py-1 rounded-full text-xs font-semibold ${
                                    a.passed
                                      ? 'bg-[#DCFCE7] text-[#15803D]'
                                      : 'bg-[#FEE2E2] text-[#B91C1C]'
                                  }`}
                                >
                                  {a.passed ? 'उत्तीर्ण' : 'अनुत्तीर्ण'}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#E5EAF2]/80">
                                <span className="font-semibold text-[#2563EB]">
                                  {lvlInfo.englishLabel}
                                </span>
                                <span className="font-semibold text-[#172033] tabular-nums">
                                  {a.scorePercent}% ({a.totalCorrect}/{a.totalQuestions})
                                </span>
                              </div>
                              <p className="text-xs text-[#64748B] tabular-nums">
                                B: {a.basicScore}/10 · I: {a.intermediateScore}/10 · A: {a.advancedScore}/{a.totalQuestions === 30 ? 10 : 6}
                              </p>
                            </div>
                          );
                        })}
                      </div>

                      {/* Desktop table view */}
                      <div className="hidden md:block overflow-x-auto rounded-xl border border-[#E5EAF2]">
                        <table className="w-full text-left border-collapse text-xs sm:text-sm">
                          <thead>
                            <tr className="bg-[#F8FAFC] border-b border-[#E5EAF2] text-[#475569] font-semibold">
                              <th className="p-3">सहभागीको नाम</th>
                              <th className="p-3">तह</th>
                              <th className="p-3">कुल अङ्क</th>
                              <th className="p-3">तहगत (B / I / A)</th>
                              <th className="p-3">नतिजा</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E5EAF2]">
                            {filteredAdminAttempts.map((a) => {
                              const lvlInfo = getCertificateLevelDisplayInfo(a.assessmentLevel);
                              return (
                                <tr key={a.attemptId}>
                                  <td className="p-3 font-semibold text-[#172033]">
                                    {a.learnerName}
                                    <div className="text-xs font-mono text-[#64748B]">
                                      {a.attemptId}
                                    </div>
                                  </td>
                                  <td className="p-3 text-xs font-semibold text-[#2563EB]">
                                    {lvlInfo.englishLabel}
                                  </td>
                                  <td className="p-3 font-semibold">
                                    {a.scorePercent}% ({a.totalCorrect}/{a.totalQuestions})
                                  </td>
                                  <td className="p-3 text-xs">
                                    {a.basicScore}/10 · {a.intermediateScore}/10 · {a.advancedScore}/{a.totalQuestions === 30 ? 10 : 6}
                                  </td>
                                  <td className="p-3">
                                    <span
                                      className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                                        a.passed
                                          ? 'bg-[#DCFCE7] text-[#15803D]'
                                          : 'bg-[#FEE2E2] text-[#B91C1C]'
                                      }`}
                                    >
                                      {a.passed ? 'उत्तीर्ण' : 'अनुत्तीर्ण'}
                                    </span>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-8">
            {/* Hero Banner */}
            <div className="bg-gradient-to-br from-[#0D1B3E] to-[#0F223B] rounded-3xl p-7 sm:p-8 text-white shadow-lg space-y-3 print:hidden">
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-semibold bg-[#F4A62A]/20 text-[#F4A62A] border border-[#F4A62A]/30">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sarbodaya Tech – Ai Sikau · {t('workshop.title')}</span>
              </span>
              <h1 className="font-display text-2xl sm:text-3xl font-bold">
                {t('workshop.title')}
              </h1>
              <p className="text-sm sm:text-base text-slate-100 max-w-3xl leading-relaxed font-medium">
                {isEnglish
                  ? 'Complete your level assessment to earn a QR verifiable official certificate. If you need another attempt, review the online lessons anytime and retry.'
                  : 'आफ्नो सिकाइको तहअनुसार Quiz तथा परीक्षा पूरा गरी पास भएपछि सम्बन्धित तहको प्रमाणपत्र प्राप्त गर्नुहोस्। यदि परीक्षा पास गर्न सक्नुभएन भने अनलाइन कोर्स पुनः अध्ययन गरी फेरि परीक्षा दिन सक्नुहुन्छ।'}
              </p>
              <p className="text-xs sm:text-sm text-slate-300 max-w-3xl leading-relaxed">
                {isEnglish
                  ? 'Sign in with Google to confirm your full name and private mobile number. Choose Basic (10 Q), Intermediate (20 Q), or Advanced / Master (26 Q).'
                  : 'Google खाताबाट लगइन गरी प्रमाणपत्रका लागि पूरा नाम र निजी नेपाली मोबाइल नम्बर पुष्टि गर्नुहोस्। Basic (10 प्रश्न), Intermediate (20 प्रश्न) र Advanced / Master (26 प्रश्न) मध्ये चाहेको तह छानी मूल्याङ्कन दिन सक्नुहुन्छ।'}
              </p>
            </div>

            {cloudNotice && (
              <div
                role="status"
                className="p-4 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] text-xs sm:text-sm text-[#92400E] flex items-start gap-2.5 print:hidden"
              >
                <AlertTriangle className="w-5 h-5 shrink-0 text-[#D97706]" aria-hidden="true" />
                <span>{cloudNotice}</span>
              </div>
            )}

            {/* 1. Google Sign-In, Full Name & Private Nepal Mobile Number */}
            <div className="bg-white rounded-2xl border border-[#E5EAF2] p-6 sm:p-8 shadow-xs space-y-5 print:hidden">
              <div className="flex items-center gap-3 pb-4 border-b border-[#E5EAF2]">
                <div className="w-10 h-10 rounded-xl bg-[#0EA5E9]/10 flex items-center justify-center text-[#2563EB]">
                  <User className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-display text-lg sm:text-xl font-bold text-[#172033]">
                    १. सहभागी पहिचान: पूरा नाम र नेपाली मोबाइल नम्बर पुष्टि
                  </h2>
                  <p className="text-xs sm:text-sm text-[#475569]">
                    प्रमाणपत्रका लागि पूरा नाम र नेपालको मोबाइल नम्बर (+977 वा १० अङ्क) आवश्यक छ। फोन नम्बर पूर्णतः गोप्य राखिन्छ र सार्वजनिक प्रमाणीकरण वा QR कोडमा कहिल्यै देखाइँदैन।
                  </p>
                </div>
              </div>

              {!isVerifiedUser ? (
                <div className="p-6 rounded-2xl bg-[#F8FAFC] border border-[#E5EAF2] flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div>
                    <h3 className="font-bold text-[#172033]">Google खाताबाट लगइन गर्नुहोस्</h3>
                    <p className="text-xs sm:text-sm text-[#475569] mt-1">
                      आधिकारिक तह मूल्याङ्कन दिन, प्रयास इतिहास सुरक्षित गर्न र QR प्रमाणित प्रमाणपत्र प्राप्त गर्न Google Sign-In आवश्यक छ।
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void signInWithGoogle()}
                    disabled={authBusy}
                    className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl shadow-xs cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    <User className="w-4 h-4" aria-hidden="true" />
                    <span>{authBusy ? 'प्रक्रियामा...' : 'Google बाट लगइन गर्नुहोस्'}</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-[#F0FDF4] border border-[#15803D]/30 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      {user?.photoURL ? (
                        <img
                          src={user.photoURL}
                          alt=""
                          className="w-11 h-11 rounded-full border-2 border-[#15803D]"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-full bg-[#15803D] text-white font-bold flex items-center justify-center">
                          {(confirmedName || user?.displayName || 'U')[0]}
                        </div>
                      )}
                      <div>
                        <p className="text-xs font-semibold text-[#15803D]">
                          प्रमाणित सहभागी खाता (Verified Session)
                        </p>
                        <p className="font-bold text-[#172033]">
                          {confirmedName || user?.displayName || 'सहभागी'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onParticipantSessionChange?.(null);
                        void signOutUser();
                      }}
                      className="px-3.5 py-2 text-xs font-semibold text-[#172033] bg-white hover:bg-[#F1F5FB] border border-[#E5EAF2] rounded-xl cursor-pointer"
                    >
                      लगआउट गर्नुहोस्
                    </button>
                  </div>

                  <form
                    onSubmit={handleSaveParticipantDetails}
                    className="bg-[#F8FAFC] p-4 sm:p-5 rounded-xl border border-[#E5EAF2] space-y-4"
                  >
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="certificate-display-name"
                          className="block text-xs sm:text-sm font-semibold text-[#172033] mb-1"
                        >
                          प्रमाणपत्रमा देखिने पूरा नाम (Full Name) *
                        </label>
                        <input
                          id="certificate-display-name"
                          type="text"
                          value={confirmedName}
                          onChange={(e) => {
                            const nextName = e.target.value;
                            if (user) {
                              hasUserEditedNameUidRef.current = user.uid;
                              onParticipantSessionChange?.({
                                uid: user.uid,
                                confirmedName: nextName,
                                phoneInput,
                                detailsConfirmed: false,
                                nameEdited: true,
                                phoneEdited: hasUserEditedPhoneUidRef.current === user.uid,
                                phonePrefillApplied: hasPrefilledPhoneUidRef.current === user.uid,
                              });
                            }
                            setConfirmedName(nextName);
                            setNameError(null);
                            setDetailsSavedNotice(false);
                          }}
                          placeholder="तपाईँको पूरा नाम लेख्नुहोस्"
                          maxLength={80}
                          className="w-full min-h-[44px] px-3.5 py-2.5 text-base sm:text-sm rounded-xl border border-[#CBD5E1] focus:ring-2 focus:ring-[#2563EB] focus:border-[#2563EB] focus:outline-none bg-white"
                          required
                        />
                        {nameError && (
                          <p role="alert" className="text-xs font-semibold text-[#B91C1C] mt-1">
                            {nameError}
                          </p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="participant-nepal-phone"
                          className="block text-xs sm:text-sm font-semibold text-[#172033] mb-1"
                        >
                          नेपाली मोबाइल नम्बर (Private Mobile Number) *
                        </label>
                        <div className="relative">
                          <Phone
                            className="w-4 h-4 text-[#64748B] absolute left-3.5 top-3.5"
                            aria-hidden="true"
                          />
                          <input
                            id="participant-nepal-phone"
                            type="tel"
                            value={phoneInput}
                            onChange={(e) => {
                              const nextPhone = e.target.value;
                              if (user) {
                                hasPrefilledPhoneUidRef.current = user.uid;
                                hasUserEditedPhoneUidRef.current = user.uid;
                                onParticipantSessionChange?.({
                                  uid: user.uid,
                                  confirmedName,
                                  phoneInput: nextPhone,
                                  detailsConfirmed: false,
                                  nameEdited: hasUserEditedNameUidRef.current === user.uid,
                                  phoneEdited: true,
                                  phonePrefillApplied: true,
                                });
                              }
                              setPhoneInput(nextPhone);
                              setPhoneError(null);
                              setDetailsSavedNotice(false);
                            }}
                            placeholder="98XXXXXXXX वा +97798XXXXXXXX"
                            maxLength={18}
                            className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 text-base sm:text-sm rounded-xl border border-[#CBD5E1] focus:ring-2 focus:ring-[#2563EB] focus:border-[#2563EB] focus:outline-none bg-white font-mono"
                            required
                          />
                        </div>
                        <p className="text-xs text-[#64748B] mt-1">
                          केवल निजी प्रमाणपत्र अभिलेख र प्रशिक्षक सम्पर्कका लागि सुरक्षित रहन्छ (सार्वजनिक पृष्ठमा देखाइँदैन)।
                        </p>
                        {phoneError && (
                          <p role="alert" className="text-xs font-semibold text-[#B91C1C] mt-1">
                            {phoneError}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <button
                        type="submit"
                        disabled={detailsSaving}
                        className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-xl transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                      >
                        {detailsSaving ? 'सुरक्षित हुँदैछ...' : 'नाम र मोबाइल नम्बर पुष्टि गर्नुहोस्'}
                      </button>

                      {detailsSavedNotice && (
                        <p className="text-xs font-semibold text-[#15803D] flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                          <span>सहभागी विवरण पुष्टि भयो। अब तलबाट चाहेको तहको मूल्याङ्कन सुरु गर्न सक्नुहुन्छ।</span>
                        </p>
                      )}
                    </div>
                  </form>
                </div>
              )}
            </div>

            {/* 2. Three-Level Assessment Selection & Active Exam / Results */}
            <div
              id="assessment-workspace-section"
              className="bg-white rounded-2xl border border-[#E5EAF2] p-6 sm:p-8 shadow-xs space-y-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#E5EAF2] print:hidden">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#F4A62A]/15 flex items-center justify-center text-[#D97706]">
                    <Award className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="font-display text-lg sm:text-xl font-bold text-[#172033]">
                      २. आधिकारिक प्रमाणपत्र मूल्याङ्कन (तीन-तह प्रणाली · ६०% उत्तीर्ण)
                    </h2>
                    <p className="text-xs sm:text-sm text-[#475569]">
                      प्रत्येक तहका लागि छुट्टै संचयी मूल्याङ्कन र छुट्टै प्रमाणपत्र उपलब्ध छ। पास भएपछि पनि नतिजा सुधार्न पुनः परीक्षा दिन सकिन्छ।
                    </p>
                  </div>
                </div>
              </div>

              {/* Three-Level Selector Cards (shown when not actively taking a test) */}
              {!examStarted && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 print:hidden">
                  {LEVEL_ORDER.map((lvlId) => {
                    const meta = getCertificateLevelDisplayInfo(lvlId);
                    const isSelected = selectedLevel === lvlId;
                    const best = getBestAttemptForLevel(myAttempts, lvlId);
                    const attemptsForLvl = getAttemptsForLevel(myAttempts, lvlId);
                    const validCert = validCertificatesByLevel[lvlId];
                    const courseEligibility = evaluateCourseRequirementsForLevel(lvlId, {
                      platformLevels: platformProgress?.levels,
                      enrollments,
                    });
                    const questionCount = getQuestionsForCertificateLevel(lvlId).length;
                    const passRequired = Math.ceil((questionCount * MASTER_EXAM_PASS_PERCENT) / 100);

                    return (
                      <div
                        key={lvlId}
                        className={`p-4 rounded-2xl border-2 transition-all flex flex-col justify-between space-y-3 ${
                          isSelected
                            ? 'border-[#2563EB] bg-[#EFF6FF]/60 shadow-xs'
                            : 'border-[#E5EAF2] bg-[#F8FAFC] hover:border-[#CBD5E1]'
                        }`}
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#2563EB] text-white">
                              {meta.badgeText}
                            </span>
                            {isWardCertificateVisible && validCert && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#DCFCE7] text-[#15803D]">
                                <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                                प्रमाणपत्र प्राप्त
                              </span>
                            )}
                          </div>

                          <h3 className="font-display font-bold text-[#172033] text-sm sm:text-base leading-snug">
                            {meta.courseTitleLabel}
                          </h3>
                          <p className="text-xs font-medium text-[#2563EB]">
                            {meta.nepaliLabel}
                          </p>

                          <p className="text-xs text-[#475569]">
                            {questionCount} प्रश्न{lvlId === 'intermediate' ? ' (Basic + Intermediate)' : lvlId === 'advanced' ? ' (Basic + Intermediate + Advanced)' : ''} · उत्तीर्ण: {passRequired}/{questionCount} ({MASTER_EXAM_PASS_PERCENT}%)
                          </p>

                          <p className="text-[11px] font-medium text-[#334155]">
                            कोर्स अवस्था:{' '}
                            <span
                              className={
                                courseEligibility.eligible
                                  ? 'text-[#15803D] font-bold'
                                  : 'text-[#2563EB] font-semibold'
                              }
                            >
                              {courseEligibility.eligible
                                ? 'कोर्स पूरा भएको'
                                : 'अध्ययन वा प्रत्यक्ष मूल्याङ्कन उपलब्ध'}
                            </span>
                          </p>

                          {best ? (
                            <div className="p-2.5 rounded-xl bg-white border border-[#E5EAF2] text-xs space-y-0.5">
                              <div className="flex items-center justify-between">
                                <span className="text-[#64748B]">सर्वोत्कृष्ट नतिजा:</span>
                                <span
                                  className={`font-bold ${
                                    best.passed ? 'text-[#15803D]' : 'text-[#B45309]'
                                  }`}
                                >
                                  {best.scorePercent}% ({best.totalCorrect}/{best.totalQuestions})
                                </span>
                              </div>
                              <div className="text-[11px] text-[#64748B]">
                                कुल प्रयास: {attemptsForLvl.length}
                              </div>
                            </div>
                          ) : (
                            <p className="text-[11px] text-[#64748B]">अहिलेसम्म प्रयास गरिएको छैन।</p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => handleSelectAssessmentLevel(lvlId)}
                            className={`flex-1 px-3 py-2 text-xs font-semibold rounded-xl cursor-pointer transition-colors ${
                              isSelected
                                ? 'bg-[#0284C7] text-white'
                                : 'bg-white text-[#172033] border border-[#CBD5E1] hover:bg-[#F1F5FB]'
                            }`}
                          >
                            {isSelected ? 'छानिएको तह' : 'यो तह छान्नुहोस्'}
                          </button>

                          {isWardCertificateVisible && validCert && (
                            <button
                              type="button"
                              onClick={() => handleOpenCertificateSection(lvlId)}
                              className="px-3 py-2 text-xs font-semibold text-[#15803D] bg-[#DCFCE7] hover:bg-[#BBF7D0] rounded-xl cursor-pointer"
                            >
                              प्रमाणपत्र
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {!isVerifiedUser ? (
                <div className="p-5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-sm text-[#92400E] print:hidden">
                  आधिकारिक मूल्याङ्कन सुरु गर्न माथि Google खाताबाट लगइन गर्नुहोस्। तल दिइएका तीनवटै कोर्स तहहरू भने लगइन बिना पनि अध्ययन गर्न सकिन्छ।
                </div>
              ) : examStarted && currentQuestion ? (
                /* ACTIVE ASSESSMENT PLAYER (10 / 20 / 26 QUESTIONS) */
                <div className="space-y-6 print:hidden">
                  <div className="p-4 sm:p-5 rounded-2xl bg-[#F8FAFC] border border-[#E5EAF2] space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#D97706]">
                          आधिकारिक प्रमाणपत्र मूल्याङ्कन · {getCertificateLevelDisplayInfo(activeExamLevel).nepaliLabel}
                        </p>
                        <span className="text-xs font-bold text-[#2563EB]">
                          प्रश्न {currentQuestionIndex + 1} / {activeQuestions.length} · उत्तर दिइएको:{' '}
                          {answeredCount}/{activeQuestions.length}
                        </span>
                      </div>
                      <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#2563EB]/10 text-[#172033]">
                        {currentQuestion.levelId === 'basic'
                          ? 'तह ०१: Basic'
                          : currentQuestion.levelId === 'intermediate'
                            ? 'तह ०२: Intermediate'
                            : 'तह ०३: Advanced (शिक्षक)'}
                      </span>
                    </div>

                    <div className="w-full h-2.5 bg-[#E5EAF2] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#0EA5E9] transition-all duration-300"
                        style={{
                          width: `${Math.round((answeredCount / activeQuestions.length) * 100)}%`,
                        }}
                      />
                    </div>

                    {/* Section Breakdown Hint */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569]">
                      <span>
                        {activeExamLevel === 'intermediate'
                          ? typeof activeCarriedScores.basic === 'number'
                            ? `प्रश्न 1–10: Basic (उत्तीर्ण · ${activeCarriedScores.basic}/10 स्वतः मान्य) · प्रश्न 11–20: Intermediate (दिनुपर्ने)`
                            : 'संचयी परीक्षा: प्रश्न 1–10 (Basic पुनरावलोकन) · प्रश्न 11–20 (Intermediate)'
                          : activeExamLevel === 'advanced'
                            ? typeof activeCarriedScores.basic === 'number' &&
                              typeof activeCarriedScores.intermediate === 'number'
                              ? `प्रश्न 1–10: Basic (${activeCarriedScores.basic}/10) र प्रश्न 11–20: Intermediate (${activeCarriedScores.intermediate}/10) स्वतः मान्य · प्रश्न 21–30: Advanced (दिनुपर्ने)`
                              : typeof activeCarriedScores.basic === 'number'
                                ? `प्रश्न 1–10: Basic (${activeCarriedScores.basic}/10 स्वतः मान्य) · प्रश्न 11–30: Intermediate र Advanced (दिनुपर्ने)`
                                : 'संचयी परीक्षा: प्रश्न 1–10 (Basic) · प्रश्न 11–20 (Intermediate) · प्रश्न 21–30 (Advanced)'
                            : 'प्रश्न 1–10 (Basic)'}
                      </span>
                      {activeExamLevel !== 'basic' && (
                        <span className="font-semibold text-[#2563EB]">
                          {isCurrentQuestionCarried
                            ? `स्वतः मान्य खण्ड: ${currentQuestion.levelId === 'basic' ? 'Basic' : 'Intermediate'}`
                            : currentQuestion.levelId === activeExamLevel
                              ? `हाल: ${currentQuestion.levelId === 'intermediate' ? 'Intermediate (मुख्य खण्ड)' : 'Advanced (मुख्य खण्ड)'}`
                              : `खण्ड: ${currentQuestion.levelId === 'basic' ? 'Basic' : 'Intermediate'}`}
                        </span>
                      )}
                    </div>

                    {/* Question Grid Navigator */}
                    <div className="grid grid-cols-5 sm:grid-cols-10 gap-2" aria-label="प्रश्न नम्बर सूची">
                      {activeQuestions.map((q, idx) => {
                        const isCarried = activeCarriedLevelsSet.has(q.levelId);
                        const isAnswered = isCarried || isMasterQuestionAnswered(q, answers[q.id]);
                        const isCurrent = idx === currentQuestionIndex;
                        const isSectionStart = idx === 10 || idx === 20;
                        return (
                          <button
                            key={q.id}
                            type="button"
                            onClick={() => {
                              setCurrentQuestionIndex(idx);
                              setConfirmSubmitOpen(false);
                            }}
                            className={`w-full min-h-[44px] min-w-[44px] rounded-xl text-xs font-bold tabular-nums transition cursor-pointer flex items-center justify-center ${
                              isSectionStart ? 'ring-1 ring-[#2563EB]/30 ring-offset-1' : ''
                            } ${
                              isCurrent
                                ? 'bg-[#2563EB] text-white ring-2 ring-[#F4A62A]'
                                : isCarried
                                  ? 'bg-[#DCFCE7] text-[#15803D] border border-[#16A34A]/60 hover:bg-[#BBF7D0]'
                                  : isAnswered
                                    ? 'bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]'
                                    : q.levelId === activeExamLevel && activeExamLevel !== 'basic'
                                      ? 'bg-[#EFF6FF] text-[#2563EB] border border-[#2563EB]/40 hover:bg-[#DBEAFE]'
                                      : 'bg-white text-[#475569] border border-[#CBD5E1] hover:bg-[#F1F5FB]'
                            }`}
                            aria-label={`प्रश्न ${idx + 1} (${q.levelId})${isCarried ? ' - पहिले नै उत्तीर्ण, स्वतः मान्य' : isAnswered ? ' - उत्तर दिइएको' : ' - बाँकी'}`}
                            title={isCarried ? 'पहिले नै उत्तीर्ण (अङ्क स्वतः गणना हुनेछ)' : undefined}
                          >
                            {idx + 1}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Active Question Card */}
                  {isCurrentQuestionCarried ? (
                    <div className="p-5 sm:p-7 rounded-2xl border border-[#86EFAC] bg-[#F0FDF4] space-y-4 shadow-xs">
                      <div className="flex items-center gap-2 text-[#15803D]">
                        <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                        <h3 className="font-display text-base sm:text-lg font-bold">
                          प्रश्न {currentQuestionIndex + 1} ({currentQuestion.levelId === 'basic' ? 'Basic' : 'Intermediate'} खण्ड) पहिले नै उत्तीर्ण छ
                        </h3>
                      </div>
                      <p className="text-xs sm:text-sm text-[#166534] leading-relaxed">
                        तपाईँले यो तह पहिले नै उत्तीर्ण गरिसक्नुभएको हुनाले (सुरक्षित अङ्क:{' '}
                        <strong>
                          {currentQuestion.levelId === 'basic'
                            ? activeCarriedScores.basic
                            : activeCarriedScores.intermediate}
                          /10
                        </strong>
                        ) यो प्रश्न पुनः उत्तर दिन आवश्यक छैन। अन्तिम नतिजा गणना गर्दा यो अङ्क स्वतः समावेश हुनेछ।
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          const missing = getUnansweredQuestionNumbers(
                            activeQuestions,
                            answers,
                            activeCarriedLevelsSet
                          );
                          setCurrentQuestionIndex(
                            missing.length > 0 ? missing[0] - 1 : firstActiveQuestionIndex
                          );
                          setConfirmSubmitOpen(false);
                        }}
                        className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded-xl cursor-pointer"
                      >
                        <span>सक्रिय प्रश्नमा फर्कनुहोस्</span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  ) : (() => {
                    const qMeta = getQuestionTypeBadge(currentQuestion.type);
                    const selected = answers[currentQuestion.id] ?? [];
                    return (
                      <div className="p-5 sm:p-7 rounded-2xl border border-[#CBD5E1] bg-white space-y-5 shadow-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className={`px-3 py-1 rounded-full text-xs font-semibold ${qMeta.badgeClass}`}>
                            {qMeta.label}
                          </span>
                          <span className="text-xs text-[#64748B]">{currentQuestion.moduleTitle}</span>
                        </div>

                        <p className="text-xs text-[#475569] bg-[#F8FAFC] px-3 py-2 rounded-lg border border-[#E5EAF2]">
                          निर्देशन: {qMeta.hint}
                        </p>

                        <h3 className="font-display text-base sm:text-lg font-bold text-[#172033] leading-relaxed">
                          {currentQuestionIndex + 1}. {currentQuestion.prompt}
                        </h3>

                        <div className="space-y-2.5">
                          {currentQuestion.options.map((opt, optIdx) => {
                            const isSelected = selected.includes(optIdx);
                            const isMulti = currentQuestion.type === 'multiple_select';
                            return (
                              <button
                                key={optIdx}
                                type="button"
                                onClick={() =>
                                  isMulti
                                    ? handleToggleMultiSelect(currentQuestion.id, optIdx)
                                    : handleSelectSingleOrTrueFalse(currentQuestion.id, optIdx)
                                }
                                aria-pressed={isSelected}
                                className={`w-full min-h-[44px] text-left px-4 py-3.5 rounded-xl border text-xs sm:text-sm transition cursor-pointer flex items-center gap-3 ${
                                  isSelected
                                    ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1E3A8A] font-semibold shadow-2xs'
                                    : 'bg-[#F8FAFC] border-[#E5EAF2] hover:bg-[#F1F5FB] text-[#172033]'
                                }`}
                              >
                                {isMulti ? (
                                  isSelected ? (
                                    <CheckSquare
                                      className="w-5 h-5 text-[#2563EB] shrink-0"
                                      aria-hidden="true"
                                    />
                                  ) : (
                                    <Square
                                      className="w-5 h-5 text-[#94A3B8] shrink-0"
                                      aria-hidden="true"
                                    />
                                  )
                                ) : (
                                  <span
                                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                                      isSelected
                                        ? 'border-[#2563EB] bg-[#2563EB]'
                                        : 'border-[#94A3B8] bg-white'
                                    }`}
                                    aria-hidden="true"
                                  >
                                    {isSelected && <span className="w-2 h-2 rounded-full bg-white" />}
                                  </span>
                                )}
                                <span className="flex-1">{opt}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}

                  {examError && (
                    <div
                      role="alert"
                      className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs sm:text-sm font-semibold text-[#B91C1C]"
                    >
                      {examError}
                    </div>
                  )}

                  {/* Submit Confirmation Panel */}
                  {confirmSubmitOpen && (
                    <div
                      role="dialog"
                      aria-label="अन्तिम बुझाइ पुष्टि"
                      className="p-5 rounded-2xl bg-[#FFFBEB] border-2 border-[#F59E0B] space-y-3"
                    >
                      <h4 className="font-bold text-[#172033]">
                        अन्तिम परीक्षा बुझाउने पुष्टि (Final Submit Confirmation)
                      </h4>
                        <p className="text-xs sm:text-sm text-[#78350F]">
                        {carriedCount > 0
                          ? `अघिल्लो उत्तीर्ण खण्डका ${carriedCount} प्रश्न स्वतः मान्य छन् र तपाईँले नयाँ ${activeQuestions.length - carriedCount} प्रश्नहरूको उत्तर दिइसक्नुभएको छ। बुझाएपछि संयुक्त नतिजा तुरुन्त गणना हुनेछ।`
                          : `तपाईँले सबै ${activeQuestions.length} प्रश्नहरूको उत्तर दिइसक्नुभएको छ। बुझाएपछि नतिजा तुरुन्त गणना हुनेछ र तपाईँको प्रयास इतिहास सुरक्षित रहनेछ।`}
                      </p>
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                        <button
                          type="button"
                          onClick={() => void handleConfirmFinalSubmit()}
                          disabled={submittingExam}
                          className="min-h-[44px] px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded-xl cursor-pointer disabled:opacity-50"
                        >
                          {submittingExam ? 'मूल्याङ्कन हुँदैछ...' : 'हो, अन्तिम उत्तर बुझाउनुहोस्'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmSubmitOpen(false)}
                          disabled={submittingExam}
                          className="min-h-[44px] px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#172033] bg-white border border-[#CBD5E1] rounded-xl cursor-pointer"
                        >
                          उत्तर पुनः जाँच गर्नुहोस्
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Question Prev / Next / Submit Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setCurrentQuestionIndex((i) => Math.max(firstActiveQuestionIndex, i - 1));
                          setConfirmSubmitOpen(false);
                        }}
                        disabled={currentQuestionIndex <= firstActiveQuestionIndex}
                        className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#172033] bg-white hover:bg-[#F1F5FB] border border-[#CBD5E1] rounded-xl cursor-pointer disabled:opacity-40"
                      >
                        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                        <span>अघिल्लो प्रश्न</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setExamStarted(false);
                          setConfirmSubmitOpen(false);
                          setExamError(null);
                        }}
                        className="inline-flex items-center min-h-[44px] px-3.5 py-2.5 text-xs font-semibold text-[#64748B] hover:text-[#172033] cursor-pointer"
                      >
                        बाहिर निस्कनुहोस्
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      {currentQuestionIndex < activeQuestions.length - 1 ? (
                        <button
                          type="button"
                          onClick={() => {
                            setCurrentQuestionIndex((i) =>
                              Math.min(activeQuestions.length - 1, i + 1)
                            );
                            setConfirmSubmitOpen(false);
                          }}
                          className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl cursor-pointer"
                        >
                          <span>{t('quiz.nextQuestion')}</span>
                          <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        </button>
                      ) : null}

                      <button
                        type="button"
                        onClick={handleRequestSubmitConfirmation}
                        className="px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-xl shadow-xs cursor-pointer"
                      >
                        {t('workshop.submitAssessment')} ({answeredCount}/{activeQuestions.length})
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                /* ASSESSMENT LAUNCHER + POST-ASSESSMENT PASS/FAIL CHOICES */
                <div className="space-y-6">
                  {/* Launch / Retake Card for Selected Level */}
                  <div className="p-6 rounded-2xl bg-[#F8FAFC] border border-[#E5EAF2] flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 print:hidden">
                    <div className="space-y-1.5">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#2563EB]/10 text-[#172033]">
                        {isEnglish ? 'Official Certificate Assessment' : 'आधिकारिक प्रमाणपत्र मूल्याङ्कन'}
                      </span>
                      <h3 className="font-bold text-[#172033] text-base sm:text-lg">
                        {isEnglish ? selectedLevelMeta.englishLabel : selectedLevelMeta.assessmentTitleNepali}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#475569]">
                        {recordsLoading
                          ? t('common.loading')
                          : selectedLevelBestAttempt
                            ? `सर्वोत्कृष्ट नतिजा: ${selectedLevelBestAttempt.scorePercent}% (${selectedLevelBestAttempt.totalCorrect}/${selectedLevelBestAttempt.totalQuestions}) · कुल प्रयास: ${selectedLevelAttempts.length} · ${selectedLevelBestAttempt.passed ? t('quiz.passed') : 'अझै 60% आवश्यक'}`
                            : typeof selectedLevelCarriedPreview.basic === 'number' &&
                                typeof selectedLevelCarriedPreview.intermediate === 'number'
                              ? `Basic (${selectedLevelCarriedPreview.basic}/10) र Intermediate (${selectedLevelCarriedPreview.intermediate}/10) अघिल्लो परीक्षाबाट स्वतः मान्य हुनेछन्। तपाईँले केवल प्रश्न 21–30 मात्र दिनुहुनेछ।`
                              : typeof selectedLevelCarriedPreview.basic === 'number'
                                ? `Basic खण्ड (${selectedLevelCarriedPreview.basic}/10) पहिले नै उत्तीर्ण भएकाले स्वतः मान्य हुनेछ। बाँकी प्रश्नहरू मात्र दिएर बुझाउन सक्नुहुन्छ।`
                                : isEnglish
                                  ? `Score at least ${MASTER_EXAM_PASS_PERCENT}% to pass. Start anytime or review lessons first.`
                                  : `उत्तीर्ण हुन न्यूनतम ${MASTER_EXAM_PASS_PERCENT}% आवश्यक पर्छ। पूर्व-सर्त बिना सुरु गर्न वा पहिले कोर्स दोहोर्‍याउन सक्नुहुन्छ।`}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => onOpenCourse(selectedLevel, selectedLevel)}
                        className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#172033] bg-white hover:bg-[#F1F5FB] border border-[#CBD5E1] rounded-xl cursor-pointer whitespace-nowrap"
                      >
                        <BookOpen className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                        <span>{t('nav.courses')}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleOpenPortalQuestionReview(selectedLevel)}
                        className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#2563EB] bg-white hover:bg-[#EFF6FF] border border-[#2563EB]/35 rounded-xl cursor-pointer whitespace-nowrap"
                      >
                        <HelpCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>{isEnglish ? 'Review Questions' : 'प्रश्नोत्तर समीक्षा'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleStartAssessment(selectedLevel, true)}
                        className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#D97706] hover:bg-[#B45309] rounded-xl shadow-xs cursor-pointer whitespace-nowrap"
                      >
                        {selectedLevelAttempts.length > 0 ? (
                          <>
                            <RefreshCw className="w-4 h-4" aria-hidden="true" />
                            <span>{t('quiz.retake')}</span>
                          </>
                        ) : (
                          <span>{t('workshop.startAssessment')}</span>
                        )}
                      </button>
                    </div>
                  </div>

                  {examError && (
                    <div
                      role="alert"
                      className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs sm:text-sm font-semibold text-[#B91C1C] print:hidden"
                    >
                      {examError}
                    </div>
                  )}

                  {saveAttemptWarning && (
                    <div
                      role="alert"
                      className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs sm:text-sm text-[#B91C1C] flex items-start gap-2.5 print:hidden"
                    >
                      <AlertTriangle className="w-5 h-5 shrink-0" aria-hidden="true" />
                      <span>{saveAttemptWarning}</span>
                    </div>
                  )}

                  {/* POST-ASSESSMENT RESULT SCREEN (PASS 5 CHOICES / FAIL 3 CHOICES) */}
                  {latestResult && resultMeta && (
                    <div
                      role="region"
                      aria-label="मूल्याङ्कन नतिजा र आगामी विकल्पहरू"
                      className={`p-6 sm:p-7 rounded-2xl border-2 space-y-6 print:hidden ${
                        latestResult.grade.passed
                          ? 'bg-[#F0FDF4]/60 border-[#86EFAC]'
                          : 'bg-[#FFFBEB]/80 border-[#FDE68A]'
                      }`}
                    >
                      {/* Header & Score Summary */}
                      <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#E5EAF2]">
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                                latestResult.grade.passed
                                  ? 'bg-[#DCFCE7] text-[#15803D]'
                                  : 'bg-[#FEE2E2] text-[#B91C1C]'
                              }`}
                            >
                              {latestResult.grade.passed ? (
                                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                              ) : (
                                <XCircle className="w-4 h-4" aria-hidden="true" />
                              )}
                              <span>
                                {latestResult.grade.passed
                                  ? `उत्तीर्ण (Passed ≥ ${MASTER_EXAM_PASS_PERCENT}%)`
                                  : `अनुत्तीर्ण (${MASTER_EXAM_PASS_PERCENT}% आवश्यक)`}
                              </span>
                            </span>
                            <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white border border-[#E5EAF2] text-[#172033]">
                              आधिकारिक मूल्याङ्कन · {resultMeta.nepaliLabel}
                            </span>
                          </div>

                          <h3 className="font-display text-xl sm:text-2xl font-bold text-[#172033]">
                            यो प्रयासको नतिजा: {latestResult.grade.scorePercent}% (
                            {latestResult.grade.totalCorrect}/{latestResult.grade.totalQuestions} सही)
                          </h3>

                          <p className="text-xs sm:text-sm text-[#334155] leading-relaxed max-w-3xl">
                            {latestResult.grade.passed
                              ? resultMeta.passContinueMessageNepali
                              : 'निराश नहुनुहोस्! ६०% उत्तीर्ण मापदण्ड पूरा गर्न अझै केही अभ्यास आवश्यक देखियो। तलका विकल्पबाट पाठ दोहोर्‍याउन, अभ्यास क्विज खेल्न वा तुरुन्त पुनः प्रयास गर्न सक्नुहुन्छ। उत्तीर्ण भएपछि मात्र प्रमाणपत्र जारी हुन्छ।'}
                          </p>

                          {isWardCertificateVisible && latestResult.reusedExistingCertificate && (
                            <p className="text-xs font-semibold text-[#2563EB] bg-white/90 border border-[#2563EB]/25 px-3 py-2 rounded-xl inline-block">
                              तपाईँको यस तहको वैध प्रमाणपत्र पहिले नै सुरक्षित छ (डुप्लिकेट प्रमाणपत्र बनाइएको छैन) — नयाँ प्रयास र सर्वोत्कृष्ट नतिजा भने इतिहासमा सुरक्षित गरिएको छ।
                            </p>
                          )}
                        </div>

                        {resultBestAttempt && (
                          <div className="bg-white rounded-2xl border border-[#E5EAF2] p-4 min-w-[210px] space-y-1 shadow-2xs">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB] flex items-center gap-1">
                              <Trophy className="w-3.5 h-3.5 text-[#D97706]" aria-hidden="true" />
                              <span>यस तहको सर्वोत्कृष्ट नतिजा</span>
                            </p>
                            <p className="text-lg font-extrabold text-[#172033]">
                              {resultBestAttempt.scorePercent}% ({resultBestAttempt.totalCorrect}/
                              {resultBestAttempt.totalQuestions})
                            </p>
                            <p className="text-[11px] text-[#64748B]">
                              सुरक्षित गरिएका कुल प्रयास: {resultAttemptsCount}
                            </p>
                          </div>
                        )}
                      </div>

                      {/* POST-ASSESSMENT ACTION CHOICES */}
                      {latestResult.grade.passed ? (
                        <div className="space-y-4">
                          <h4 className="font-bold text-sm sm:text-base text-[#172033]">
                            अब के गर्न चाहनुहुन्छ? (तपाईँ आफ्नो रोजाइअनुसार जुनसुकै विकल्प रोज्न सक्नुहुन्छ):
                          </h4>

                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
                            {/* 1. GET CERTIFICATE */}
                            {(isWardCertificateVisible || isRegularCertificateVisible) && (
                              <div className="p-4 rounded-xl bg-white border border-[#86EFAC] flex flex-col justify-between space-y-3">
                                <div className="space-y-1">
                                  <span className="text-[11px] font-bold text-[#15803D]">
                                    १. प्रमाणपत्र (Get Certificate)
                                  </span>
                                  <p className="text-xs text-[#475569]">
                                    तपाईँले उत्तीर्ण गर्नुभएको {resultMeta.englishLabel} को अङ्क-रहित QR प्रमाणपत्र हेर्नुहोस्, डाउनलोड गर्नुहोस् वा प्रिन्ट गर्नुहोस्।
                                  </p>
                                </div>
                                <div className="space-y-2">
                                  <button
                                    type="button"
                                    onClick={() => handleOpenCertificateSection(latestResult.level)}
                                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded-xl cursor-pointer"
                                  >
                                    <Award className="w-4 h-4" aria-hidden="true" />
                                    <span>प्रमाणपत्र प्राप्त गर्नुहोस्</span>
                                  </button>
                                  {isWardCertificateVisible && (
                                    <button
                                      type="button"
                                      disabled={
                                        !getEligibilityForCertificate(
                                          validCertificatesByLevel[latestResult.level]
                                        ).allowed
                                      }
                                      aria-disabled={
                                        !getEligibilityForCertificate(
                                          validCertificatesByLevel[latestResult.level]
                                        ).allowed
                                      }
                                      onClick={() =>
                                        handleOpenCertificateShare(
                                          latestResult.level,
                                          validCertificatesByLevel[latestResult.level]
                                        )
                                      }
                                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-[#15803D] bg-[#F0FDF4] hover:bg-[#DCFCE7] border border-[#15803D]/35 rounded-xl cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-[#F0FDF4]"
                                    >
                                      <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                                      <span>सफलता सेयर गर्नुहोस् (Share)</span>
                                    </button>
                                  )}
                                </div>
                              </div>
                            )}

                            {/* 2. RETAKE THE EXAM */}
                            <div className="p-4 rounded-xl bg-white border border-[#CBD5E1] flex flex-col justify-between space-y-3">
                              <div className="space-y-1">
                                <span className="text-[11px] font-bold text-[#172033]">
                                  २. पुनः परीक्षा (Retake Exam)
                                </span>
                                <p className="text-xs text-[#475569]">
                                  अझ राम्रो अङ्क ल्याउन यही तहको परीक्षा फेरि दिनुहोस्। पुराना प्रयास सुरक्षित रहन्छन्।
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleStartAssessment(latestResult.level, true)}
                                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl cursor-pointer"
                              >
                                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                                <span>फेरि परीक्षा दिनुहोस्</span>
                              </button>
                            </div>

                            {/* 3. REVIEW COURSE AND RETAKE */}
                            <div className="p-4 rounded-xl bg-white border border-[#CBD5E1] flex flex-col justify-between space-y-3">
                              <div className="space-y-1">
                                <span className="text-[11px] font-bold text-[#2563EB]">
                                  ३. कोर्स पुनरावलोकन (Review Course)
                                </span>
                                <p className="text-xs text-[#475569]">
                                  सम्बन्धित मोड्युल र पाठहरू पुनरावलोकन गर्नुहोस् र पछि यही मूल्याङ्कनमा सिधै फर्कनुहोस्।
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => onOpenCourse(latestResult.level, latestResult.level)}
                                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#172033] bg-[#F8FAFC] hover:bg-[#E5EAF2] border border-[#CBD5E1] rounded-xl cursor-pointer"
                              >
                                <BookOpen className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                                <span>कोर्स पुनरावलोकन गर्नुहोस्</span>
                              </button>
                            </div>

                            {/* 4. CONTINUE TO NEXT LEVEL */}
                            <div className="p-4 rounded-xl bg-white border border-[#FDE68A] flex flex-col justify-between space-y-3">
                              <div className="space-y-1">
                                <span className="text-[11px] font-bold text-[#B45309]">
                                  ४. अर्को तह (Next Level)
                                </span>
                                <p className="text-xs text-[#475569]">
                                  {resultMeta.nextLevel
                                    ? `चाहनुहुन्छ भने ${getCertificateLevelDisplayInfo(resultMeta.nextLevel).englishLabel} को सिकाइ र मूल्याङ्कन तर्फ अगाडि बढ्नुहोस्।`
                                    : 'बधाई छ! प्रमाणपत्र मूल्याङ्कनको सर्वोच्च (Advanced / Master) तह पूरा भयो। आफ्नो प्रमाणपत्र सुरक्षित राख्नुहोस्।'}
                                </p>
                              </div>
                              {resultMeta.nextLevel ? (
                                <button
                                  type="button"
                                  onClick={() => handleContinueToNextLevel(resultMeta.nextLevel!)}
                                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#D97706] hover:bg-[#B45309] rounded-xl cursor-pointer"
                                >
                                  <span>{resultMeta.nextLevelButtonLabel}</span>
                                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                                </button>
                              ) : isWardCertificateVisible || isRegularCertificateVisible ? (
                                <button
                                  type="button"
                                  onClick={() => handleOpenCertificateSection('advanced')}
                                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-xl cursor-pointer"
                                >
                                  <Trophy className="w-4 h-4" aria-hidden="true" />
                                  <span>Master प्रमाणपत्र हेर्नुहोस्</span>
                                </button>
                              ) : null}
                            </div>
                          </div>
                        </div>
                      ) : (
                        /* FAILURE FLOW: Supportive message + Course Study, Level Lessons Review, Retake */
                        <div className="space-y-4">
                          <h4 className="font-bold text-sm sm:text-base text-[#172033]">
                            अर्को कदम छान्नुहोस् (पास हुन नसकेकाले प्रमाणपत्र जारी गरिएको छैन):
                          </h4>
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                            <div className="p-4 rounded-xl bg-white border border-[#CBD5E1] flex flex-col justify-between space-y-3">
                              <div className="space-y-1">
                                <span className="text-[11px] font-bold text-[#2563EB]">
                                  १. सम्बन्धित कोर्स अध्ययन
                                </span>
                                <p className="text-xs text-[#475569]">
                                  {resultMeta.englishLabel} का पाठ र मोड्युलहरू पुनः अध्ययन गरी सिधै यही मूल्याङ्कनमा फर्कनुहोस्।
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => onOpenCourse(latestResult.level, latestResult.level)}
                                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl cursor-pointer"
                              >
                                <BookOpen className="w-4 h-4" aria-hidden="true" />
                                <span>सम्बन्धित अनलाइन कोर्स अध्ययन गर्नुहोस्</span>
                              </button>
                            </div>

                            <div className="p-4 rounded-xl bg-white border border-[#CBD5E1] flex flex-col justify-between space-y-3">
                              <div className="space-y-1">
                                <span className="text-[11px] font-bold text-[#172033]">
                                  २. तहगत पाठ पुनरावलोकन
                                </span>
                                <p className="text-xs text-[#475569]">
                                  Basic / Intermediate / Advanced पाठहरू पुनरावलोकन गर्नुहोस् र सजिलै परीक्षामा फर्कनुहोस्।
                                </p>
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {LEVEL_ORDER.map((lvlId) => (
                                  <button
                                    key={lvlId}
                                    type="button"
                                    onClick={() => onOpenCourse(lvlId, latestResult.level)}
                                    className="flex-1 px-2.5 py-2 text-xs font-semibold text-[#172033] bg-[#F8FAFC] hover:bg-[#E5EAF2] border border-[#CBD5E1] rounded-lg cursor-pointer capitalize"
                                  >
                                    {lvlId}
                                  </button>
                                ))}
                              </div>
                            </div>

                            <div className="p-4 rounded-xl bg-white border border-[#FDE68A] flex flex-col justify-between space-y-3">
                              <div className="space-y-1">
                                <span className="text-[11px] font-bold text-[#B45309]">
                                  ३. पुनः परीक्षा
                                </span>
                                <p className="text-xs text-[#475569]">
                                  तयार हुनुहुन्छ भने तुरुन्त {resultMeta.englishLabel} मूल्याङ्कन फेरि दिनुहोस्।
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleStartAssessment(latestResult.level, true)}
                                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#D97706] hover:bg-[#B45309] rounded-xl cursor-pointer"
                              >
                                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                                <span>पुनः परीक्षा दिनुहोस्</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Level-Wise Learning Diagnostics for Included Levels */}
                      <div className="space-y-3 pt-4 border-t border-[#E5EAF2]">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h4 className="font-bold text-[#172033] text-sm sm:text-base">
                            तहगत सिकाइ मूल्याङ्कन र सुधार सुझाव (Learning Diagnostics)
                          </h4>
                          <button
                            type="button"
                            onClick={() => setShowAnswerReview((v) => !v)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-[#172033] bg-white hover:bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl cursor-pointer"
                          >
                            <span>प्रश्नोत्तर समीक्षा {showAnswerReview ? 'लुकाउनुहोस्' : 'हेर्नुहोस्'}</span>
                            {showAnswerReview ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </button>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          {resultIncludedLevels.map((lvlId) => {
                            const levelMeta = COURSE_LEVELS.find((l) => l.id === lvlId)!;
                            const fullDiag = latestResult.grade.levelBreakdown[lvlId];
                            const scoreOutOf10 = fullDiag.correctCount;
                            return (
                              <div
                                key={lvlId}
                                className={`p-4 rounded-xl border space-y-3 flex flex-col justify-between bg-white ${
                                  fullDiag.isCarriedOver || scoreOutOf10 >= 8
                                    ? 'border-[#86EFAC]'
                                    : scoreOutOf10 >= 6
                                      ? 'border-[#FDE68A]'
                                      : 'border-[#FECACA]'
                                }`}
                              >
                                <div className="space-y-1.5">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-bold text-[#172033]">
                                      {levelMeta.code} · {lvlId.toUpperCase()}
                                      {fullDiag.isCarriedOver ? (
                                        <span className="ml-1.5 text-[11px] font-semibold text-[#15803D]">
                                          · स्वतः मान्य
                                        </span>
                                      ) : null}
                                    </span>
                                    <span className="text-sm font-extrabold text-[#172033]">
                                      {scoreOutOf10}/10
                                    </span>
                                  </div>
                                  <p className="text-xs text-[#334155] leading-relaxed">
                                    {fullDiag.feedbackNepali}
                                  </p>
                                  {fullDiag.recommendedModules.length > 0 && (
                                    <div className="pt-1">
                                      <p className="text-[11px] font-semibold text-[#172033]">
                                        दोहोर्‍याउनुपर्ने मोड्युलहरू:
                                      </p>
                                      <ul className="text-[11px] text-[#475569] list-disc pl-4 space-y-0.5 mt-0.5">
                                        {fullDiag.recommendedModules.map((rm) => (
                                          <li key={rm.moduleIndex}>{rm.title}</li>
                                        ))}
                                      </ul>
                                    </div>
                                  )}
                                </div>

                                <div className="flex items-center gap-2 pt-2">
                                  <button
                                    type="button"
                                    onClick={() => onOpenCourse(lvlId, latestResult.level)}
                                    className="flex-1 px-3 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg cursor-pointer"
                                  >
                                    पाठ दोहोर्‍याउनुहोस्
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onOpenQuiz(lvlId, latestResult.level)}
                                    className="px-3 py-2 text-xs font-semibold text-[#2563EB] bg-[#EFF6FF] border border-[#2563EB]/30 rounded-lg cursor-pointer"
                                  >
                                    क्विज
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Optional Question-by-Question Review */}
                      {showAnswerReview && (
                        <div className="space-y-3 pt-4 border-t border-[#E5EAF2]">
                          <h4 className="font-bold text-sm text-[#172033]">
                            सबै {latestResult.grade.totalQuestions} प्रश्नको उत्तर र व्याख्या समीक्षा
                          </h4>
                          <QuestionAnswerReviewList
                            level={latestResult.level}
                            questions={getQuestionsForCertificateLevel(latestResult.level)}
                            questionResults={latestResult.grade.questionResults}
                            introNote="तल हरेक प्रश्नका सबै विकल्पसहित तपाईँले छान्नुभएको उत्तर र आधिकारिक सही उत्तर देखाइएको छ।"
                            listMaxHeightClass="max-h-[560px] overflow-y-auto pr-1"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 2B. Regular Ai Sikau LMS Certificate (Independent of Offline Workshop & Ward Official Certificate) */}
            {isVerifiedUser && user && (
              <RegularLmsCertificateSection
                userUid={user.uid}
                isVerifiedUser={isVerifiedUser}
                confirmedName={confirmedName}
                phoneInput={phoneInput}
                fallbackLearnerName={profile?.displayName || user.displayName || undefined}
                attempts={myAttempts}
                regularCertificates={regularCertificates}
                cloudSyncedCertificateIds={cloudSyncedCertificateIds}
                siteSettings={siteSettings}
                siteSettingsStatus={siteSettingsStatus}
                isWardCertificateVisible={isWardCertificateVisible}
                onCertificateIssued={(newCert) => {
                  setCloudSyncedCertificateIds((prev) => {
                    const next = new Set(prev);
                    next.add(newCert.certificateId);
                    return next;
                  });
                  setMyCertificates((prev) => [
                    newCert,
                    ...prev.filter((c) => c.certificateId !== newCert.certificateId),
                  ]);
                }}
                onOpenVerify={onOpenVerify}
              />
            )}

            {/* 3. Ward Official Certificates — Completely hidden from learners when Ward toggle is OFF */}
            {isVerifiedUser && isWardCertificateVisible && (
              <div
                id="my-certificates-section"
                className="bg-white rounded-2xl border border-[#E5EAF2] p-6 sm:p-8 shadow-xs space-y-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#E5EAF2] print:hidden">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#DCFCE7] flex items-center justify-center text-[#15803D]">
                      <Award className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div>
                      <h2 className="font-display text-lg sm:text-xl font-bold text-[#172033]">
                        मेरो प्राप्त प्रमाणपत्रहरू (My Certificates)
                      </h2>
                      <p className="text-xs sm:text-sm text-[#475569]">
                        तपाईँले उत्तीर्ण गर्नुभएका तहका आधिकारिक प्रमाणपत्रहरू पुनः परीक्षा नदिई जहिले पनि हेर्न र प्रिन्ट गर्न सकिन्छ। प्रमाणपत्रमा अङ्क वा फोन नम्बर देखाइँदैन।
                      </p>
                    </div>
                  </div>
                </div>

                {cloudSyncSuccessNotice && (
                  <div
                    role="status"
                    className="p-3.5 rounded-xl bg-[#F0FDF4] border border-[#86EFAC] text-xs sm:text-sm text-[#15803D] flex items-center gap-2 print:hidden"
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{cloudSyncSuccessNotice}</span>
                  </div>
                )}

                {wardCertificates.length === 0 ? (
                  <div className="p-5 rounded-xl bg-[#F8FAFC] border border-dashed border-[#CBD5E1] text-xs sm:text-sm text-[#475569] print:hidden">
                    तपाईँको खातामा हालसम्म कुनै प्रमाणपत्र जारी भएको छैन। माथिको कुनै पनि तहको मूल्याङ्कन (≥६०%) पास गरेपछि तपाईँको प्रमाणपत्र यहाँ सुरक्षित रूपमा देखिनेछ।
                  </div>
                ) : (
                  <>
                    {/* Summary List of Signed-in Learner's Actual Certificates */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 print:hidden">
                      {wardCertificates.map((cert) => {
                        const meta = getCertificateLevelDisplayInfo(cert.certificateLevel);
                        const isValid = cert.status === 'valid';
                        const isCloudVerified = cloudSyncedCertificateIds.has(cert.certificateId);
                        const isCurrentlyDisplayed =
                          displayedCertificate?.certificateId === cert.certificateId;

                        return (
                          <div
                            key={cert.certificateId}
                            className={`p-4 rounded-2xl border flex flex-col justify-between space-y-3 ${
                              isCurrentlyDisplayed
                                ? 'bg-[#F0FDF4]/80 border-[#15803D]'
                                : 'bg-[#F8FAFC] border-[#E5EAF2]'
                            }`}
                          >
                            <div className="space-y-1.5 text-xs">
                              <div className="flex items-center justify-between gap-2 flex-wrap">
                                <span className="font-bold text-[#2563EB]">{meta.badgeText}</span>
                                <span
                                  className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                                    isValid
                                      ? isCloudVerified
                                        ? 'bg-[#DCFCE7] text-[#15803D]'
                                        : 'bg-[#FEF3C7] text-[#B45309]'
                                      : 'bg-[#FEE2E2] text-[#B91C1C]'
                                  }`}
                                >
                                  {isValid
                                    ? isCloudVerified
                                      ? 'मान्य (Valid)'
                                      : 'सिङ्क बाँकी (Local Only)'
                                    : 'रद्द (Revoked)'}
                                </span>
                              </div>
                              <p className="font-display font-bold text-sm text-[#172033]">
                                {meta.courseTitleLabel}
                              </p>
                              <p className="text-[#334155]">
                                <span className="text-[#64748B]">सहभागी:</span>{' '}
                                <span className="font-semibold text-[#172033]">
                                  {cert.learnerName}
                                </span>
                              </p>
                              <p className="text-[#334155] font-mono">
                                <span className="text-[#64748B] font-sans">Certificate ID:</span>{' '}
                                {cert.certificateId}
                              </p>
                              <p className="text-[#334155]">
                                <span className="text-[#64748B]">जारी मिति:</span>{' '}
                                {formatTimestampNepali(cert.issuedAt)}
                              </p>
                              {isValid && !isCloudVerified && (
                                <p className="text-[11px] text-[#92400E] pt-1 leading-relaxed">
                                  सार्वजनिक जाँचको लागि यो प्रमाणपत्र क्लाउडमा दर्ता हुन बाँकी छ।
                                </p>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              {isValid && (
                                <button
                                  type="button"
                                  onClick={() => setSelectedCertLevel(cert.certificateLevel)}
                                  className={`flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl cursor-pointer transition-colors ${
                                    isCurrentlyDisplayed
                                      ? 'bg-[#15803D] text-white'
                                      : 'bg-white text-[#172033] border border-[#CBD5E1] hover:bg-[#F1F5FB]'
                                  }`}
                                >
                                  <Award className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>
                                    {isCurrentlyDisplayed ? 'तल देखाइएको छ' : 'हेर्नुहोस् / प्रिन्ट'}
                                  </span>
                                </button>
                              )}
                              {isValid && !isCloudVerified && (
                                <button
                                  type="button"
                                  onClick={() => void refreshLearnerAndAdminState()}
                                  disabled={recordsLoading}
                                  className="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-semibold text-[#B45309] bg-[#FFFBEB] hover:bg-[#FEF3C7] border border-[#F59E0B]/40 rounded-xl cursor-pointer disabled:opacity-50"
                                >
                                  <RefreshCw
                                    className={`w-3.5 h-3.5 ${recordsLoading ? 'animate-spin' : ''}`}
                                    aria-hidden="true"
                                  />
                                  <span>सिङ्क गर्नुहोस्</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onOpenVerify(cert.certificateId)}
                                className="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-semibold text-[#2563EB] bg-white hover:bg-[#EFF6FF] border border-[#2563EB]/35 rounded-xl cursor-pointer"
                              >
                                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>जाँच (Verify)</span>
                              </button>
                              {isValid && (
                                <button
                                  type="button"
                                  disabled={!getEligibilityForCertificate(cert).allowed}
                                  aria-disabled={!getEligibilityForCertificate(cert).allowed}
                                  onClick={() =>
                                    handleOpenCertificateShare(cert.certificateLevel, cert)
                                  }
                                  className="min-h-[44px] inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-semibold text-[#15803D] bg-[#F0FDF4] hover:bg-[#DCFCE7] border border-[#15803D]/35 rounded-xl cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-[#F0FDF4]"
                                >
                                  <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>सेयर (Share)</span>
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Active Printable Certificate Preview */}
                    {anyValidCertificate &&
                      displayedCertificate &&
                      (() => {
                        const certMeta = getCertificateLevelDisplayInfo(
                          displayedCertificate.certificateLevel
                        );
                        return (
                          <div className="space-y-5">
                            {!activeCertEligibility.allowed && (
                              <div className="p-4 rounded-xl bg-[#FEF3C7] border border-[#FDE68A] text-[#92400E] text-xs sm:text-sm font-medium flex items-start gap-2.5 print:hidden">
                                <AlertTriangle className="w-5 h-5 shrink-0 text-[#D97706]" aria-hidden="true" />
                                <div>
                                  <strong>स्याम्पल प्रमाणपत्र प्रिभ्यू (Sample Certificate Preview)</strong>
                                  <p className="mt-0.5 text-[#B45309]">
                                    {isEnglish
                                      ? activeCertEligibility.reasonEn
                                      : activeCertEligibility.reasonNe}
                                  </p>
                                </div>
                              </div>
                            )}
                            <div
                              className={`p-5 rounded-2xl border flex flex-wrap items-center justify-between gap-4 print:hidden ${
                                activeCertEligibility.allowed
                                  ? 'bg-[#F0FDF4] border-[#15803D]/30'
                                  : 'bg-[#F8FAFC] border-[#CBD5E1]'
                              }`}
                            >
                              <div>
                                <span
                                  className={`inline-block text-xs font-bold px-3 py-1 rounded-full ${
                                    activeCertEligibility.allowed
                                      ? 'bg-[#DCFCE7] text-[#15803D]'
                                      : 'bg-[#FEF3C7] text-[#92400E]'
                                  }`}
                                >
                                  {activeCertEligibility.allowed
                                    ? `${certMeta.badgeText} · ${displayedCertificate.certificateId} · स्थिति: मान्य (Valid)`
                                    : `${certMeta.badgeText} · ${displayedCertificate.certificateId} · स्याम्पल प्रिभ्यू मात्र (Sample Preview Only)`}
                                </span>
                                <h3 className="font-bold text-[#172033] text-base sm:text-lg mt-1">
                                  {activeCertEligibility.allowed
                                    ? `${certMeta.printButtonLabel} तयार छ`
                                    : 'डाउनलोड र प्रिन्ट हाल बन्द छ (Sample Only)'}
                                </h3>
                              </div>

                              <div className="flex flex-wrap items-center gap-2.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleCopyVerifyLink(displayedCertificate.certificateId)
                                  }
                                  className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#172033] bg-white hover:bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl cursor-pointer"
                                >
                                  <Copy className="w-4 h-4" aria-hidden="true" />
                                  <span>
                                    {copiedLink ? 'लिङ्क कपी भयो!' : 'प्रमाणीकरण लिङ्क कपी'}
                                  </span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => onOpenVerify(displayedCertificate.certificateId)}
                                  className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#2563EB] bg-white hover:bg-[#EFF6FF] border border-[#2563EB]/40 rounded-xl cursor-pointer"
                                >
                                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                                  <span>अनलाइन प्रमाणित हेर्नुहोस्</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => void handleDownloadCertificatePdf(displayedCertificate)}
                                  disabled={isDownloadingCert || !activeCertEligibility.allowed}
                                  aria-disabled={isDownloadingCert || !activeCertEligibility.allowed}
                                  className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#1E3A8A] hover:bg-[#172554] rounded-xl shadow-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-[#1E3A8A]"
                                >
                                  {downloadingFormat === 'pdf' ? (
                                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                                  ) : (
                                    <FileDown className="w-4 h-4" aria-hidden="true" />
                                  )}
                                  <span>
                                    {downloadingFormat === 'pdf'
                                      ? 'PDF तयार हुँदैछ...'
                                      : 'PDF डाउनलोड (Download PDF)'}
                                  </span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => void handleDownloadCertificate(displayedCertificate)}
                                  disabled={isDownloadingCert || !activeCertEligibility.allowed}
                                  aria-disabled={isDownloadingCert || !activeCertEligibility.allowed}
                                  className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded-xl shadow-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-[#15803D]"
                                >
                                  {downloadingFormat === 'png' ? (
                                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                                  ) : (
                                    <Download className="w-4 h-4" aria-hidden="true" />
                                  )}
                                  <span>
                                    {downloadingFormat === 'png'
                                      ? 'PNG तयार हुँदैछ...'
                                      : 'प्रमाणपत्र डाउनलोड (PNG)'}
                                  </span>
                                </button>

                                <button
                                  type="button"
                                  disabled={!activeCertEligibility.allowed}
                                  aria-disabled={!activeCertEligibility.allowed}
                                  onClick={() =>
                                    handleOpenCertificateShare(
                                      displayedCertificate.certificateLevel,
                                      displayedCertificate
                                    )
                                  }
                                  className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#15803D] bg-white hover:bg-[#DCFCE7]/50 border border-[#15803D]/40 rounded-xl shadow-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-white"
                                >
                                  <Share2 className="w-4 h-4" aria-hidden="true" />
                                  <span>सेयर (Share)</span>
                                </button>

                                <button
                                  type="button"
                                  disabled={!activeCertEligibility.allowed}
                                  aria-disabled={!activeCertEligibility.allowed}
                                  onClick={() => handleSafePrint(displayedCertificate)}
                                  className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#172033] bg-white hover:bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl shadow-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-white"
                                >
                                  <Printer className="w-4 h-4" aria-hidden="true" />
                                  <span>प्रिन्ट गर्नुहोस् (Print)</span>
                                </button>

                                {downloadNotice && (
                                  <div
                                    role={downloadNotice.type === 'error' ? 'alert' : 'status'}
                                    className={`w-full text-xs font-semibold pt-1 ${
                                      downloadNotice.type === 'error'
                                        ? 'text-[#DC2626]'
                                        : 'text-[#15803D]'
                                    }`}
                                  >
                                    {downloadNotice.text}
                                  </div>
                                )}
                              </div>
                            </div>

                            {!activeCertEligibility.allowed && (
                              <div className="hidden print:block certificate-print-blocked-notice">
                                <strong>प्रिन्ट उपलब्ध छैन (Printing Unavailable)</strong>
                                <p>{activeCertEligibility.reasonNe}</p>
                              </div>
                            )}

                            {/* Shared Printable Mark-Free & Phone-Free A4 Landscape Certificate Card */}
                            <MunicipalCertificateCard
                              id="printable-certificate"
                              certificate={displayedCertificate}
                              template={certTemplate}
                              isSamplePreview={!activeCertEligibility.allowed}
                              verificationUrl={buildCertificateVerificationUrl(
                                displayedCertificate.certificateId
                              )}
                            />
                          </div>
                        );
                      })()}
                  </>
                )}
              </div>
            )}

            {/* 4. Preserved Attempt History (Official Assessments Only — hidden during active exam) */}
            {!examStarted && isVerifiedUser && myAttempts.length > 0 && (
              <div className="bg-white rounded-2xl border border-[#E5EAF2] p-6 sm:p-8 shadow-xs space-y-4 print:hidden">
                <div className="flex items-center gap-3 pb-3 border-b border-[#E5EAF2]">
                  <div className="w-9 h-9 rounded-xl bg-[#2563EB]/10 flex items-center justify-center text-[#172033]">
                    <History className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="font-display text-base sm:text-lg font-bold text-[#172033]">
                      मेरो आधिकारिक परीक्षा प्रयास इतिहास ({myAttempts.length})
                    </h2>
                    <p className="text-xs text-[#64748B]">
                      प्रत्येक प्रयास छुट्टाछुट्टै सुरक्षित राखिएको छ (अभ्यास क्विजहरू यहाँ समावेश हुँदैनन्)।
                    </p>
                  </div>
                </div>

                {/* Mobile card view */}
                <div className="md:hidden space-y-3">
                  {myAttempts.map((att) => {
                    const isBest = bestAttemptIdsSet.has(att.attemptId);
                    const lvlInfo = getCertificateLevelDisplayInfo(att.assessmentLevel);
                    const isExpanded = expandedHistoryAttemptId === att.attemptId;
                    const includedLevels = getIncludedLevelsForCertificateLevel(att.assessmentLevel);
                    return (
                      <div
                        key={att.attemptId}
                        className="p-4 rounded-xl border border-[#E5EAF2] bg-[#F8FAFC] space-y-2 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-sm text-[#172033]">
                            {lvlInfo.englishLabel}
                          </span>
                          <span
                            className={`shrink-0 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                              att.passed
                                ? 'bg-[#DCFCE7] text-[#15803D]'
                                : 'bg-[#FEE2E2] text-[#B91C1C]'
                            }`}
                          >
                            {att.passed ? 'उत्तीर्ण' : 'अनुत्तीर्ण'}
                          </span>
                        </div>
                        {isBest && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#FEF3C7] text-[#92400E]">
                            <Trophy className="w-3 h-3" aria-hidden="true" />
                            सर्वोत्कृष्ट
                          </span>
                        )}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#E5EAF2]">
                          <span className="font-semibold text-[#172033] tabular-nums">
                            {att.scorePercent}% ({att.totalCorrect}/{att.totalQuestions})
                          </span>
                          <span className="text-xs text-[#64748B]">
                            {formatTimestampNepali(att.submittedAt)}
                          </span>
                        </div>
                        <div className="pt-1 flex justify-end">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedHistoryAttemptId((prev) =>
                                prev === att.attemptId ? null : att.attemptId
                              )
                            }
                            aria-expanded={isExpanded}
                            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-semibold text-[#2563EB] bg-white hover:bg-[#EFF6FF] border border-[#2563EB]/30 rounded-xl cursor-pointer whitespace-nowrap"
                          >
                            <span>प्रश्नोत्तर समीक्षा</span>
                            {isExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                        {isExpanded && (
                          <div className="pt-3 mt-2 border-t border-[#E5EAF2] space-y-3">
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#334155] tabular-nums bg-white border border-[#E5EAF2] rounded-xl px-3 py-2">
                              <span className="font-semibold text-[#172033]">खण्डगत अङ्क:</span>
                              {includedLevels.includes('basic') && (
                                <span>Basic: {att.basicScore}/10</span>
                              )}
                              {includedLevels.includes('intermediate') && (
                                <span>Intermediate: {att.intermediateScore}/10</span>
                              )}
                              {includedLevels.includes('advanced') && (
                                <span>Advanced: {att.advancedScore}/{att.totalQuestions === 30 ? 10 : 6}</span>
                              )}
                            </div>
                            <QuestionAnswerReviewList
                              level={att.assessmentLevel}
                              questions={getQuestionsForCertificateLevel(att.assessmentLevel)}
                              introNote="बचाइएको प्रयासका लागि आधिकारिक सन्दर्भ प्रश्न, सबै विकल्प र नेपाली व्याख्या देखाइएको छ।"
                              listMaxHeightClass="max-h-[460px] overflow-y-auto pr-1"
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Desktop table view */}
                <div className="hidden md:block overflow-x-auto rounded-xl border border-[#E5EAF2]">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr className="bg-[#F8FAFC] border-b border-[#E5EAF2] text-[#475569] font-semibold">
                        <th className="p-3">तह</th>
                        <th className="p-3">अङ्क</th>
                        <th className="p-3">नतिजा</th>
                        <th className="p-3">मिति</th>
                        <th className="p-3 text-right">समीक्षा</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5EAF2]">
                      {myAttempts.map((att) => {
                        const isBest = bestAttemptIdsSet.has(att.attemptId);
                        const lvlInfo = getCertificateLevelDisplayInfo(att.assessmentLevel);
                        const isExpanded = expandedHistoryAttemptId === att.attemptId;
                        const includedLevels = getIncludedLevelsForCertificateLevel(att.assessmentLevel);
                        return (
                          <Fragment key={att.attemptId}>
                            <tr>
                              <td className="p-3 font-semibold text-[#172033]">
                                <span>{lvlInfo.englishLabel}</span>
                                {isBest && (
                                  <span className="ml-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-[#FEF3C7] text-[#92400E]">
                                    <Trophy className="w-3 h-3" aria-hidden="true" />
                                    सर्वोत्कृष्ट
                                  </span>
                                )}
                              </td>
                              <td className="p-3 font-semibold tabular-nums">
                                {att.scorePercent}% ({att.totalCorrect}/{att.totalQuestions})
                              </td>
                              <td className="p-3">
                                <span
                                  className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                    att.passed
                                      ? 'bg-[#DCFCE7] text-[#15803D]'
                                      : 'bg-[#FEE2E2] text-[#B91C1C]'
                                  }`}
                                >
                                  {att.passed ? 'उत्तीर्ण' : 'अनुत्तीर्ण'}
                                </span>
                              </td>
                              <td className="p-3 text-xs text-[#64748B]">
                                {formatTimestampNepali(att.submittedAt)}
                              </td>
                              <td className="p-3 text-right">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedHistoryAttemptId((prev) =>
                                      prev === att.attemptId ? null : att.attemptId
                                    )
                                  }
                                  aria-expanded={isExpanded}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-semibold text-[#2563EB] bg-white hover:bg-[#EFF6FF] border border-[#2563EB]/30 rounded-lg cursor-pointer whitespace-nowrap"
                                >
                                  <span>{isExpanded ? 'समीक्षा लुकाउनुहोस्' : 'प्रश्नोत्तर समीक्षा'}</span>
                                  {isExpanded ? (
                                    <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                                  ) : (
                                    <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                                  )}
                                </button>
                              </td>
                            </tr>
                            {isExpanded && (
                              <tr className="bg-[#F8FAFC]">
                                <td colSpan={5} className="p-4 sm:p-5 space-y-4">
                                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#334155] tabular-nums bg-white border border-[#E5EAF2] rounded-xl px-4 py-2.5">
                                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                                      <span className="font-semibold text-[#172033]">
                                        {lvlInfo.englishLabel} खण्डगत अङ्क:
                                      </span>
                                      {includedLevels.includes('basic') && (
                                        <span>Basic: {att.basicScore}/10</span>
                                      )}
                                      {includedLevels.includes('intermediate') && (
                                        <span>Intermediate: {att.intermediateScore}/10</span>
                                      )}
                                      {includedLevels.includes('advanced') && (
                                        <span>Advanced: {att.advancedScore}/{att.totalQuestions === 30 ? 10 : 6}</span>
                                      )}
                                    </div>
                                    <span className="text-[#64748B]">
                                      सन्दर्भ प्रश्नोत्तर उत्तर कुञ्जी
                                    </span>
                                  </div>
                                  <QuestionAnswerReviewList
                                    level={att.assessmentLevel}
                                    questions={getQuestionsForCertificateLevel(att.assessmentLevel)}
                                    introNote="बचाइएको प्रयासका लागि आधिकारिक सन्दर्भ प्रश्न, सबै विकल्प र नेपाली व्याख्या देखाइएको छ।"
                                    listMaxHeightClass="max-h-[520px] overflow-y-auto pr-1"
                                  />
                                </td>
                              </tr>
                            )}
                          </Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Dedicated Certificate Portal Question & Answer Review Panel (Always Available Outside Active Exam) */}
            {!examStarted && (
            <div
              id="certificate-qa-review-section"
              className="bg-white rounded-2xl border border-[#E5EAF2] p-6 sm:p-8 shadow-xs space-y-5 print:hidden"
            >
              <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#E5EAF2]">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#2563EB]/10 flex items-center justify-center text-[#2563EB]">
                    <HelpCircle className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="font-display text-lg sm:text-xl font-bold text-[#172033]">
                      प्रश्नोत्तर समीक्षा र उत्तर कुञ्जी (Question &amp; Answer Review)
                    </h2>
                    <p className="text-xs sm:text-sm text-[#475569]">
                      Basic, Intermediate र Advanced प्रमाणपत्र मूल्याङ्कनका सबै सन्दर्भ प्रश्न, सही/गलत विकल्प र नेपाली व्याख्या जुनसुकै बेला हेर्नुहोस्।
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setPortalReviewOpen((open) => !open)}
                  aria-expanded={portalReviewOpen}
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>
                    {portalReviewOpen ? 'प्रश्नोत्तर समीक्षा लुकाउनुहोस्' : 'प्रश्नोत्तर समीक्षा हेर्नुहोस्'}
                  </span>
                  {portalReviewOpen ? (
                    <ChevronUp className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div
                  role="group"
                  aria-label="प्रमाणपत्र तहको प्रश्नोत्तर समीक्षा छान्नुहोस्"
                  className="flex flex-wrap items-center gap-1.5 p-1 bg-[#F1F5F9] rounded-xl border border-[#E2E8F0]"
                >
                  {LEVEL_ORDER.map((lvlId) => {
                    const meta = getCertificateLevelDisplayInfo(lvlId);
                    const totalQs = getQuestionsForCertificateLevel(lvlId).length;
                    const active = portalReviewLevel === lvlId;
                    return (
                      <button
                        key={lvlId}
                        type="button"
                        onClick={() => {
                          setPortalReviewLevel(lvlId);
                          setPortalReviewOpen(true);
                        }}
                        className={`px-3.5 py-2 min-h-[40px] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer tabular-nums ${
                          active
                            ? 'bg-white text-[#2563EB] shadow-2xs'
                            : 'text-[#475569] hover:text-[#172033]'
                        }`}
                      >
                        {meta.englishLabel.split(' ')[0]} ({totalQs} प्रश्न)
                      </button>
                    );
                  })}
                </div>

                {!portalReviewOpen && (
                  <p className="text-xs text-[#64748B] tabular-nums">
                    हाल छानिएको: {getCertificateLevelDisplayInfo(portalReviewLevel).englishLabel} ·{' '}
                    {getQuestionsForCertificateLevel(portalReviewLevel).length} प्रश्न
                  </p>
                )}
              </div>

              {portalReviewOpen && (
                <QuestionAnswerReviewList
                  level={portalReviewLevel}
                  questions={getQuestionsForCertificateLevel(portalReviewLevel)}
                  introNote={`${getCertificateLevelDisplayInfo(portalReviewLevel).englishLabel} का सबै आधिकारिक सन्दर्भ प्रश्न, सही/गलत विकल्प चिन्ह र व्याख्या तल प्रस्तुत गरिएको छ।`}
                />
              )}
            </div>
            )}

            {/* 5. Online Revision Portal — All 3 Levels Always Accessible */}
            <div className="bg-white rounded-2xl border border-[#E5EAF2] p-6 sm:p-8 shadow-xs space-y-6 print:hidden">
              <div className="flex items-center gap-3 pb-4 border-b border-[#E5EAF2]">
                <div className="w-10 h-10 rounded-xl bg-[#0EA5E9]/10 flex items-center justify-center text-[#2563EB]">
                  <BookOpen className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-display text-lg sm:text-xl font-bold text-[#172033]">
                    ३. अनलाइन रिभिजन पोर्टल — सबै पाठ्यक्रम र अतिरिक्त अभ्यास क्विज
                  </h2>
                  <p className="text-xs sm:text-sm text-[#475569]">
                    Basic, Intermediate र Advanced तहका पाठ अध्ययन वा अतिरिक्त अभ्यास क्विज जुनसुकै बेला प्रयोग गर्न सक्नुहुन्छ। (अभ्यास क्विजले प्रमाणपत्र जारी गर्दैन।)
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {COURSE_LEVELS.map((level) => {
                  const levelMap = getCurriculumLevelMap(level.id);
                  return (
                    <div
                      key={level.id}
                      className="p-5 rounded-2xl bg-[#F8FAFC] border border-[#E5EAF2] flex flex-col justify-between space-y-4 shadow-xs"
                    >
                      <div className="space-y-2">
                        <span className="inline-block text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#2563EB]/10 text-[#172033]">
                          {level.code} · {level.englishTitle}
                        </span>
                        <h3 className="font-display font-bold text-[#172033] leading-snug">
                          {level.nepaliTitle}
                        </h3>
                        <p className="text-xs text-[#475569] leading-relaxed">
                          {level.shortDescription}
                        </p>
                        <p className="text-xs font-medium text-[#2563EB]">
                          {levelMap.totalModules} मोड्युल · {levelMap.totalLessons} पाठहरू
                        </p>
                      </div>

                      <div className="flex items-center gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => onOpenCourse(level.id, selectedLevel)}
                          className="flex-1 min-h-[44px] px-3 py-2.5 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl transition-colors cursor-pointer"
                        >
                          पाठ अध्ययन (Learn)
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenQuiz(level.id, selectedLevel)}
                          className="min-h-[44px] px-3 py-2.5 text-xs font-semibold text-[#2563EB] bg-white hover:bg-[#F1F5FB] border border-[#2563EB]/30 rounded-xl transition-colors cursor-pointer"
                        >
                          अभ्यास क्विज
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
      {certSharePayload && (
        <LessonShareModal
          isOpen={true}
          payload={certSharePayload}
          onClose={() => setCertSharePayload(null)}
        />
      )}
    </div>
  );
}
