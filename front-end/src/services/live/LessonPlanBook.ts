import {
  saysTheAnswer,
  saysTheHint,
  type LessonCheck,
  type LessonOutline,
  type LessonStep,
  type PlanProgress
} from "@/lib/lessonPlan";
import type { LessonPlanRequest, LessonStepRequest } from "@/services/lessonPlanApi";

export interface LessonPlanSource {
  outline: (request: LessonPlanRequest) => Promise<LessonOutline | null>;
  step: (request: LessonStepRequest) => Promise<LessonStep | null>;
}

const TURN_THAT_ASKS = 1;

function within<T>(pending: Promise<T | null>, waitMs: number): Promise<T | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), waitMs);
    void pending.then((value) => {
      clearTimeout(timer);
      resolve(value);
    });
  });
}

export class LessonPlanBook {
  private key = "";
  private request: LessonPlanRequest | null = null;
  private outlining: Promise<LessonOutline | null> = Promise.resolve(null);
  private outline: LessonOutline | null = null;
  private given: LessonOutline | null = null;
  private steps = new Map<number, Promise<LessonStep | null>>();
  private lastStarted = 0;
  private lastFinished = 0;
  private drawings = new Map<number, string>();
  private asked: LessonCheck | null = null;
  private spokenSinceAsking = 0;
  private learnerWaits = false;
  private hinted = false;
  private settled = false;

  constructor(private readonly source: LessonPlanSource) {}

  open(request: LessonPlanRequest, fromTheStart: boolean): void {
    const key = JSON.stringify([request.documentId, request.selectedPages, request.language, request.teacherAsks]);
    this.given = null;
    if (key === this.key && this.outline) {
      if (fromTheStart) this.forgetProgress();
      return;
    }
    this.key = key;
    this.request = request;
    this.outline = null;
    this.steps = new Map();
    this.forgetProgress();
    this.outlining = this.source.outline(request).then((outline) => {
      if (key !== this.key) return null;
      this.outline = outline;
      if (outline) this.prepareFrom(1);
      return outline;
    });
  }

  async outlineWithin(waitMs: number): Promise<LessonOutline | null> {
    const key = this.key;
    const outline = this.outline ?? (await within(this.outlining, waitMs));
    if (key !== this.key) return null;
    this.given = outline;
    return outline;
  }

  outlineIfReady(): LessonOutline | null {
    this.given = this.outline;
    return this.outline;
  }

  givenOutline(): LessonOutline | null {
    return this.given;
  }

  progress(): PlanProgress {
    return { started: this.lastStarted, finished: this.lastFinished, unanswered: this.unanswered() };
  }

  ask(check: LessonCheck | null): void {
    this.asked = check;
    this.spokenSinceAsking = 0;
    this.learnerWaits = false;
    this.hinted = false;
    this.settled = false;
  }

  askAgain(): void {
    if (this.unanswered()) this.spokenSinceAsking = 0;
  }

  learnerSpoke(): void {
    this.learnerWaits = true;
  }

  teacherSpoke(): void {
    this.spokenSinceAsking += 1;
    this.learnerWaits = false;
  }

  hintJustSaid(said: string): LessonCheck | null {
    if (!this.asked || !this.learnerWaits || this.settled) return null;
    if (!this.hinted && saysTheHint(said, this.asked)) {
      this.hinted = true;
      return this.asked;
    }
    if (this.hinted || saysTheAnswer(said, this.asked.answer)) this.settled = true;
    return null;
  }

  hintGiven(): void {
    this.hinted = true;
  }

  stillAsked(): LessonCheck | null {
    return this.settled ? null : this.asked;
  }

  feedbackOwedOn(): LessonCheck | null {
    return this.learnerWaits ? this.asked : null;
  }

  private unanswered(): LessonCheck | null {
    return this.spokenSinceAsking > TURN_THAT_ASKS ? null : this.asked;
  }

  start(step: number): void {
    this.lastStarted = step;
    this.prepareFrom(step);
  }

  finish(step: number): void {
    this.lastFinished = step;
  }

  drawingOf(step: number): string | undefined {
    return this.drawings.get(step);
  }

  drew(step: number, blockId: string): void {
    this.drawings.set(step, blockId);
  }

  private forgetProgress(): void {
    this.lastStarted = 0;
    this.lastFinished = 0;
    this.drawings = new Map();
    this.ask(null);
  }

  stepWithin(step: number, waitMs: number): Promise<LessonStep | null> {
    return within(this.prepare(step), waitMs);
  }

  private prepareFrom(step: number): void {
    const steps = this.steps;
    void this.prepare(step).then(() => {
      if (steps === this.steps) void this.prepare(step + 1);
    });
  }

  private prepare(step: number): Promise<LessonStep | null> {
    const outline = this.outline;
    const request = this.request;
    if (!outline || !request || step < 1 || step > outline.steps.length) return Promise.resolve(null);
    const ready = this.steps.get(step);
    if (ready) return ready;
    const steps = this.steps;
    const preparing = this.source.step({ ...request, outline, step }).then((prepared) => {
      if (!prepared && steps.get(step) === preparing) steps.delete(step);
      return prepared;
    });
    steps.set(step, preparing);
    return preparing;
  }
}
