import { useCallback, useEffect, useRef, useState } from 'react';
import { LevelId } from '../data/platformContent';
import { getPracticeActivitiesForLevel } from '../data/practiceActivities';
import { PracticeSubmissionState } from '../lib/practiceStorage';
import { localDb } from '../lib/localDb';
import {
  loadPracticeSubmissionsForActor,
  persistPracticeSubmissionForActor,
} from '../lib/practiceSessionPersistence';
import {
  CLOUD_PRACTICE_SYNC_ENABLED,
  syncManager,
  SyncStatusSnapshot,
} from '../lib/syncManager';
import { useAuth } from '../contexts/AuthContext';
import { getCurriculumModuleMap } from '../lib/progress/curriculumMap';
import { ModuleProgressSummary } from '../lib/progress/progressEngine';
import { localProgressRepository } from '../lib/progress/progressRepository';
import {
  coursePlayerService,
  getStageActionMessage,
} from '../lib/progress/coursePlayerController';

function getDefaultSnapshot(): SyncStatusSnapshot {
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
  return {
    state: isOnline ? 'idle' : 'offline',
    isOnline,
    cloudSyncEnabled: CLOUD_PRACTICE_SYNC_ENABLED,
    pendingCount: 0,
    errorCount: 0,
    lastSuccessfulSyncAt: null,
    lastError: null,
  };
}

