import type { LessonPlanRequest } from "@/services/lessonPlanApi";
import type { LessonPlanSource } from "./LessonPlanBook";

const OUTLINES_KEPT = 8;
const STEPS_KEPT = 48;

function remembered<Request, Answer>(
  ask: (request: Request) => Promise<Answer | null>,
  keyOf: (request: Request) => string,
  kept: number
): (request: Request) => Promise<Answer | null> {
  const answers = new Map<string, Promise<Answer | null>>();
  return (request) => {
    const key = keyOf(request);
    const known = answers.get(key);
    if (known) return known;
    const asking: Promise<Answer | null> = ask(request).then((answer) => {
      if (answer === null && answers.get(key) === asking) answers.delete(key);
      return answer;
    });
    answers.set(key, asking);
    for (const oldest of answers.keys()) {
      if (answers.size <= kept) break;
      answers.delete(oldest);
    }
    return asking;
  };
}

function lessonKey(request: LessonPlanRequest): string {
  return JSON.stringify([
    request.documentId,
    request.selectedPages,
    request.language,
    request.teacherAsks,
    request.brain ?? ""
  ]);
}

export function rememberingPlans(source: LessonPlanSource): LessonPlanSource {
  return {
    outline: remembered(source.outline, lessonKey, OUTLINES_KEPT),
    step: remembered(
      source.step,
      (request) => `${lessonKey(request)}|${request.step}|${JSON.stringify(request.outline)}`,
      STEPS_KEPT
    )
  };
}
