export const MAX_LESSON_PAGES = 5;

export interface TutorGenerationProfile {
    reasoningEffort: string;
    historyWindow: number;
    maxOutputTokens: number;
}

export const NORMAL_GENERATION: TutorGenerationProfile = {
    reasoningEffort: "low",
    historyWindow: 8,
    maxOutputTokens: 700
};

/**
 * Pages read right after an upload, so a lesson that starts at the beginning
 * opens without a wait. Every other page is read only when a learner picks it.
 */
export const PREREAD_PAGE_COUNT = MAX_LESSON_PAGES;

export function prereadPages(pageCount: number): number[] {
  const count = Math.max(0, Math.min(Math.floor(pageCount) || 0, PREREAD_PAGE_COUNT));
  return Array.from({ length: count }, (_, index) => index + 1);
}
