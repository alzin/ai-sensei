import { nextBeatIn, wrapUpIn, type RunningMinutes } from "@/lib/lessonMinutes";
import type { CountedLesson, LessonBeat } from "@/services/liveApi";

const SETTLED_BEAT_SECONDS = 3;
const MISSED_BEAT_RETRY_SECONDS = 5;

type Timer = ReturnType<typeof setTimeout>;

export interface LessonClockHandlers {
  onRunningOut: () => void;
  onFinished: () => void;
  onElsewhere: () => void;
}

export interface LessonClockParts {
  beat: (lessonId: string) => Promise<LessonBeat | null>;
  finish: (lessonId: string) => Promise<void>;
  finishOnLeave: (lessonId: string) => void;
  show: (running: RunningMinutes | null) => void;
  refreshAccount: () => void;
}

export class LessonClock {
  private lessonId: string | null = null;
  private beatTimer: Timer | undefined;
  private wrapUpTimer: Timer | undefined;
  private wrappedUp = false;
  private handlers: LessonClockHandlers | null = null;
  private readonly leavePage = () => {
    if (this.lessonId) this.parts.finishOnLeave(this.lessonId);
  };

  constructor(private readonly parts: LessonClockParts) { }

  lesson(): string | null {
    return this.lessonId;
  }

  begin(counted: CountedLesson | null, handlers: LessonClockHandlers): void {
    this.forget();
    if (!counted) return;
    this.lessonId = counted.lessonId;
    this.handlers = handlers;
    this.wrappedUp = false;
    window.addEventListener("pagehide", this.leavePage);
    this.show(counted.secondsLeft);
    this.beatIn(Math.min(SETTLED_BEAT_SECONDS, nextBeatIn(counted.secondsLeft)));
  }

  finish(): void {
    const lessonId = this.lessonId;
    this.forget();
    if (!lessonId) return;
    void this.parts.finish(lessonId).then(this.parts.refreshAccount);
  }

  private async beat(): Promise<void> {
    const lessonId = this.lessonId;
    if (!lessonId) return;
    const beat = await this.parts.beat(lessonId);
    if (this.lessonId !== lessonId) return;
    if (beat) this.heard(beat);
    else this.beatIn(MISSED_BEAT_RETRY_SECONDS);
  }

  private heard({ state, secondsLeft }: LessonBeat): void {
    if (state === "running") {
      this.show(secondsLeft);
      this.beatIn(nextBeatIn(secondsLeft));
      return;
    }
    const handlers = this.handlers;
    this.forget();
    this.parts.refreshAccount();
    if (state === "elsewhere") handlers?.onElsewhere();
    else if (state === "finished") handlers?.onFinished();
  }

  private show(secondsLeft: number): void {
    this.parts.show({ secondsLeft, asOf: Date.now() });
    clearTimeout(this.wrapUpTimer);
    const wait = wrapUpIn(secondsLeft);
    if (wait === null || this.wrappedUp) return;
    this.wrapUpTimer = setTimeout(() => {
      this.wrappedUp = true;
      this.handlers?.onRunningOut();
    }, wait * 1000);
  }

  private beatIn(seconds: number): void {
    clearTimeout(this.beatTimer);
    this.beatTimer = setTimeout(() => void this.beat(), seconds * 1000);
  }

  private forget(): void {
    clearTimeout(this.beatTimer);
    clearTimeout(this.wrapUpTimer);
    window.removeEventListener("pagehide", this.leavePage);
    if (this.lessonId) this.parts.show(null);
    this.lessonId = null;
    this.handlers = null;
  }
}
