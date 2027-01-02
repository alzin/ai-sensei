import { LESSON_REST_AFTER_PAUSE_MS } from "@/lib/constants";

let restTimer: ReturnType<typeof setTimeout> | null = null;

export function cancelLessonRest(): void {
  if (restTimer === null) return;
  clearTimeout(restTimer);
  restTimer = null;
}

export function restLessonIfPauseLasts(rest: () => void): void {
  cancelLessonRest();
  restTimer = setTimeout(() => {
    restTimer = null;
    rest();
  }, LESSON_REST_AFTER_PAUSE_MS);
}
