import { ADVANCED_ASSESSMENTS_M0_M1, type AdvancedAssessmentEntry } from './advancedAssessmentsM0M1';
import { ADVANCED_ASSESSMENTS_M2_M3 } from './advancedAssessmentsM2M3';
import { ADVANCED_ASSESSMENTS_M4_M5 } from './advancedAssessmentsM4M5';
import { ADVANCED_ASSESSMENTS_M6_M7 } from './advancedAssessmentsM6M7';

export type { AdvancedAssessmentEntry };

const ACTIVE_ADVANCED_MODULE_INDEX_MAP: Record<number, number> = {
  0: 0,
  1: 1,
  3: 2,
  4: 3,
  5: 4,
  6: 5,
};

function remapAdvancedAssessmentEntry(
  entry: AdvancedAssessmentEntry
): AdvancedAssessmentEntry | null {
  const newModuleIndex = ACTIVE_ADVANCED_MODULE_INDEX_MAP[entry.moduleIndex];
  if (newModuleIndex === undefined) {
    return null;
  }
  if (newModuleIndex === entry.moduleIndex) {
    return entry;
  }

  const oldModulePrefix = `advanced-m${entry.moduleIndex}-`;
  const newModulePrefix = `advanced-m${newModuleIndex}-`;
  const oldQPrefix = `adv-m${entry.moduleIndex}-`;
  const newQPrefix = `adv-m${newModuleIndex}-`;

  return {
    ...entry,
    moduleIndex: newModuleIndex,
    lessonId: entry.lessonId.startsWith(oldModulePrefix)
      ? `${newModulePrefix}${entry.lessonId.slice(oldModulePrefix.length)}`
      : entry.lessonId,
    assessmentQuestions: entry.assessmentQuestions.map((q) => ({
      ...q,
      id: q.id.startsWith(oldQPrefix) ? `${newQPrefix}${q.id.slice(oldQPrefix.length)}` : q.id,
    })),
  };
}

/**
 * Approved 15-question assessments for the 26 active Advanced lessons outside
 * ENRICHED_LESSONS (m0-l4 and Modules 02..06).
 * Hidden modules (old Module 03: RAG and old Module 08: AI Automation) are excluded
 * and remaining modules are sequentially remapped to m0..m5.
 */
export const ADVANCED_MODULE_ASSESSMENTS: Record<string, AdvancedAssessmentEntry> = Object.fromEntries(
  [
    ...ADVANCED_ASSESSMENTS_M0_M1,
    ...ADVANCED_ASSESSMENTS_M2_M3,
    ...ADVANCED_ASSESSMENTS_M4_M5,
    ...ADVANCED_ASSESSMENTS_M6_M7,
  ]
    .map(remapAdvancedAssessmentEntry)
    .filter((entry): entry is AdvancedAssessmentEntry => entry !== null)
    .map((entry) => [entry.lessonId, entry])
);
