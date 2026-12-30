import { MAX_LESSON_PAGES } from "@/config/constant.config";

export function normalizeLessonPages(
  requested: ReadonlyArray<number>,
  pageCount: number
): number[] {
  return Array.from(new Set(requested))
    .filter((pageNumber) => pageNumber >= 1 && pageNumber <= pageCount)
    .sort((a, b) => a - b)
    .slice(0, MAX_LESSON_PAGES);
}
