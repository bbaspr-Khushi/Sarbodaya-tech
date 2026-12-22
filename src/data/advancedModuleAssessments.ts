import { ADVANCED_ASSESSMENTS_M0_M1, type AdvancedAssessmentEntry } from './advancedAssessmentsM0M1';
import { ADVANCED_ASSESSMENTS_M2_M3 } from './advancedAssessmentsM2M3';
import { ADVANCED_ASSESSMENTS_M4_M5 } from './advancedAssessmentsM4M5';
import { ADVANCED_ASSESSMENTS_M6_M7 } from './advancedAssessmentsM6M7';

export type { AdvancedAssessmentEntry };

/**
 * Approved 15-question assessments for the 36 Advanced lessons not yet expanded
 * into full multi-page ENRICHED_LESSONS modules (m0-l4 and Modules 02..08).
 * Preserves CoursePlayer's ENRICHED_LESSONS boundary while giving all 8 Advanced modules
 * (all 40 lessons) full module-level assessment coverage.
 */
export const ADVANCED_MODULE_ASSESSMENTS: Record<string, AdvancedAssessmentEntry> = Object.fromEntries(
  [
    ...ADVANCED_ASSESSMENTS_M0_M1,
    ...ADVANCED_ASSESSMENTS_M2_M3,
    ...ADVANCED_ASSESSMENTS_M4_M5,
    ...ADVANCED_ASSESSMENTS_M6_M7,
  ].map((entry) => [entry.lessonId, entry])
);
