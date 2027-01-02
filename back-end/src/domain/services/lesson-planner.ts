import type { AskedQuestion, LessonCheck, LessonOutline, LessonStep } from "@/domain/entities/lesson-plan";
import type { AiUsage } from "@/domain/services/ai-usage";

export interface Planned<T> {
  readonly value: T;
  readonly usage: AiUsage;
}

export interface LessonOutlineRequest {
  readonly material: string;
  readonly language: string;
  readonly brain?: string;
}

export interface LessonStepRequest extends LessonOutlineRequest {
  readonly outline: LessonOutline;
  readonly step: number;
}

export interface LessonDrawingRequest extends LessonOutlineRequest {
  readonly planLanguage: string;
  readonly idea: string;
  readonly show: string;
  readonly unanswered: AskedQuestion | null;
}

export interface LessonHintRequest {
  readonly language: string;
  readonly planLanguage: string;
  readonly script: ReadonlyArray<string>;
  readonly question: string;
  readonly answer: string;
  readonly avoid: ReadonlyArray<string>;
  readonly brain?: string;
}

export interface LessonCheckRequest {
  readonly script: ReadonlyArray<string>;
  readonly check: LessonCheck;
  readonly brain?: string;
}

export interface LessonQuestionRequest extends LessonCheckRequest {
  readonly language: string;
  readonly planLanguage: string;
  readonly idea: string;
}

export interface LessonPlanner {
  outline(request: LessonOutlineRequest): Promise<Planned<LessonOutline>>;
  step(request: LessonStepRequest): Promise<Planned<LessonStep>>;
  drawing(request: LessonDrawingRequest): Promise<Planned<LessonStep>>;
  questionSaysBack(request: LessonCheckRequest): Promise<Planned<boolean>>;
  question(request: LessonQuestionRequest): Promise<Planned<LessonCheck | null>>;
  hintGivesAway(request: LessonCheckRequest): Promise<Planned<boolean>>;
  hint(request: LessonHintRequest): Promise<Planned<string>>;
}
