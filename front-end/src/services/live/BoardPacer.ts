import { followPieces, type Following } from "@/lib/board/following";
import { firstWords, spokenWordCount } from "@/lib/board/pieces";
import { calibrateWordSeconds } from "./LiveCaptionPacer";

const TICK_MS = 140;
const LEAD_WORDS = 2;
const STALL_MS = 2600;
const LONGEST_WAIT_MS = 8000;
const SILENT_START_MS = 4000;
const SILENT_STEP_MS = 900;
const DRAIN_STEP_MS = 280;
const QUIET_ENDS_IT_MS = 9000;
const STARTING_WORD_SECONDS = 0.4;

export class BoardPacer {
  private blockId: string | null = null;
  private followed: Following = followPieces([]);
  private shown = 0;
  private said = "";
  private playing = false;
  private audioIsFromBefore = false;
  private draining = false;
  private playStartedAt = 0;
  private playEndedAt = 0;
  private followedAt = 0;
  private lastShownAt = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  private wordSeconds = STARTING_WORD_SECONDS;

  constructor(
    private readonly reveal: (blockId: string, pieces: number) => void,
    private readonly now: () => number = () => performance.now()
  ) {}

  follow(blockId: string, texts: string[], followed = followPieces(texts)): void {
    this.finish();
    if (texts.length < 2) return;
    const now = this.now();
    this.blockId = blockId;
    this.followed = followed;
    this.shown = 1;
    this.said = "";
    this.draining = false;
    this.audioIsFromBefore = this.playing;
    this.followedAt = now;
    this.lastShownAt = now;
    this.timer = setInterval(() => this.tick(), TICK_MS);
  }

  words(delta: string): void {
    if (this.blockId) this.said += delta;
  }

  audioStarted(): void {
    this.playing = true;
    this.audioIsFromBefore = false;
    this.playStartedAt = this.now();
  }

  audioFinished(): void {
    if (!this.playing) return;
    this.playing = false;
    this.playEndedAt = this.now();
    if (this.audioIsFromBefore || !this.blockId) return;
    this.wordSeconds = calibrateWordSeconds(
      this.wordSeconds,
      this.now() - this.playStartedAt,
      spokenWordCount(this.said)
    );
    this.draining = true;
  }

  finish(): void {
    if (this.blockId) this.reveal(this.blockId, this.followed.atTheEnd);
    this.stop();
  }

  private tick(): void {
    const now = this.now();
    const waited = now - this.lastShownAt;
    if (this.followed.waitsForWords && !this.playing) {
      if (now - Math.max(this.followedAt, this.playEndedAt) >= QUIET_ENDS_IT_MS) this.finish();
      return;
    }
    if (this.draining) {
      if (waited >= DRAIN_STEP_MS) this.show(this.shown + 1, now);
      return;
    }
    if (!this.playing || this.audioIsFromBefore) {
      if (now - this.followedAt >= SILENT_START_MS && waited >= SILENT_STEP_MS) this.show(this.shown + 1, now);
      return;
    }
    const heardWords = (now - this.playStartedAt) / 1000 / this.wordSeconds + LEAD_WORDS;
    const heard = this.followed.reached(firstWords(this.said, heardWords), this.shown);
    if (heard > this.shown) {
      this.show(heard, now);
      return;
    }
    if (this.followed.waitsForWords) return;
    const cueIsComing = this.followed.isComing(this.said, this.shown);
    if (waited >= (cueIsComing ? LONGEST_WAIT_MS : STALL_MS)) this.show(this.shown + 1, now);
  }

  private show(pieces: number, now: number): void {
    if (!this.blockId) return;
    this.shown = Math.min(pieces, this.followed.total);
    this.lastShownAt = now;
    this.reveal(this.blockId, this.shown);
    if (this.shown >= this.followed.total) this.stop();
  }

  private stop(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    this.blockId = null;
    this.draining = false;
  }
}
