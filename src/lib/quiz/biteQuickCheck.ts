import type { LevelId } from '../../data/platformContent';
import {
  PROTOTYPE_QUIZ_QUESTIONS,
  type PrototypeDifficulty,
  type PrototypeQuizQuestion,
} from '../../data/quizPrototypeData';

export const BITE_CHECK_PASS_THRESHOLD = 70;
const STORAGE_PREFIX = 'ai_sikau_bite_checks_v1_';

export type BiteCheckStatus = 'pending' | 'passed' | 'skipped';

export interface BiteCheckRecord {
  status: BiteCheckStatus;
  bestScorePercent: number;
  lastCorrectCount: number;
  lastTotalCount: number;
  attempts: number;
  updatedAt: string;
}

export type BiteCheckMap = Record<string, BiteCheckRecord>;

export interface BiteCheckScoreResult {
  correctCount: number;
  totalCount: number;
  scorePercent: number;
  passed: boolean;
}

export function buildLessonBiteKey(lessonId: string, biteId: string): string {
  return `${lessonId}__${biteId}`;
}

function difficultyRank(diff: PrototypeDifficulty): number {
  switch (diff) {
    case 'easy':
      return 0;
    case 'medium':
      return 1;
    case 'challenging':
      return 2;
    default:
      return 1;
  }
}

function buildBalancedPool(questions: PrototypeQuizQuestion[]): PrototypeQuizQuestion[] {
  const buckets: PrototypeQuizQuestion[][] = [[], [], []];
  for (const q of questions) {
    buckets[difficultyRank(q.difficulty)].push(q);
  }

  const interleaved: PrototypeQuizQuestion[] = [];
  let cursor = 0;
  let added = true;
  while (added) {
    added = false;
    for (const bucket of buckets) {
      if (cursor < bucket.length) {
        interleaved.push(bucket[cursor]);
        added = true;
      }
    }
    cursor += 1;
  }
  return interleaved;
}

export function computeBitePartitionSizes(totalQuestions: number, biteCount: number): number[] {
  if (biteCount <= 0) return [];
  if (totalQuestions <= 0) return Array(biteCount).fill(0);

  if (biteCount <= 3) {
    const perBite = Math.min(5, Math.max(3, Math.floor(totalQuestions / biteCount)));
    return Array(biteCount).fill(Math.min(perBite, totalQuestions));
  }

  const base = Math.floor(totalQuestions / biteCount);
  const remainder = totalQuestions % biteCount;

  return Array.from({ length: biteCount }, (_, idx) => {
    const raw = base + (idx < remainder ? 1 : 0);
    return Math.min(5, Math.max(3, raw));
  });
}

/**
 * Returns 3-5 deterministic, topic-matched questions from the existing question bank
 * for a specific Learn sub-card bite. Never pulls from the final certificate portal exam.
 */
export function getQuestionsForLearnBite(
  levelId: LevelId,
  lessonId: string,
  biteIds: string[],
  targetBiteId: string
): PrototypeQuizQuestion[] {
  const biteIdx = biteIds.indexOf(targetBiteId);
  if (biteIdx < 0 || biteIds.length === 0) return [];

  const levelPool = (PROTOTYPE_QUIZ_QUESTIONS[levelId] ?? []).filter(
    (q) => q.type !== 'multiple_select'
  );
  const lessonMatches = levelPool.filter((q) => q.id.startsWith(`${lessonId}-`));

  let sourceQuestions = lessonMatches;
  if (sourceQuestions.length < 3) {
    const modMatch = lessonId.match(/-m(\d+)-/);
    const modIdx = modMatch ? Number(modMatch[1]) : NaN;
    if (Number.isFinite(modIdx)) {
      const moduleMatches = levelPool.filter((q) => q.moduleIndex === modIdx);
      sourceQuestions = moduleMatches.length >= 3 ? moduleMatches : levelPool;
    } else {
      sourceQuestions = levelPool;
    }
  }

  if (sourceQuestions.length === 0) return [];

  const balanced = buildBalancedPool(sourceQuestions);
  const sizes = computeBitePartitionSizes(balanced.length, biteIds.length);
  const targetSize = sizes[biteIdx] ?? 3;

  let start = 0;
  for (let i = 0; i < biteIdx; i += 1) {
    start += sizes[i] ?? 0;
  }

  const result: PrototypeQuizQuestion[] = [];
  for (let offset = 0; offset < targetSize; offset += 1) {
    const q = balanced[(start + offset) % balanced.length];
    if (q && !result.some((existing) => existing.id === q.id)) {
      result.push(q);
    }
  }

  return result;
}

