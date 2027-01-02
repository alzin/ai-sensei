import { randomUUID } from "node:crypto";
import {
  LESSON_START_NEEDS_SECONDS,
  LESSON_WATCH_SECONDS,
  LESSON_WATCH_SOONEST_SECONDS,
  TRIAL_VIDEO_MINUTES,
  VIDEO_ROOM_SPARE_SECONDS
} from "@/config/lesson-offers.config";
import type { LessonAllowance, LessonSession } from "@/domain/entities/lesson-allowance";
import { ConflictError, MinutesFinishedError } from "@/domain/errors/app-error";
import {
  charged,
  secondsLeft,
  secondsWorth,
  unitsForVideoMinutes,
  unitsLeft,
  wentSilent
} from "@/domain/logic/lesson-allowance";
import type { LessonAllowanceRepository } from "@/domain/repositories/lesson-allowance-repository";
import type { AvatarSession, AvatarSessionService } from "@/domain/services/avatar-session-service";
import type { LessonSessionCloser } from "@/domain/services/lesson-session-closer";
import type { LessonWatch, LessonWatchQueue } from "@/domain/services/lesson-watch-queue";
import type { Logger } from "@/domain/services/logger";

export type TrialState = "ready" | "used" | "none-left";

export interface LessonBalance {
  readonly videoSeconds: number;
  readonly drawnSeconds: number;
  readonly trial: TrialState;
}

export interface CountedLesson {
  readonly lessonId: string;
  readonly secondsLeft: number;
}

export interface LessonStart {
  readonly line: LessonSession["line"];
  readonly wantsVideo: boolean;
  readonly continues?: string;
}

export type BeatState = "running" | "finished" | "elsewhere" | "over";

export interface LessonBeat {
  readonly state: BeatState;
  readonly secondsLeft: number;
}

export interface LessonMeterParts {
  readonly allowances: LessonAllowanceRepository;
  readonly closer: LessonSessionCloser;
  readonly rooms: AvatarSessionService;
  readonly watches: LessonWatchQueue;
  readonly logger: Logger;
  readonly trialsPerMonth: number;
  readonly isFree: (userId: string) => Promise<boolean>;
  readonly now?: () => Date;
}

interface Ended {
  readonly session: LessonSession | null;
  readonly room: string | null;
}

const NOTHING_ENDED: Ended = { session: null, room: null };
const VIDEO_WITHOUT_A_ROOM = "video";