export function usePracticeSession(levelId: LevelId, activeModuleIndex: number = 0) {
  const { authReady, user } = useAuth();
  const isVerifiedSignedIn = Boolean(user && user.emailVerified);
  const uid = isVerifiedSignedIn ? user?.uid ?? null : null;

  const [practiceMap, setPracticeMap] = useState<Record<string, PracticeSubmissionState>>({});
  const [syncSnapshot, setSyncSnapshot] = useState<SyncStatusSnapshot>(getDefaultSnapshot);
  const [persistRevision, setPersistRevision] = useState(0);
  const [moduleSummary, setModuleSummary] = useState<ModuleProgressSummary | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmMessage, setConfirmMessage] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  const createdAtCacheRef = useRef<Record<string, string>>({});
  const activeUidRef = useRef<string | null>(uid);
  activeUidRef.current = uid;
  const activeScopeRef = useRef<string>(`${uid ?? '__guest__'}__${levelId}__m${activeModuleIndex}`);
  activeScopeRef.current = `${uid ?? '__guest__'}__${levelId}__m${activeModuleIndex}`;
  const pendingPersistPromiseRef = useRef<Promise<void>>(Promise.resolve());

  const refreshSyncSnapshot = useCallback(async (targetUid: string | null) => {
    const snap = await syncManager.getSyncSnapshot(targetUid);
    if (activeUidRef.current === targetUid) {
      setSyncSnapshot(snap);
    }
  }, []);

  const refreshModuleProgress = useCallback(
    async (targetUid: string | null, targetLevelId: LevelId, targetModuleIndex: number) => {
      if (!authReady || !localProgressRepository.isSupported()) {
        setModuleSummary(null);
        return;
      }
      const expectedScope = `${targetUid ?? '__guest__'}__${targetLevelId}__m${targetModuleIndex}`;
      try {
        const loaded = await localProgressRepository.loadModuleProgress(
          targetUid,
          targetLevelId,
          targetModuleIndex
        );
        if (activeScopeRef.current === expectedScope) {
          setModuleSummary(loaded.summary);
        }
      } catch {
        if (activeScopeRef.current === expectedScope) {
          setModuleSummary(null);
        }
      }
    },
    [authReady]
  );

  // Load actor-scoped IndexedDB attempts (authenticated UID or isolated guest)
  useEffect(() => {
    let cancelled = false;
    const targetUid = uid;

    // Immediately clear previous actor's in-memory records on logout or account switch
    setPracticeMap({});
    setModuleSummary(null);
    createdAtCacheRef.current = {};
    setConfirmMessage(null);
    setConfirmError(null);

    if (!localDb.isSupported()) {
      setSyncSnapshot(getDefaultSnapshot());
      return () => {
        cancelled = true;
      };
    }

    const hydrateFromLocalDb = async () => {
      try {
        const loaded = await loadPracticeSubmissionsForActor(targetUid, localDb);
        if (cancelled || activeUidRef.current !== targetUid) return;

        createdAtCacheRef.current = loaded.createdAtCache;
        setPracticeMap(loaded.practiceMap);

        await refreshSyncSnapshot(targetUid);
      } catch {
        if (!cancelled) {
          await refreshSyncSnapshot(targetUid);
        }
      }
    };

    void hydrateFromLocalDb();

    return () => {
      cancelled = true;
    };
  }, [uid, refreshSyncSnapshot]);

  // Hydrate module-level Practice stage status from IndexedDB v3 moduleProgress store
  useEffect(() => {
    setConfirmMessage(null);
    setConfirmError(null);
    void refreshModuleProgress(uid, levelId, activeModuleIndex);
  }, [uid, levelId, activeModuleIndex, persistRevision, refreshModuleProgress]);

  // Listen to browser online/offline transitions
  useEffect(() => {
    const handleNetworkChange = () => {
      if (uid && navigator.onLine) {
        void syncManager.synchronizePending(uid).then((res) => {
          if (activeUidRef.current === uid) {
            setSyncSnapshot(res.snapshot);
          }
        });
      } else {
        void refreshSyncSnapshot(uid);
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('online', handleNetworkChange);
      window.addEventListener('offline', handleNetworkChange);
    }
    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('online', handleNetworkChange);
        window.removeEventListener('offline', handleNetworkChange);
      }
    };
  }, [uid, refreshSyncSnapshot]);

  const updateSubmission = useCallback(
    (activityId: string, nextState: PracticeSubmissionState) => {
      setPracticeMap((prev) => ({
        ...prev,
        [activityId]: nextState,
      }));

      if (!localDb.isSupported()) {
        return;
      }

      const targetUid = uid;
      const nowIso = new Date().toISOString();
      const createdAt = createdAtCacheRef.current[activityId] ?? nowIso;
      createdAtCacheRef.current[activityId] = createdAt;

      const nextPersist = pendingPersistPromiseRef.current
        .catch(() => undefined)
        .then(async () => {
          try {
            const res = await persistPracticeSubmissionForActor({
              uid: targetUid,
              activityId,
              nextState,
              createdAt,
              nowIso,
              db: localDb,
              syncMgr: syncManager,
            });
            if (activeUidRef.current === targetUid) {
              setSyncSnapshot(res.snapshot);
              setPersistRevision((prev) => prev + 1);
            }
          } catch {
            await refreshSyncSnapshot(targetUid);
          }
        });

      pendingPersistPromiseRef.current = nextPersist;
    },
    [uid, refreshSyncSnapshot]
  );

  const levelActivities = getPracticeActivitiesForLevel(levelId);
  const completedActivitiesCount = levelActivities.filter(
    (act) => practiceMap[act.id]?.completed
  ).length;

  const moduleMap = getCurriculumModuleMap(levelId, activeModuleIndex);
  const moduleActivityIds = moduleMap?.practiceActivityIds ?? [];
  const moduleCompletedActivitiesCount = moduleActivityIds.filter(
    (actId) => practiceMap[actId]?.completed
  ).length;
  const moduleTotalActivitiesCount = moduleActivityIds.length;

  const isPracticeStageCompleted = Boolean(
    moduleSummary?.stages.practice.status === 'completed'
  );
  const canConfirmPracticeStage = Boolean(
    authReady &&
      localProgressRepository.isSupported() &&
      moduleTotalActivitiesCount > 0 &&
      moduleCompletedActivitiesCount === moduleTotalActivitiesCount &&
      !isPracticeStageCompleted
  );

  const confirmPracticeStage = useCallback(async () => {
    if (!authReady || confirmBusy || isPracticeStageCompleted) {
      return;
    }
    if (!localProgressRepository.isSupported()) {
      setConfirmError(
        'यस ब्राउजर वातावरणमा IndexedDB उपलब्ध नभएकोले Practice चरण सुरक्षित गर्न सकिएन।'
      );
      return;
    }
    setConfirmBusy(true);
    setConfirmMessage(null);
    setConfirmError(null);
    try {
      await pendingPersistPromiseRef.current.catch(() => undefined);
      const outcome = await coursePlayerService.confirmPracticeStage({
        uid,
        levelId,
        moduleIndex: activeModuleIndex,
      });
      await refreshModuleProgress(uid, levelId, activeModuleIndex);
      const feedback = getStageActionMessage(outcome, 'practice');
      if (feedback.ok) {
        setConfirmMessage(feedback.message);
      } else {
        setConfirmError(feedback.message);
      }
    } catch {
      setConfirmError('Practice चरण सुरक्षित गर्न सकिएन। कृपया पुनः प्रयास गर्नुहोस्।');
    } finally {
      setConfirmBusy(false);
    }
  }, [
    authReady,
    confirmBusy,
    isPracticeStageCompleted,
    uid,
    levelId,
    activeModuleIndex,
    refreshModuleProgress,
  ]);

  return {
    isVerifiedSignedIn,
    practiceMap,
    syncSnapshot,
    persistRevision,
    updateSubmission,
    completedActivitiesCount,
    totalActivitiesCount: levelActivities.length,
    moduleCompletedActivitiesCount,
    moduleTotalActivitiesCount,
    moduleSummary,
    isPracticeStageCompleted,
    canConfirmPracticeStage,
    confirmBusy,
    confirmMessage,
    confirmError,
    confirmPracticeStage,
  };
}
