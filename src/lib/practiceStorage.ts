import { BLUEPRINT_LIMITS, LevelId } from '../data/platformContent';

export interface PracticeSubmissionPayload {
  promptText?: string;
  selectedOptionIds?: string[];
  explanationText?: string;
  documentFields?: Record<string, string>;
  workflowOrder?: string[];
  checkedChecklistIds?: string[];
  reflectionLearned?: string;
  reflectionApply?: string;
}

export interface PracticeFeedback {
  status: 'strong' | 'needs_polish';
  headline: string;
  strengths: string[];
  improvements: string[];
  nextStep: string;
  modelGuidance?: string;
}

export interface PracticeSubmissionState {
  activityId: string;
  levelId: LevelId;
  payload: PracticeSubmissionPayload;
  submitted: boolean;
  completed: boolean;
  feedback: PracticeFeedback | null;
  updatedAt: string;
}

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

const STORAGE_PREFIX = 'aisikau_practice_v1_';

function getBrowserStorage(): StorageLike | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function getPracticeStorageKey(uid: string): string | null {
  if (!uid || !BLUEPRINT_LIMITS.VALID_ID_PATTERN.test(uid)) {
    return null;
  }
  return `${STORAGE_PREFIX}${uid}`;
}

export function loadUserPracticeMap(
  uid: string | null | undefined,
  storage: StorageLike | null = getBrowserStorage()
): Record<string, PracticeSubmissionState> {
  if (!uid || !storage) return {};
  const key = getPracticeStorageKey(uid);
  if (!key) return {};
  try {
    const raw = storage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const safeMap: Record<string, PracticeSubmissionState> = {};
    for (const [entryId, entryValue] of Object.entries(parsed as Record<string, unknown>)) {
      if (
        entryValue &&
        typeof entryValue === 'object' &&
        !Array.isArray(entryValue) &&
        typeof (entryValue as PracticeSubmissionState).activityId === 'string'
      ) {
        const record = entryValue as PracticeSubmissionState;
        safeMap[entryId] = {
          activityId: record.activityId,
          levelId: record.levelId,
          payload:
            record.payload && typeof record.payload === 'object' ? record.payload : {},
          submitted: Boolean(record.submitted),
          completed: Boolean(record.completed),
          feedback: record.feedback ?? null,
          updatedAt:
            typeof record.updatedAt === 'string'
              ? record.updatedAt
              : new Date().toISOString(),
        };
      }
    }
    return safeMap;
  } catch {
    return {};
  }
}

export function saveUserPracticeEntry(
  uid: string | null | undefined,
  activityId: string,
  entry: PracticeSubmissionState,
  storage: StorageLike | null = getBrowserStorage()
): Record<string, PracticeSubmissionState> {
  if (!uid || !storage) return {};
  const key = getPracticeStorageKey(uid);
  if (!key) return {};
  const current = loadUserPracticeMap(uid, storage);
  const next = {
    ...current,
    [activityId]: {
      ...entry,
      updatedAt: new Date().toISOString(),
    },
  };
  try {
    storage.setItem(key, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors gracefully
  }
  return next;
}

export function removeUserPracticeEntry(
  uid: string | null | undefined,
  activityId: string,
  storage: StorageLike | null = getBrowserStorage()
): Record<string, PracticeSubmissionState> {
  if (!uid || !storage) return {};
  const key = getPracticeStorageKey(uid);
  if (!key) return {};
  const current = loadUserPracticeMap(uid, storage);
  const next = { ...current };
  delete next[activityId];
  try {
    if (Object.keys(next).length === 0) {
      storage.removeItem(key);
    } else {
      storage.setItem(key, JSON.stringify(next));
    }
  } catch {
    // Ignore storage errors gracefully
  }
  return next;
}

export function buildReflectionNoteSnippet(
  activityTitle: string,
  learned: string,
  applyPlan: string,
  existingNotes = ''
): string {
  const cleanTitle = activityTitle.trim();
  const cleanLearned = learned.trim();
  const cleanApply = applyPlan.trim();
  const parts = [`[अभ्यास: ${cleanTitle}]`];
  if (cleanLearned) parts.push(`सिकेको: ${cleanLearned}`);
  if (cleanApply) parts.push(`प्रयोग योजना: ${cleanApply}`);
  const snippet = parts.join(' | ');
  const trimmedExisting = existingNotes.trim();
  const combined = trimmedExisting ? `${trimmedExisting}\n${snippet}` : snippet;
  return combined.slice(0, BLUEPRINT_LIMITS.SAVED_NOTES_MAX);
}