export function scoreBiteQuickCheck(
  questions: PrototypeQuizQuestion[],
  selectedAnswers: Record<string, number>
): BiteCheckScoreResult {
  const totalCount = questions.length;
  if (totalCount === 0) {
    return { correctCount: 0, totalCount: 0, scorePercent: 0, passed: false };
  }

  let correctCount = 0;
  for (const q of questions) {
    if (selectedAnswers[q.id] === q.correctOptionIndex) {
      correctCount += 1;
    }
  }

  const scorePercent = Math.round((correctCount / totalCount) * 100);
  return {
    correctCount,
    totalCount,
    scorePercent,
    passed: scorePercent >= BITE_CHECK_PASS_THRESHOLD,
  };
}

function getStorageKey(actorId: string | null | undefined): string {
  const safeActor = actorId && actorId.trim() ? actorId.trim() : 'guest';
  return `${STORAGE_PREFIX}${safeActor}`;
}

export function loadBiteCheckMap(actorId: string | null | undefined): BiteCheckMap {
  if (typeof window === 'undefined' || !window.localStorage) {
    return {};
  }
  try {
    const raw = window.localStorage.getItem(getStorageKey(actorId));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    return parsed as BiteCheckMap;
  } catch {
    return {};
  }
}

export function saveBiteCheckMap(actorId: string | null | undefined, map: BiteCheckMap): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.setItem(getStorageKey(actorId), JSON.stringify(map));
  } catch {
    // Ignore storage quota or iframe restriction errors safely
  }
}

export function applyBiteCheckResult(
  prevMap: BiteCheckMap,
  lessonId: string,
  biteId: string,
  result: BiteCheckScoreResult,
  nowIso: string = new Date().toISOString()
): BiteCheckMap {
  const key = buildLessonBiteKey(lessonId, biteId);
  const existing = prevMap[key];
  const wasPassed = existing?.status === 'passed';
  const nextStatus: BiteCheckStatus = wasPassed || result.passed ? 'passed' : 'pending';
  const nextBest = Math.max(existing?.bestScorePercent ?? 0, result.scorePercent);

  return {
    ...prevMap,
    [key]: {
      status: nextStatus,
      bestScorePercent: nextBest,
      lastCorrectCount: result.correctCount,
      lastTotalCount: result.totalCount,
      attempts: (existing?.attempts ?? 0) + 1,
      updatedAt: nowIso,
    },
  };
}

export function applyBiteCheckSkip(
  prevMap: BiteCheckMap,
  lessonId: string,
  biteId: string,
  nowIso: string = new Date().toISOString()
): BiteCheckMap {
  const key = buildLessonBiteKey(lessonId, biteId);
  const existing = prevMap[key];
  // Never downgrade a previously passed bite when a learner revisits and skips
  if (existing?.status === 'passed') {
    return prevMap;
  }

  return {
    ...prevMap,
    [key]: {
      status: 'skipped',
      bestScorePercent: existing?.bestScorePercent ?? 0,
      lastCorrectCount: existing?.lastCorrectCount ?? 0,
      lastTotalCount: existing?.lastTotalCount ?? 0,
      attempts: existing?.attempts ?? 0,
      updatedAt: nowIso,
    },
  };
}
