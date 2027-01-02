import type { LessonMove, LessonMoveKind } from "@/domain/services/lesson-director";

export interface ChosenMove {
  readonly move?: unknown;
  readonly step?: unknown;
  readonly idea?: unknown;
  readonly show?: unknown;
}

const KINDS: ReadonlySet<string> = new Set<LessonMoveKind>([
  "next",
  "step",
  "draw",
  "walk",
  "go",
  "end",
  "reply"
]);

const SIMPLE = (kind: LessonMoveKind): LessonMove => ({ kind, step: null, idea: "", show: "" });

function textOf(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function lessonMoveFrom(chosen: ChosenMove, stepCount: number, walkReady = false): LessonMove {
  const kind = typeof chosen.move === "string" && KINDS.has(chosen.move) ? (chosen.move as LessonMoveKind) : "reply";
  if (kind === "walk" && !walkReady) return SIMPLE("reply");
  if (kind === "step") {
    const step = Number(chosen.step);
    return Number.isInteger(step) && step >= 1 && step <= stepCount ? { ...SIMPLE("step"), step } : SIMPLE("next");
  }
  if (kind === "draw") {
    const idea = textOf(chosen.idea);
    const show = textOf(chosen.show) || idea;
    return idea ? { kind, step: null, idea, show } : SIMPLE("reply");
  }
  if (kind === "go") {
    const idea = textOf(chosen.idea);
    return idea ? { ...SIMPLE("go"), idea } : SIMPLE("reply");
  }
  return SIMPLE(kind);
}
