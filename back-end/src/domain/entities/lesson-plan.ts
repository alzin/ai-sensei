export interface LessonOutlineStep {
  readonly title: string;
  readonly page: number;
  readonly idea: string;
  readonly visual: string;
  readonly check: boolean;
}

export interface LessonOutline {
  readonly language: string;
  readonly topic: string;
  readonly steps: ReadonlyArray<LessonOutlineStep>;
}

export interface LessonBoard {
  readonly tool: string;
  readonly args: Record<string, unknown>;
}

export interface LessonCheck {
  readonly question: string;
  readonly answer: string;
  readonly hint: string;
}

export type AskedQuestion = Pick<LessonCheck, "question" | "answer">;

export interface LessonStep {
  readonly board: LessonBoard;
  readonly script: ReadonlyArray<string>;
  readonly check: LessonCheck | null;
  readonly quote: string | null;
}
