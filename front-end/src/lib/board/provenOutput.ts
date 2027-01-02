import type { LessonStep } from "@/lib/lessonPlan";
import { isRightGuess } from "./outputGuess";
import { canRun, runJavaScript } from "./runCode";

export async function withProvenOutput(step: LessonStep, run = runJavaScript): Promise<LessonStep> {
  const { language, code } = step.board.args;
  if (!step.guess || typeof language !== "string" || typeof code !== "string" || !canRun(language)) return step;
  const ran = await run(code);
  if (ran.problem === "unavailable") return step;
  if (ran.problem === "none" && isRightGuess(ran.output, step.guess.prints)) return step;
  return { ...step, guess: undefined, check: null };
}
