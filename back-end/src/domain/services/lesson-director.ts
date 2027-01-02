import type { AskedQuestion } from "@/domain/entities/lesson-plan";
import type { Planned } from "@/domain/services/lesson-planner";

export type LessonMoveKind = "next" | "step" | "draw" | "walk" | "go" | "end" | "reply";

export interface LessonMove {
  readonly kind: LessonMoveKind;
  readonly step: number | null;
  readonly idea: string;
  readonly show: string;
}

export interface SpokenLine {
  readonly speaker: "teacher" | "learner";
  readonly text: string;
}

export interface LessonMoveRequest {
  readonly language: string;
  readonly planLanguage: string;
  readonly topic: string;
  readonly steps: ReadonlyArray<string>;
  readonly onBoard: number;
  readonly asked: AskedQuestion | null;
  readonly walkReady: boolean;
  readonly spoken: ReadonlyArray<SpokenLine>;
  readonly brain?: string;
}

export interface LessonDirector {
  move(request: LessonMoveRequest): Promise<Planned<LessonMove>>;
}
