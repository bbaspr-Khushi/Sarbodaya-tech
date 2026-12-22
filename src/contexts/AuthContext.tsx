import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, googleProvider, testFirestoreConnection } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/firestoreError';
import {
  BLUEPRINT_LIMITS,
  LearnerGroupId,
  LevelId,
  MethodStepId,
  TrainingMode,
} from '../data/platformContent';

export interface LearnerProfile {
  uid: string;
  displayName: string;
  photoURL?: string;
  learnerGroup: LearnerGroupId;
  activeLevel: LevelId;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface LevelEnrollment {
  userId: string;
  levelId: LevelId;
  status: 'enrolled' | 'in_progress' | 'completed';
  completedSteps: MethodStepId[];
  savedNotes?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ContactInquiryRecord {
  id: string;
  userId: string;
  senderName: string;
  audienceRole: LearnerGroupId;
  interestedLevel: LevelId;
  trainingMode: TrainingMode;
  message: string;
  createdAt?: Timestamp;
}

interface InquiryInput {
  senderName: string;
  audienceRole: LearnerGroupId;
  interestedLevel: LevelId;
  trainingMode: TrainingMode;
  message: string;
}

interface AuthContextValue {
  authReady: boolean;
  profileLoading: boolean;
  profileError: string | null;
  user: User | null;
  profile: LearnerProfile | null;
  enrollments: Partial<Record<LevelId, LevelEnrollment>>;
  inquiries: ContactInquiryRecord[];
  authBusy: boolean;
  authNotice: string | null;
  clearAuthNotice: () => void;
  retryLoadUserData: () => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  updateLearnerPreferences: (updates: {
    learnerGroup?: LearnerGroupId;
    activeLevel?: LevelId;
  }) => Promise<void>;
  enrollInLevel: (levelId: LevelId) => Promise<void>;
  toggleMethodStep: (levelId: LevelId, stepId: MethodStepId) => Promise<void>;
  saveLevelNotes: (levelId: LevelId, notes: string) => Promise<void>;
  submitInquiry: (input: InquiryInput) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function sanitizeDisplayName(rawName: string | null | undefined): string {
  const cleaned = (rawName || 'Ai Sikau Learner').trim();
  return cleaned.slice(0, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX) || 'Ai Sikau Learner';
}

const VALID_LEARNER_GROUPS = new Set<LearnerGroupId>([
  'students',
  'teachers',
  'entrepreneurs',
  'professionals',
  'community',
]);

const VALID_LEVEL_IDS = new Set<LevelId>(['basic', 'intermediate', 'advanced']);

const VALID_METHOD_STEPS = new Set<MethodStepId>([
  'learn',
  'watch',
  'practice',
  'test',
  'apply',
]);

function isSafeHttpsPhotoUrl(url: unknown): url is string {
  return (
    typeof url === 'string' &&
    url.length <= BLUEPRINT_LIMITS.PHOTO_URL_MAX &&
    /^https:\/\/[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}([/?#][^\s]*)?$/.test(url)
  );
}

function isPermissionDeniedError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  if (err.message.includes('Missing or insufficient permissions') || err.message.includes('permission-denied')) {
    return true;
  }
  const code = (err as { code?: string }).code;
  return code === 'permission-denied';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<LearnerProfile | null>(null);
  const [enrollments, setEnrollments] = useState<Partial<Record<LevelId, LevelEnrollment>>>({});
  const [inquiries, setInquiries] = useState<ContactInquiryRecord[]>([]);
  const [authBusy, setAuthBusy] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [fatalError, setFatalError] = useState<Error | null>(null);

  if (fatalError) {
    throw fatalError;
  }

  const loadLearnerWorkspace = useCallback(async (firebaseUser: User) => {
    if (!firebaseUser.emailVerified) {
      setProfile(null);
      setEnrollments({});
      setInquiries([]);
      setAuthNotice('कृपया प्रमाणित इमेल भएको Google खाताबाट लगइन गर्नुहोस्।');
      setProfileLoading(false);
      setAuthReady(true);
      return;
    }

    const uid = firebaseUser.uid;
    if (!BLUEPRINT_LIMITS.VALID_ID_PATTERN.test(uid)) {
      setProfileError('प्रयोगकर्ता पहिचान अमान्य देखियो।');
      setProfileLoading(false);
      setAuthReady(true);
      return;
    }

    setProfileLoading(true);
    setProfileError(null);

    try {
      const userDocPath = `users/${uid}`;
      const userRef = doc(db, 'users', uid);
      const snap = await getDoc(userRef).catch((error) => {
        if (isPermissionDeniedError(error)) {
          handleFirestoreError(error, OperationType.GET, userDocPath);
        }
        throw error;
      });

      let loadedProfile: LearnerProfile;
      if (snap.exists()) {
        const raw = snap.data() as Partial<LearnerProfile>;
        const safeGroup =
          raw.learnerGroup && VALID_LEARNER_GROUPS.has(raw.learnerGroup)
            ? raw.learnerGroup
            : 'students';
        const safeLevel =
          raw.activeLevel && VALID_LEVEL_IDS.has(raw.activeLevel) ? raw.activeLevel : 'basic';
        const fallbackPhoto = isSafeHttpsPhotoUrl(raw.photoURL)
          ? raw.photoURL
          : isSafeHttpsPhotoUrl(firebaseUser.photoURL)
            ? firebaseUser.photoURL
            : undefined;

        loadedProfile = {
          uid: raw.uid ?? uid,
          displayName: sanitizeDisplayName(raw.displayName ?? firebaseUser.displayName),
          ...(fallbackPhoto ? { photoURL: fallbackPhoto } : {}),
          learnerGroup: safeGroup,
          activeLevel: safeLevel,
          createdAt: raw.createdAt,
          updatedAt: raw.updatedAt,
        };
      } else {
        const safePhoto = isSafeHttpsPhotoUrl(firebaseUser.photoURL)
          ? firebaseUser.photoURL
          : undefined;
        const newProfilePayload: Record<string, unknown> = {
          uid,
          displayName: sanitizeDisplayName(firebaseUser.displayName),
          learnerGroup: 'students' as LearnerGroupId,
          activeLevel: 'basic' as LevelId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (safePhoto) {
          newProfilePayload.photoURL = safePhoto;
        }
        await setDoc(userRef, newProfilePayload).catch((error) => {
          if (isPermissionDeniedError(error)) {
            handleFirestoreError(error, OperationType.CREATE, userDocPath);
          }
          throw error;
        });
        loadedProfile = {
          uid,
          displayName: sanitizeDisplayName(firebaseUser.displayName),
          ...(safePhoto ? { photoURL: safePhoto } : {}),
          learnerGroup: 'students',
          activeLevel: 'basic',
        };
      }
      setProfile(loadedProfile);

      const enrollmentsPath = `users/${uid}/enrollments`;
      const enrollmentsQuery = query(
        collection(db, 'users', uid, 'enrollments'),
        where('userId', '==', uid),
        limit(10)
      );
      const enrollSnap = await getDocs(enrollmentsQuery).catch((error) => {
        if (isPermissionDeniedError(error)) {
          handleFirestoreError(error, OperationType.LIST, enrollmentsPath);
        }
        throw error;
      });
      const nextEnrollments: Partial<Record<LevelId, LevelEnrollment>> = {};
      enrollSnap.forEach((docSnap) => {
        const raw = docSnap.data() as Partial<LevelEnrollment>;
        const candidateLevel = (raw.levelId ?? docSnap.id) as LevelId;
        if (!VALID_LEVEL_IDS.has(candidateLevel)) return;
        const rawSteps = Array.isArray(raw.completedSteps) ? raw.completedSteps : [];
        const uniqueSteps = Array.from(
          new Set(rawSteps.filter((step): step is MethodStepId => VALID_METHOD_STEPS.has(step)))
        ).slice(0, BLUEPRINT_LIMITS.MAX_STEPS);
        const safeStatus: LevelEnrollment['status'] =
          raw.status === 'completed' || raw.status === 'in_progress' || raw.status === 'enrolled'
            ? raw.status
            : 'enrolled';

        nextEnrollments[candidateLevel] = {
          userId: raw.userId ?? uid,
          levelId: candidateLevel,
          status: safeStatus,
          completedSteps: uniqueSteps,
          savedNotes: typeof raw.savedNotes === 'string' ? raw.savedNotes : '',
          createdAt: raw.createdAt,
          updatedAt: raw.updatedAt,
        };
      });
      setEnrollments(nextEnrollments);

      const inquiriesPath = 'contactInquiries';
      const inquiriesQuery = query(
        collection(db, 'contactInquiries'),
        where('userId', '==', uid),
        limit(15)
      );
      const inquiriesSnap = await getDocs(inquiriesQuery).catch((error) => {
        if (isPermissionDeniedError(error)) {
          handleFirestoreError(error, OperationType.LIST, inquiriesPath);
        }
        throw error;
      });
      const nextInquiries: ContactInquiryRecord[] = inquiriesSnap.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ContactInquiryRecord, 'id'>),
        }))
        .sort(
          (a, b) =>
            (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0)
        );
      setInquiries(nextInquiries);
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('{')) {
        setFatalError(err);
      } else {
        setProfileError('तपाईँको सिकाइ विवरण लोड गर्न समस्या भयो। कृपया पुनः प्रयास गर्नुहोस्।');
      }
    } finally {
      setProfileLoading(false);
      setAuthReady(true);
    }
  }, []);

