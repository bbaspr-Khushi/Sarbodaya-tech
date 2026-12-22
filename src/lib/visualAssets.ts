import { LevelId } from '../data/platformContent';

/**
 * Generated visual assets for the redesigned Ai Sikau UI.
 * Kept separate from platformContent.ts so curriculum data remains completely untouched.
 */
export const REDESIGN_ASSETS = {
  heroCompanion: '/src/assets/images/hero_ai_companion_1797911278470.jpg',
  quizHeader: '/src/assets/images/quiz_header_ai_1797911281242.jpg',
  levelCardImage: {
    basic: '/src/assets/images/course_basic_ai_1797911278547.jpg',
    intermediate: '/src/assets/images/course_intermediate_ai_1797911279530.jpg',
    advanced: '/src/assets/images/course_advanced_ai_1797911281300.jpg',
  } as Record<LevelId, string>,
} as const;

export const LEVEL_ACCENT_META: Record<
  LevelId,
  {
    badgeLabel: string;
    accentColor: string;
    surfaceTint: string;
    borderHover: string;
    buttonBg: string;
    buttonHover: string;
    pillText: string;
    barColor: string;
    ringColor: string;
  }
> = {
  basic: {
    badgeLabel: 'BASIC',
    accentColor: '#0EA5E9',
    surfaceTint: 'bg-[#F0F9FF]',
    borderHover: 'hover:border-[#0EA5E9]/60',
    buttonBg: 'bg-[#2563EB]',
    buttonHover: 'hover:bg-[#1D4ED8]',
    pillText: 'text-[#0284C7]',
    barColor: 'bg-[#0EA5E9]',
    ringColor: 'focus-visible:ring-[#0EA5E9]',
  },
  intermediate: {
    badgeLabel: 'INTERMEDIATE',
    accentColor: '#2563EB',
    surfaceTint: 'bg-[#EFF6FF]',
    borderHover: 'hover:border-[#2563EB]/60',
    buttonBg: 'bg-[#2563EB]',
    buttonHover: 'hover:bg-[#1D4ED8]',
    pillText: 'text-[#2563EB]',
    barColor: 'bg-[#2563EB]',
    ringColor: 'focus-visible:ring-[#2563EB]',
  },
  advanced: {
    badgeLabel: 'ADVANCED',
    accentColor: '#8B5CF6',
    surfaceTint: 'bg-[#F5F3FF]',
    borderHover: 'hover:border-[#8B5CF6]/60',
    buttonBg: 'bg-[#7C3AED]',
    buttonHover: 'hover:bg-[#6D28D9]',
    pillText: 'text-[#7C3AED]',
    barColor: 'bg-[#8B5CF6]',
    ringColor: 'focus-visible:ring-[#8B5CF6]',
  },
};
