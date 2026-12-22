import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { LevelId } from '../data/platformContent';
import { migrateLegacyPracticeStorage } from '../lib/practiceMigration';
import {
  dashboardProgressService,
  DashboardProgressSnapshot,
} from '../lib/progress/dashboardProgressController';
import {
  localProgressRepository,
  resolveProgressActorScope,
} from '../lib/progress/progressRepository';
import { CLOUD_PRACTICE_SYNC_ENABLED, syncManager, SyncStatusSnapshot } from '../lib/syncManager';

export function useDashboardProgress(preferredLevelId?: LevelId) {
  const { authReady, user, profile, enrollments } = useAuth();
  const isVerifiedSignedIn = Boolean(user && user.emailVerified);
  const uid = isVerifiedSignedIn ? user?.uid ?? null : null;
  const actorScope = useMemo(() => resolveProgressActorScope(uid), [uid]);
  const effectivePreferredLevel = preferredLevelId ?? profile?.activeLevel;

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<DashboardProgressSnapshot | null>(null);
  const [liveSyncSnapshot, setLiveSyncSnapshot] = useState<SyncStatusSnapshot>(() => ({
    state: typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'idle',
    isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
    cloudSyncEnabled: CLOUD_PRACTICE_SYNC_ENABLED,
    pendingCount: 0,
    errorCount: 0,
    lastSuccessfulSyncAt: null,
    lastError: null,
  }));

  const loadSeqRef = useRef(0);
  const activeActorIdRef = useRef(actorScope.actorId);
  activeActorIdRef.current = actorScope.actorId;

  const loadProgress = useCallback(async () => {
    const seq = ++loadSeqRef.current;
    const expectedActorId = actorScope.actorId;

    if (!authReady) {
      setLoading(true);
      return;
    }

    if (!localProgressRepository.isSupported()) {
      setSnapshot(null);
      setError(
        'यस ब्राउजर वातावरणमा IndexedDB उपलब्ध छैन। स्थानीय सिकाइ प्रगति हेर्न आधुनिक ब्राउजर प्रयोग गर्नुहोस्।'
      );
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      if (uid) {
        await migrateLegacyPracticeStorage(uid);
      }

      const loaded = await dashboardProgressService.loadDashboardSnapshot({
        uid,
        enrollments,
        preferredLevelId: effectivePreferredLevel,
      });

      if (loadSeqRef.current !== seq || activeActorIdRef.current !== expectedActorId) {
        return;
      }

      setSnapshot(loaded);
      setLiveSyncSnapshot(loaded.syncSnapshot);
    } catch {
      if (loadSeqRef.current !== seq || activeActorIdRef.current !== expectedActorId) {
        return;
      }
      setSnapshot(null);
      setError(
        'स्थानीय IndexedDB बाट सिकाइ प्रगति लोड गर्न सकिएन। कृपया पुनः प्रयास गर्नुहोस्।'
      );
    } finally {
      if (loadSeqRef.current === seq && activeActorIdRef.current === expectedActorId) {
        setLoading(false);
      }
    }
  }, [authReady, actorScope.actorId, uid, enrollments, effectivePreferredLevel]);

  // Clear in-memory state immediately when actor changes to guarantee guest vs UID isolation
  useEffect(() => {
    setSnapshot(null);
    setError(null);
    setLoading(true);
  }, [actorScope.actorId]);

  useEffect(() => {
    void loadProgress();
  }, [loadProgress]);

  // Keep syncSnapshot fresh when network toggles online/offline
  useEffect(() => {
    if (!authReady) return;
    let cancelled = false;
    const refreshSync = () => {
      void syncManager
        .getSyncSnapshot(uid)
        .then((next) => {
          if (!cancelled && activeActorIdRef.current === actorScope.actorId) {
            setLiveSyncSnapshot(next);
          }
        })
        .catch(() => {
          // Ignore transient network badge listener error
        });
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('online', refreshSync);
      window.addEventListener('offline', refreshSync);
    }
    return () => {
      cancelled = true;
      if (typeof window !== 'undefined') {
        window.removeEventListener('online', refreshSync);
        window.removeEventListener('offline', refreshSync);
      }
    };
  }, [authReady, uid, actorScope.actorId]);

  return {
    authReady,
    isVerifiedSignedIn,
    uid,
    actorScope,
    loading,
    error,
    snapshot,
    syncSnapshot: liveSyncSnapshot,
    refresh: loadProgress,
  };
}
