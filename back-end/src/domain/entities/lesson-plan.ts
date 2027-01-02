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

export interface LineSpan {
  readonly first: number;
  readonly last: number;
}

export interface WalkStep extends LineSpan {
  readonly said: string;
  readonly prints: string;
}

export interface OutputGuess {
  readonly prints: string;
  readonly walk: ReadonlyArray<WalkStep>;
}

export interface LessonStep {
  readonly board: LessonBoard;
  readonly script: ReadonlyArray<string>;
  readonly lines?: ReadonlyArray<LineSpan>;
  readonly guess?: OutputGuess;
  readonly check: LessonCheck | null;
  readonly quote: string | null;
}