function startOfMonth(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

function stopped(allowance: LessonAllowance): { allowance: LessonAllowance; ended: Ended } {
  return {
    allowance: { ...allowance, clock: null, videoRoom: null },
    ended: { session: allowance.clock, room: allowance.videoRoom }
  };
}

export class LessonMeter {
  private readonly now: () => Date;

  constructor(private readonly parts: LessonMeterParts) {
    this.now = parts.now ?? (() => new Date());
  }

  async balance(userId: string): Promise<LessonBalance> {
    const now = this.now();
    const [allowance, trial] = await Promise.all([this.parts.allowances.read(userId), this.trialState(userId)]);
    const units =
      unitsLeft(allowance.grants, now) + (trial === "ready" ? unitsForVideoMinutes(TRIAL_VIDEO_MINUTES) : 0);
    return { videoSeconds: secondsWorth(units, "video"), drawnSeconds: secondsWorth(units, "drawn"), trial };
  }

  isFree(userId: string): Promise<boolean> {
    return this.parts.isFree(userId);
  }

  async needMinutes(userId: string): Promise<void> {
    if (await this.isFree(userId)) return;
    if (await this.hasMinutes(userId)) return;
    await this.giveTrialOnce(userId);
    if (!(await this.hasMinutes(userId))) throw new MinutesFinishedError();
  }

  async start<T extends { readonly sessionId: string }>(
    userId: string,
    lesson: LessonStart,
    connect: () => Promise<T>
  ): Promise<{ answer: T; counted: CountedLesson | null }> {
    if (await this.isFree(userId)) return { answer: await connect(), counted: null };
    await this.refuseWhenOpenElsewhere(userId, lesson.continues);
    await this.needMinutes(userId);
    const answer = await connect();
    const session = { line: lesson.line, sessionId: answer.sessionId };
    try {
      return { answer, counted: await this.opened(userId, session, lesson.wantsVideo) };
    } catch (error) {
      this.release({ session, room: null });
      throw error;
    }
  }

  async beat(userId: string, lessonId: string): Promise<LessonBeat> {
    const now = this.now();
    const { beat, ended } = await this.parts.allowances.change<{ beat: LessonBeat; ended: Ended }>(
      userId,
      (before) => {
        if (before.clock?.lessonId !== lessonId) {
          const state = before.clock ? "elsewhere" : "over";
          return { allowance: before, result: { beat: { state, secondsLeft: 0 }, ended: NOTHING_ENDED } };
        }
        const silent = wentSilent(before, now);
        const after = charged(before, now);
        const left = secondsLeft(after, now);
        if (silent || left <= 0) {
          const end = stopped(after);
          const state = left <= 0 ? "finished" : "over";
          return { allowance: end.allowance, result: { beat: { state, secondsLeft: left }, ended: end.ended } };
        }
        return {
          allowance: { ...after, clock: { ...after.clock!, seenAt: now } },
          result: { beat: { state: "running", secondsLeft: left }, ended: NOTHING_ENDED }
        };
      }
    );
    this.release(ended);
    return beat;
  }

  async finish(userId: string, lessonId: string): Promise<void> {
    const now = this.now();
    const session = await this.parts.allowances.change<LessonSession | null>(userId, (before) => {
      if (before.clock?.lessonId !== lessonId) return { allowance: before, result: null };
      return { allowance: { ...charged(before, now), clock: null }, result: before.clock };
    });
    this.release({ session, room: null });
  }

  async watch({ userId, lessonId }: LessonWatch): Promise<void> {
    const now = this.now();
    const { left, ended } = await this.parts.allowances.change<{ left: number; ended: Ended }>(userId, (before) => {
      if (before.clock?.lessonId !== lessonId) return { allowance: before, result: { left: 0, ended: NOTHING_ENDED } };
      const settled = charged(before, now);
      const secondsNow = secondsLeft(settled, now);
      if (secondsNow > 0 && !wentSilent(before, now)) {
        return { allowance: before, result: { left: secondsNow, ended: NOTHING_ENDED } };
      }
      const end = stopped(settled);
      return { allowance: end.allowance, result: { left: 0, ended: end.ended } };
    });
    this.release(ended);
    if (left > 0) await this.watchLater({ userId, lessonId }, left);
  }

  async openRoom(
    userId: string,
    create: (longestSeconds?: number) => Promise<AvatarSession>
  ): Promise<AvatarSession> {
    if (await this.isFree(userId)) return create();
    await this.needMinutes(userId);
    const videoSeconds = await this.changeRoom(userId, null);
    const session = await create(videoSeconds + VIDEO_ROOM_SPARE_SECONDS);
    await this.changeRoom(userId, "room" in session ? session.room.sessionId : VIDEO_WITHOUT_A_ROOM);
    return session;
  }

  async roomEnded(userId: string, room: string): Promise<void> {
    if (await this.isFree(userId)) return;
    const now = this.now();
    await this.parts.allowances.change(userId, (before) => ({
      allowance: before.videoRoom === room ? { ...charged(before, now), videoRoom: null } : before,
      result: undefined
    }));
  }

  private async changeRoom(userId: string, room: string | null): Promise<number> {
    const now = this.now();
    const { previous, left } = await this.parts.allowances.change(userId, (before) => {
      const settled = charged(before, now);
      return {
        allowance: { ...settled, videoRoom: room },
        result: { previous: before.videoRoom, left: secondsWorth(unitsLeft(settled.grants, now), "video") }
      };
    });
    if (previous !== room) this.release({ session: null, room: previous });
    return left;
  }

  private async hasMinutes(userId: string): Promise<boolean> {
    return secondsLeft(await this.parts.allowances.read(userId), this.now()) >= LESSON_START_NEEDS_SECONDS;
  }

  private async opened(userId: string, session: LessonSession, wantsVideo: boolean): Promise<CountedLesson> {
    const now = this.now();
    const lessonId = randomUUID();
    const { left, ended } = await this.parts.allowances.change<{ left: number; ended: Ended }>(userId, (before) => {
      const settled = charged(before, now);
      const allowance: LessonAllowance = {
        grants: settled.grants,
        videoRoom: wantsVideo ? settled.videoRoom : null,
        clock: { ...session, lessonId, chargedUntil: now, seenAt: now }
      };
      const ended = { session: before.clock, room: wantsVideo ? null : before.videoRoom };
      return { allowance, result: { left: secondsLeft(allowance, now), ended } };
    });
    this.release(ended);
    await this.watchLater({ userId, lessonId }, left);
    this.parts.logger.scope("minutes").info(`lesson ${lessonId} for user ${userId} · ${left}s left`);
    return { lessonId, secondsLeft: left };
  }

  private async refuseWhenOpenElsewhere(userId: string, continues: string | undefined): Promise<void> {
    if (!continues) return;
    const { clock } = await this.parts.allowances.read(userId);
    if (clock && clock.lessonId !== continues) {
      throw new ConflictError("Your lesson is open in another window.", "LESSON_ELSEWHERE");
    }
  }

  private async trialState(userId: string): Promise<TrialState> {
    const trials = await this.parts.allowances.trials(userId, startOfMonth(this.now()));
    if (trials.hadOne) return "used";
    return trials.givenSince < this.parts.trialsPerMonth ? "ready" : "none-left";
  }

  private async giveTrialOnce(userId: string): Promise<void> {
    if ((await this.trialState(userId)) !== "ready") return;
    await this.parts.allowances.give({
      userId,
      source: "trial",
      units: unitsForVideoMinutes(TRIAL_VIDEO_MINUTES),
      expiresAt: null,
      reference: `trial:${userId}`
    });
  }

  private watchLater(watch: LessonWatch, left: number): Promise<void> {
    const delay = Math.max(LESSON_WATCH_SOONEST_SECONDS, Math.min(LESSON_WATCH_SECONDS, left + 1));
    return this.parts.watches.enqueue(watch, delay).catch((error: unknown) => {
      this.parts.logger.scope("minutes").error(`lesson ${watch.lessonId} is not being watched`, error);
    });
  }

  private release({ session, room }: Ended): void {
    const report = (what: string) => (error: unknown) =>
      this.parts.logger.scope("minutes").error(`${what} could not be closed`, error);
    if (session?.sessionId) void this.parts.closer.close(session).catch(report("lesson session"));
    if (room) void this.parts.rooms.endSession?.(room).catch(report("video room"));
  }
}
