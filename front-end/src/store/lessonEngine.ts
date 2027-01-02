import { duplexLesson } from "./duplexLesson";
import type { SendOptions } from "./lessonCall";
import { liveLesson } from "./liveLesson";
import { useSessionStore } from "./sessionStore";

export interface LessonEngine {
  start(): Promise<void>;
  restart(reason: "pages" | "settings"): void;
  stop(): void;
  sendText(text: string, options?: SendOptions): void;
  setMicMuted(muted: boolean): void;
  setPaused(paused: boolean): void;
}

export function lessonEngine(): LessonEngine {
  return useSessionStore.getState().duplexCall ? duplexLesson : liveLesson;
}
