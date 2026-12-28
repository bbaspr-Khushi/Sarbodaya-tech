import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { COURSE_LEVELS, CourseLevel } from '../data/platformContent';
import { useAuth } from './AuthContext';
import {
  CmsSiteSettings,
  CmsSnapshot,
  DEFAULT_CMS_SITE_SETTINGS,
  MergedEnrichedLesson,
  mergeCourseLevelsWithCms,
  mergeEnrichedLessonsWithCms,
  mergeSiteSettingsWithCms,
} from '../lib/cms/cmsTypes';
import { EMPTY_CMS_SNAPSHOT, loadCmsSnapshotDetailed } from '../lib/cms/cmsFirestore';
import { SiteSettingsAvailabilityStatus } from '../lib/exam/certificateEligibility';
import {
  checkUserAdminStatus,
  isBootstrappedAdminEmail,
} from '../lib/exam/workshopFirestore';

interface CmsContentContextValue {
  cmsLoading: boolean;
  isAdmin: boolean;
  adminChecking: boolean;
  snapshot: CmsSnapshot;
  siteSettings: CmsSiteSettings;
  siteSettingsStatus: SiteSettingsAvailabilityStatus;
  levels: CourseLevel[];
  enrichedLessons: Record<string, MergedEnrichedLesson>;
  refreshCms: () => Promise<void>;
}

const CmsContentContext = createContext<CmsContentContextValue | null>(null);

export function CmsContentProvider({ children }: { children: ReactNode }) {
  const { authReady, user } = useAuth();
  const [cmsLoading, setCmsLoading] = useState(true);
  const [adminChecking, setAdminChecking] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [snapshot, setSnapshot] = useState<CmsSnapshot>(EMPTY_CMS_SNAPSHOT);
  const [siteSettingsStatus, setSiteSettingsStatus] =
    useState<SiteSettingsAvailabilityStatus>('loading');

  useEffect(() => {
    let active = true;
    if (!authReady) return;

    if (!user || !user.emailVerified) {
      setIsAdmin(false);
      setAdminChecking(false);
      return;
    }

    if (isBootstrappedAdminEmail(user.email, user.emailVerified)) {
      setIsAdmin(true);
      setAdminChecking(false);
      return;
    }

    setAdminChecking(true);
    void checkUserAdminStatus(user.uid, user.email, user.emailVerified)
      .then((res) => {
        if (active) {
          setIsAdmin(res.isAdmin);
        }
      })
      .finally(() => {
        if (active) {
          setAdminChecking(false);
        }
      });

    return () => {
      active = false;
    };
  }, [authReady, user]);

  const refreshCms = useCallback(async () => {
    setCmsLoading(true);
    try {
      const next = await loadCmsSnapshotDetailed(isAdmin);
      setSnapshot(next.snapshot);
      setSiteSettingsStatus(next.siteSettingsStatus);
    } catch {
      // Keep bundled defaults cleanly if offline or network is unavailable,
      // while marking site settings unavailable so gated features fail closed.
      setSiteSettingsStatus('unavailable');
    } finally {
      setCmsLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (!authReady || adminChecking) return;
    void refreshCms();
  }, [authReady, adminChecking, refreshCms]);

  const siteSettings = useMemo(
    () => mergeSiteSettingsWithCms(snapshot.siteSettings),
    [snapshot.siteSettings]
  );

  const levels = useMemo(
    () => mergeCourseLevelsWithCms(snapshot, false),
    [snapshot]
  );

  const enrichedLessons = useMemo(
    () => mergeEnrichedLessonsWithCms(snapshot.lessonOverrides, levels, false),
    [snapshot.lessonOverrides, levels]
  );

  return (
    <CmsContentContext.Provider
      value={{
        cmsLoading,
        isAdmin,
        adminChecking,
        snapshot,
        siteSettings,
        siteSettingsStatus,
        levels,
        enrichedLessons,
        refreshCms,
      }}
    >
      {children}
    </CmsContentContext.Provider>
  );
}

export function useCmsContent(): CmsContentContextValue {
  const ctx = useContext(CmsContentContext);
  if (!ctx) {
    return {
      cmsLoading: false,
      isAdmin: false,
      adminChecking: false,
      snapshot: EMPTY_CMS_SNAPSHOT,
      siteSettings: DEFAULT_CMS_SITE_SETTINGS,
      siteSettingsStatus: 'unavailable',
      levels: COURSE_LEVELS,
      enrichedLessons: mergeEnrichedLessonsWithCms({}, COURSE_LEVELS, false),
      refreshCms: async () => {},
    };
  }
  return ctx;
}
