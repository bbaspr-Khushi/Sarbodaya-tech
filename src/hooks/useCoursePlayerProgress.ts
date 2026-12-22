import { useCallback, useEffect, useRef, useState } from 'react';
import { CourseLevel, MethodStepId } from '../data/platformContent';
import { useAuth } from '../contexts/AuthContext';
import {
  coursePlayerService,
  getStageActionMessage,
  validateApplyFormInput,
} from '../lib/progress/coursePlayerController';
import { getCurriculumModuleMap } from '../lib/progress/curriculumMap';
import {
  LevelProgressSummary,
  PersistedLearnerResumeRecord,
  PersistedModuleProgressRecord,
} from '../lib/progress/progressEngine';
import {
  localProgressRepository,
  resolveProgressActorScope,
} from '../lib/progress/progressRepository';

export interface StageFeedbackState {
  stageId: MethodStepId;
  message: string;
}

export function useCoursePlayerProgress(level: CourseLevel, isOnline: boolean) {
  const { authReady, user } = useAuth();
  const isVerifiedSignedIn = Boolean(user && user.emailVerified);
  const uid = isVerifiedSignedIn ? user?.uid ?? null : null;
  const actorScope = resolveProgressActorScope(uid);

  const [progressLoading, setProgressLoading] = useState(true);
  const [progressError, setProgressError] = useState<string | null>(null);
  const [levelSummary, setLevelSummary] = useState<LevelProgressSummary | null>(null);
  const [recordsByModule, setRecordsByModule] = useState<
    Partial<Record<number, PersistedModuleProgressRecord>>
  >({});
  const [savedResume, setSavedResume] = useState<PersistedLearnerResumeRecord | null>(null);
  const [corruptedCount, setCorruptedCount] = useState(0);

  const [busyStage, setBusyStage] = useState<MethodStepId | null>(null);
  const [stageNotice, setStageNotice] = useState<StageFeedbackState | null>(null);
  const [stageError, setStageError] = useState<StageFeedbackState | null>(null);

  const loadSeqRef = useRef(0);
  const activeActorKeyRef = useRef(`${actorScope.actorId}__${level.id}`);
  activeActorKeyRef.current = `${actorScope.actorId}__${level.id}`;
  const prevHydratedKeyRef = useRef<string | null>(null);

  const hydrateProgress = useCallback(async () => {
    const seq = ++loadSeqRef.current;
    const expectedActorKey = `${actorScope.actorId}__${level.id}`;

    if (!authReady) {
      setProgressLoading(true);
      return;
    }

    if (!localProgressRepository.isSupported()) {
      setLevelSummary(null);
      setRecordsByModule({});
      setSavedResume(null);
      setCorruptedCount(0);
      setProgressLoading(false);
      setProgressError(
        'यस ब्राउजर वातावरणमा IndexedDB उपलब्ध छैन। स्थानीय सिकाइ प्रगति सुरक्षित गर्न आधुनिक ब्राउजर प्रयोग गर्नुहोस्।'
      );
      return;
    }

    const isSameActorAndLevel = prevHydratedKeyRef.current === expectedActorKey;
    if (!isSameActorAndLevel) {
      setProgressLoading(true);
    }
    setProgressError(null);

    try {
      const snapshot = await coursePlayerService.loadLevelSnapshot({
        uid,
        level,
        isOnline,
      });

      if (
        loadSeqRef.current !== seq ||
        activeActorKeyRef.current !== expectedActorKey
      ) {
        return;
      }

      prevHydratedKeyRef.current = expectedActorKey;
      setLevelSummary(snapshot.levelSummary);
      setRecordsByModule(snapshot.recordsByModule);
      setSavedResume(snapshot.savedResume);
      setCorruptedCount(snapshot.corruptedCount);
    } catch {
      if (
        loadSeqRef.current !== seq ||
        activeActorKeyRef.current !== expectedActorKey
      ) {
        return;
      }
      setProgressError(
        'स्थानीय IndexedDB बाट मोड्युल प्रगति लोड गर्न सकिएन। कृपया पृष्ठ रिफ्रेस वा पुनः प्रयास गर्नुहोस्।'
      );
    } finally {
      if (
        loadSeqRef.current === seq &&
        activeActorKeyRef.current === expectedActorKey
      ) {
        setProgressLoading(false);
      }
    }
  }, [authReady, actorScope.actorId, uid, level, isOnline]);

  const actorLevelKey = `${actorScope.actorId}__${level.id}`;
  useEffect(() => {
    setStageNotice(null);
    setStageError(null);
    setLevelSummary(null);
    setRecordsByModule({});
    setSavedResume(null);
    setProgressLoading(true);
  }, [actorLevelKey]);

  useEffect(() => {
    void hydrateProgress();
  }, [hydrateProgress]);

  const clearStageMessages = useCallback(() => {
    setStageNotice(null);
    setStageError(null);
  }, []);

  const refreshAfterMutation = useCallback(async () => {
    if (!authReady || !localProgressRepository.isSupported()) return;
    try {
      const snapshot = await coursePlayerService.loadLevelSnapshot({
        uid,
        level,
        isOnline,
      });
      if (activeActorKeyRef.current === `${actorScope.actorId}__${level.id}`) {
        setLevelSummary(snapshot.levelSummary);
        setRecordsByModule(snapshot.recordsByModule);
        setSavedResume(snapshot.savedResume);
        setCorruptedCount(snapshot.corruptedCount);
      }
    } catch {
      // Keep current error banner if storage fails
    }
  }, [authReady, uid, level, isOnline, actorScope.actorId]);

  const confirmLearnLesson = useCallback(
    async (moduleIndex: number, lessonId: string): Promise<boolean> => {
      if (!authReady || busyStage) return false;
      if (!localProgressRepository.isSupported()) {
        setStageError({
          stageId: 'learn',
          message: 'IndexedDB उपलब्ध नभएकोले Learn पुष्टि सुरक्षित गर्न सकिएन।',
        });
        return false;
      }

      setBusyStage('learn');
      setStageNotice(null);
      setStageError(null);
      try {
        const outcome = await coursePlayerService.confirmLearnLesson({
          uid,
          levelId: level.id,
          moduleIndex,
          lessonId,
        });
        const feedback = getStageActionMessage(outcome, 'learn');
        if (outcome.ok) {
          await refreshAfterMutation();
          setStageNotice({ stageId: 'learn', message: feedback.message });
          return true;
        }
        setStageError({ stageId: 'learn', message: feedback.message });
        return false;
      } catch {
        setStageError({
          stageId: 'learn',
          message: 'स्थानीय IndexedDB मा Learn पुष्टि सुरक्षित गर्न सकिएन। कृपया पुनः प्रयास गर्नुहोस्।',
        });
        return false;
      } finally {
        setBusyStage(null);
      }
    },
    [authReady, busyStage, uid, level.id, refreshAfterMutation]
  );

  const confirmWatchStage = useCallback(
    async (moduleIndex: number): Promise<boolean> => {
      if (!authReady || busyStage) return false;
      if (!localProgressRepository.isSupported()) {
        setStageError({
          stageId: 'watch',
          message: 'IndexedDB उपलब्ध नभएकोले Watch पुष्टि सुरक्षित गर्न सकिएन।',
        });
        return false;
      }

      setBusyStage('watch');
      setStageNotice(null);
      setStageError(null);
      try {
        const outcome = await coursePlayerService.confirmWatchStage({
          uid,
          level,
          moduleIndex,
          isOnline,
        });
        const feedback = getStageActionMessage(outcome, 'watch');
        if (outcome.ok) {
          await refreshAfterMutation();
          setStageNotice({ stageId: 'watch', message: feedback.message });
          return true;
        }
        setStageError({ stageId: 'watch', message: feedback.message });
        return false;
      } catch {
        setStageError({
          stageId: 'watch',
          message: 'स्थानीय IndexedDB मा Watch पुष्टि सुरक्षित गर्न सकिएन। कृपया पुनः प्रयास गर्नुहोस्।',
        });
        return false;
      } finally {
        setBusyStage(null);
      }
    },
    [authReady, busyStage, uid, level, isOnline, refreshAfterMutation]
  );

  const confirmPracticeStage = useCallback(
    async (moduleIndex: number): Promise<boolean> => {
      if (!authReady || busyStage) return false;
      if (!localProgressRepository.isSupported()) {
        setStageError({
          stageId: 'practice',
          message: 'IndexedDB उपलब्ध नभएकोले Practice पुष्टि सुरक्षित गर्न सकिएन।',
        });
        return false;
      }

      setBusyStage('practice');
      setStageNotice(null);
      setStageError(null);
      try {
        const outcome = await coursePlayerService.confirmPracticeStage({
          uid,
          levelId: level.id,
          moduleIndex,
        });
        const feedback = getStageActionMessage(outcome, 'practice');
        if (outcome.ok) {
          await refreshAfterMutation();
          setStageNotice({ stageId: 'practice', message: feedback.message });
          return true;
        }
        setStageError({ stageId: 'practice', message: feedback.message });
        return false;
      } catch {
        setStageError({
          stageId: 'practice',
          message:
            'स्थानीय IndexedDB मा Practice पुष्टि सुरक्षित गर्न सकिएन। कृपया पुनः प्रयास गर्नुहोस्।',
        });
        return false;
      } finally {
        setBusyStage(null);
      }
    },
    [authReady, busyStage, uid, level.id, refreshAfterMutation]
  );

  const saveApplyStage = useCallback(
    async (
      moduleIndex: number,
      input: {
        summary: string;
        checklistDone: boolean;
        capstoneReviewConfirmed?: boolean;
        submit: boolean;
      }
    ): Promise<boolean> => {
      if (!authReady || busyStage) return false;

      const modMap = getCurriculumModuleMap(level.id, moduleIndex);
      if (!modMap) {
        setStageError({
          stageId: 'apply',
          message: 'अमान्य मोड्युल स्थानका कारण Apply सुरक्षित गर्न सकिएन।',
        });
        return false;
      }

      if (input.submit) {
        const check = validateApplyFormInput({
          summary: input.summary,
          checklistDone: input.checklistDone,
          isCapstoneModule: modMap.isCapstoneModule,
          capstoneReviewConfirmed: Boolean(input.capstoneReviewConfirmed),
        });
        if (!check.valid) {
          setStageNotice(null);
          setStageError({
            stageId: 'apply',
            message:
              check.errorMessage ??
              'Apply चरण पूरा गर्न कम्तीमा २५ अक्षर र आवश्यक जाँच पूरा गर्नुहोस्।',
          });
          return false;
        }
      }

      if (!localProgressRepository.isSupported()) {
        setStageError({
          stageId: 'apply',
          message: 'IndexedDB उपलब्ध नभएकोले Apply प्रतिबिम्ब सुरक्षित गर्न सकिएन।',
        });
        return false;
      }

      setBusyStage('apply');
      setStageNotice(null);
      setStageError(null);
      try {
        const outcome = await coursePlayerService.saveApplyStage({
          uid,
          levelId: level.id,
          moduleIndex,
          summary: input.summary,
          checklistDone: input.checklistDone,
          capstoneReviewConfirmed: input.capstoneReviewConfirmed,
          submit: input.submit,
        });
        const feedback = getStageActionMessage(outcome, 'apply');
        if (outcome.ok) {
          await refreshAfterMutation();
          setStageNotice({ stageId: 'apply', message: feedback.message });
          return true;
        }
        setStageError({ stageId: 'apply', message: feedback.message });
        return false;
      } catch {
        setStageError({
          stageId: 'apply',
          message:
            'स्थानीय IndexedDB मा Apply प्रतिबिम्ब सुरक्षित गर्न सकिएन। कृपया पुनः प्रयास गर्नुहोस्।',
        });
        return false;
      } finally {
        setBusyStage(null);
      }
    },
    [authReady, busyStage, uid, level.id, refreshAfterMutation]
  );

  const persistResume = useCallback(
    async (location: {
      moduleIndex: number;
      lessonId: string;
      stageId: MethodStepId;
    }) => {
      if (!authReady || !localProgressRepository.isSupported()) return;
      try {
        const saved = await coursePlayerService.saveResume({
          uid,
          levelId: level.id,
          moduleIndex: location.moduleIndex,
          lessonId: location.lessonId,
          stageId: location.stageId,
        });
        if (saved && activeActorKeyRef.current === `${actorScope.actorId}__${level.id}`) {
          setSavedResume(saved);
        }
      } catch {
        // Silently avoid crashing navigation if resume write fails
      }
    },
    [authReady, uid, level.id, actorScope.actorId]
  );

  return {
    actorScope,
    authReady,
    isVerifiedSignedIn,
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
    refreshProgress: hydrateProgress,
    refreshAfterMutation,
    confirmLearnLesson,
    confirmWatchStage,
    confirmPracticeStage,
    saveApplyStage,
    persistResume,
  };
}
