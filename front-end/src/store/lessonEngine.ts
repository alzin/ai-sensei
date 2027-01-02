import type { GuessedCode } from "@/lib/board/outputGuess";
import { duplexLesson } from "./duplexLesson";
import type { SendOptions } from "./lessonCall";
import type { LessonRestart } from "./lessonPlace";
import { liveLesson } from "./liveLesson";
import { useSessionStore } from "./sessionStore";

export interface LessonEngine {
  start(): Promise<void>;
  restart(reason: LessonRestart): void;
  stop(): void;
  sendText(text: string, options?: SendOptions): boolean;
  guessedOnBoard(note: string, settled: boolean): void;
  walkThrough(block: GuessedCode): boolean;
  setMicMuted(muted: boolean): void;
  setPaused(paused: boolean): void;
  rest(): void;
}

export function lessonEngine(): LessonEngine {
  return useSessionStore.getState().duplexCall ? duplexLesson : liveLesson;
}
