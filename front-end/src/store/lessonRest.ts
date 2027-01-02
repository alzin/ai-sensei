import { COUNTED_LESSON_REST_AFTER_PAUSE_MS, LESSON_REST_AFTER_PAUSE_MS } from "@/lib/constants";

let restTimer: ReturnType<typeof setTimeout> | null = null;

export function cancelLessonRest(): void {
  if (restTimer === null) return;
  clearTimeout(restTimer);
  restTimer = null;
}

export function restLessonIfPauseLasts(rest: () => void, counted = false): void {
  cancelLessonRest();
  restTimer = setTimeout(() => {
    restTimer = null;
    rest();
  }, counted ? COUNTED_LESSON_REST_AFTER_PAUSE_MS : LESSON_REST_AFTER_PAUSE_MS);
}