  useEffect(() => {
    void testFirestoreConnection();

    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      if (!firebaseUser) {
        setProfile(null);
        setEnrollments({});
        setInquiries([]);
        setProfileError(null);
        setProfileLoading(false);
        setAuthReady(true);
        return;
      }

      void loadLearnerWorkspace(firebaseUser);
    });

    return unsubscribe;
  }, [loadLearnerWorkspace]);

  const retryLoadUserData = useCallback(async () => {
    if (!user) return;
    await loadLearnerWorkspace(user);
  }, [user, loadLearnerWorkspace]);

  const signInWithGoogle = useCallback(async () => {
    setAuthBusy(true);
    setAuthNotice(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const code = (error as { code?: string })?.code;
      const host =
        typeof window !== 'undefined' && window.location?.hostname
          ? window.location.hostname
          : 'यो वेबसाइट';
      if (code === 'auth/popup-closed-by-user') {
        setAuthNotice('Google लगइन पपअप बन्द गरियो। पुनः प्रयास गर्न सक्नुहुन्छ।');
      } else if (code === 'auth/unauthorized-domain') {
        setAuthNotice(
          `यो डोमेन (${host}) Firebase Authentication मा अधिकृत (Authorized) छैन। Firebase Console → Authentication → Settings → Authorized domains मा "${host}" थप्नुहोस्। (${code})`
        );
      } else if (code === 'auth/popup-blocked') {
        setAuthNotice(
          `ब्राउजरले Google लगइन पपअप रोक्यो। कृपया पपअप अनुमति (Allow pop-ups) अन गरी पुनः प्रयास गर्नुहोस्। (${code})`
        );
      } else if (code === 'auth/cancelled-popup-request') {
        setAuthNotice(
          `पहिलेको लगइन अनुरोध रद्द भयो। कृपया एक पटक मात्र क्लिक गरी पुनः प्रयास गर्नुहोस्। (${code})`
        );
      } else if (code === 'auth/network-request-failed') {
        setAuthNotice(
          `इन्टरनेट जडान वा नेटवर्क समस्याले Google लगइन हुन सकेन। जडान जाँच गरी पुनः प्रयास गर्नुहोस्। (${code})`
        );
      } else if (code === 'auth/operation-not-allowed') {
        setAuthNotice(
          `Firebase Console मा Google Sign-In सक्षम (Enabled) गरिएको छैन। (${code})`
        );
      } else {
        setAuthNotice(
          code
            ? `Google बाट लगइन गर्न सकिएन। कृपया पुनः प्रयास गर्नुहोस्। (${code})`
            : 'Google बाट लगइन गर्न सकिएन। कृपया पुनः प्रयास गर्नुहोस्।'
        );
      }
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthBusy(true);
    try {
      await signOut(auth);
      setProfile(null);
      setEnrollments({});
      setInquiries([]);
      setAuthNotice(null);
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const assertCloudProfileReady = useCallback(() => {
    if (!user || !user.emailVerified) {
      throw new Error('क्लाउडमा विवरण सुरक्षित गर्न प्रमाणित Google खाताबाट लगइन गर्नुहोस्।');
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      throw new Error(
        'अफलाइन अवस्थामा क्लाउडमा सुरक्षित गर्न सकिँदैन; स्थानीय सिकाइ प्रगति भने सुरक्षित नै रहन्छ।'
      );
    }
    if (profileLoading) {
      throw new Error('तपाईँको प्रोफाइल विवरण लोड हुँदैछ। कृपया केही क्षण प्रतीक्षा गर्नुहोस्।');
    }
    if (!profile) {
      throw new Error(
        'प्रोफाइल विवरण उपलब्ध नभएकाले क्लाउडमा सुरक्षित गर्न सकिएन। कृपया प्रोफाइल पुनः लोड गर्नुहोस्।'
      );
    }
  }, [user, profileLoading, profile]);

  const updateLearnerPreferences = useCallback(
    async (updates: { learnerGroup?: LearnerGroupId; activeLevel?: LevelId }) => {
      assertCloudProfileReady();
      const uid = user!.uid;
      const userPath = `users/${uid}`;
      const payload: Record<string, unknown> = {
        updatedAt: serverTimestamp(),
      };
      if (updates.learnerGroup) payload.learnerGroup = updates.learnerGroup;
      if (updates.activeLevel) payload.activeLevel = updates.activeLevel;

      try {
        await updateDoc(doc(db, 'users', uid), payload).catch((error) => {
          if (isPermissionDeniedError(error)) {
            handleFirestoreError(error, OperationType.UPDATE, userPath);
          }
          throw error;
        });
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                ...(updates.learnerGroup ? { learnerGroup: updates.learnerGroup } : {}),
                ...(updates.activeLevel ? { activeLevel: updates.activeLevel } : {}),
              }
            : prev
        );
      } catch (err) {
        if (err instanceof Error && err.message.startsWith('{')) {
          setFatalError(err);
        }
        throw err;
      }
    },
    [assertCloudProfileReady, user]
  );

  const enrollInLevel = useCallback(
    async (levelId: LevelId) => {
      assertCloudProfileReady();
      const uid = user!.uid;
      const path = `users/${uid}/enrollments/${levelId}`;
      const existing = enrollments[levelId];
      if (existing) {
        await updateLearnerPreferences({ activeLevel: levelId });
        return;
      }

      const newEnrollment: LevelEnrollment = {
        userId: uid,
        levelId,
        status: 'enrolled',
        completedSteps: [],
        savedNotes: '',
      };

      try {
        await setDoc(doc(db, 'users', uid, 'enrollments', levelId), {
          ...newEnrollment,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }).catch((error) => {
          if (isPermissionDeniedError(error)) {
            handleFirestoreError(error, OperationType.CREATE, path);
          }
          throw error;
        });

        setEnrollments((prev) => ({ ...prev, [levelId]: newEnrollment }));
        await updateLearnerPreferences({ activeLevel: levelId });
      } catch (err) {
        if (err instanceof Error && err.message.startsWith('{')) {
          setFatalError(err);
        }
        throw err;
      }
    },
    [assertCloudProfileReady, user, enrollments, updateLearnerPreferences]
  );

  const toggleMethodStep = useCallback(
    async (levelId: LevelId, stepId: MethodStepId) => {
      assertCloudProfileReady();
      const uid = user!.uid;
      const existing = enrollments[levelId];
      const path = `users/${uid}/enrollments/${levelId}`;

      if (!existing) {
        const nextSteps: MethodStepId[] = [stepId];
        const created: LevelEnrollment = {
          userId: uid,
          levelId,
          status: 'enrolled',
          completedSteps: nextSteps,
          savedNotes: '',
        };
        try {
          await setDoc(doc(db, 'users', uid, 'enrollments', levelId), {
            ...created,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }).catch((error) => {
            if (isPermissionDeniedError(error)) {
              handleFirestoreError(error, OperationType.CREATE, path);
            }
            throw error;
          });
          setEnrollments((prev) => ({ ...prev, [levelId]: created }));
        } catch (err) {
          if (err instanceof Error && err.message.startsWith('{')) {
            setFatalError(err);
          }
          throw err;
        }
        return;
      }

      if (existing.status === 'completed') {
        return;
      }

      const hasStep = existing.completedSteps.includes(stepId);
      const nextSteps = hasStep
        ? existing.completedSteps.filter((s) => s !== stepId)
        : [...existing.completedSteps, stepId].slice(0, BLUEPRINT_LIMITS.MAX_STEPS);

      const nextStatus: LevelEnrollment['status'] =
        nextSteps.length === BLUEPRINT_LIMITS.MAX_STEPS
          ? 'completed'
          : nextSteps.length > 0
            ? 'in_progress'
            : 'enrolled';

      try {
        await updateDoc(doc(db, 'users', uid, 'enrollments', levelId), {
          completedSteps: nextSteps,
          status: nextStatus,
          updatedAt: serverTimestamp(),
        }).catch((error) => {
          if (isPermissionDeniedError(error)) {
            handleFirestoreError(error, OperationType.UPDATE, path);
          }
          throw error;
        });

        setEnrollments((prev) => ({
          ...prev,
          [levelId]: {
            ...existing,
            completedSteps: nextSteps,
            status: nextStatus,
          },
        }));
      } catch (err) {
        if (err instanceof Error && err.message.startsWith('{')) {
          setFatalError(err);
        }
        throw err;
      }
    },
    [assertCloudProfileReady, user, enrollments]
  );

  const saveLevelNotes = useCallback(
    async (levelId: LevelId, notes: string) => {
      assertCloudProfileReady();
      const uid = user!.uid;
      if (notes.length > BLUEPRINT_LIMITS.SAVED_NOTES_MAX) {
        throw new Error(`नोट अधिकतम ${BLUEPRINT_LIMITS.SAVED_NOTES_MAX} अक्षरभित्र हुनुपर्छ।`);
      }
      const trimmedNotes = notes.slice(0, BLUEPRINT_LIMITS.SAVED_NOTES_MAX);
      const existing = enrollments[levelId];
      const path = `users/${uid}/enrollments/${levelId}`;

      try {
        if (!existing) {
          const created: LevelEnrollment = {
            userId: uid,
            levelId,
            status: 'enrolled',
            completedSteps: [],
            savedNotes: trimmedNotes,
          };
          await setDoc(doc(db, 'users', uid, 'enrollments', levelId), {
            ...created,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }).catch((error) => {
            if (isPermissionDeniedError(error)) {
              handleFirestoreError(error, OperationType.CREATE, path);
            }
            throw error;
          });
          setEnrollments((prev) => ({ ...prev, [levelId]: created }));
        } else {
          await updateDoc(doc(db, 'users', uid, 'enrollments', levelId), {
            savedNotes: trimmedNotes,
            updatedAt: serverTimestamp(),
          }).catch((error) => {
            if (isPermissionDeniedError(error)) {
              handleFirestoreError(error, OperationType.UPDATE, path);
            }
            throw error;
          });
          setEnrollments((prev) => ({
            ...prev,
            [levelId]: {
              ...existing,
              savedNotes: trimmedNotes,
            },
          }));
        }
      } catch (err) {
        if (err instanceof Error && err.message.startsWith('{')) {
          setFatalError(err);
        }
        throw err;
      }
    },
    [assertCloudProfileReady, user, enrollments]
  );

  const submitInquiry = useCallback(
    async (input: InquiryInput) => {
      if (!user || !user.emailVerified) {
        throw new Error('सन्देश पठाउन प्रमाणित Google खाताबाट लगइन गर्नुहोस्।');
      }
      const uid = user.uid;
      if (!BLUEPRINT_LIMITS.VALID_ID_PATTERN.test(uid)) {
        throw new Error('अमान्य प्रयोगकर्ता पहिचान।');
      }
      const senderName = input.senderName.trim().slice(0, BLUEPRINT_LIMITS.SENDER_NAME_MAX);
      const message = input.message.trim().slice(0, BLUEPRINT_LIMITS.MESSAGE_MAX);

      if (
        senderName.length < BLUEPRINT_LIMITS.SENDER_NAME_MIN ||
        message.length < BLUEPRINT_LIMITS.MESSAGE_MIN
      ) {
        throw new Error('कृपया नाम र सन्देशको आवश्यक लम्बाइ पूरा गर्नुहोस्।');
      }

      const inquiriesPath = 'contactInquiries';
      try {
        const docRef = await addDoc(collection(db, 'contactInquiries'), {
          userId: uid,
          senderName,
          audienceRole: input.audienceRole,
          interestedLevel: input.interestedLevel,
          trainingMode: input.trainingMode,
          message,
          createdAt: serverTimestamp(),
        }).catch((error) => handleFirestoreError(error, OperationType.CREATE, inquiriesPath));

        const newRecord: ContactInquiryRecord = {
          id: docRef.id,
          userId: uid,
          senderName,
          audienceRole: input.audienceRole,
          interestedLevel: input.interestedLevel,
          trainingMode: input.trainingMode,
          message,
        };
        setInquiries((prev) => [newRecord, ...prev].slice(0, 10));
      } catch (err) {
        if (err instanceof Error && err.message.startsWith('{')) {
          setFatalError(err);
        }
        throw err;
      }
    },
    [user]
  );

  return (
    <AuthContext.Provider
      value={{
        authReady,
        profileLoading,
        profileError,
        user,
        profile,
        enrollments,
        inquiries,
        authBusy,
        authNotice,
        clearAuthNotice: () => setAuthNotice(null),
        retryLoadUserData,
        signInWithGoogle,
        signOutUser,
        updateLearnerPreferences,
        enrollInLevel,
        toggleMethodStep,
        saveLevelNotes,
        submitInquiry,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
