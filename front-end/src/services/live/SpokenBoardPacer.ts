import { pieceCues, pieceIsSaid, piecesHeard } from "@/lib/board/pieces";

const TICK_MS = 140;
const STALL_MS = 2600;
const LONGEST_WAIT_MS = 8000;
const SILENT_START_MS = 4000;
const DRAIN_AFTER_QUIET_MS = 2500;
const DRAIN_STEP_MS = 280;

export class SpokenBoardPacer {
  private blockId: string | null = null;
  private cues: string[][] = [];
  private script = "";
  private shown = 0;
  private said = "";
  private followedAt = 0;
  private lastWordAt: number | null = null;
  private lastShownAt = 0;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly reveal: (blockId: string, pieces: number) => void,
    private readonly now: () => number = () => performance.now()
  ) { }

  follow(blockId: string, texts: string[], script = ""): void {
    this.finish();
    if (texts.length < 2) return;
    const now = this.now();
    this.blockId = blockId;
    this.cues = pieceCues(texts);
    this.script = script;
    this.shown = 1;
    this.said = "";
    this.followedAt = now;
    this.lastWordAt = null;
    this.lastShownAt = now;
    this.timer = setInterval(() => this.tick(), TICK_MS);
  }

  words(delta: string): void {
    if (!this.blockId) return;
    const now = this.now();
    this.said += delta;
    this.lastWordAt = now;
    const heard = piecesHeard(this.cues, this.said, this.shown);
    if (heard > this.shown) this.show(heard, now);
  }

  finish(): void {
    if (this.blockId) this.reveal(this.blockId, this.cues.length);
    this.stop();
  }

  private tick(): void {
    const now = this.now();
    const waited = now - this.lastShownAt;
    const spoke = this.lastWordAt !== null;
    const quietFor = now - (this.lastWordAt ?? this.followedAt);
    if (quietFor >= (spoke ? DRAIN_AFTER_QUIET_MS : SILENT_START_MS)) {
      if (waited >= DRAIN_STEP_MS) this.show(this.shown + 1, now);
      return;
    }
    if (!spoke) return;
    const cueIsComing = pieceIsSaid(this.cues, this.script, this.shown);
    if (waited >= (cueIsComing ? LONGEST_WAIT_MS : STALL_MS)) this.show(this.shown + 1, now);
  }

  private show(pieces: number, now: number): void {
    if (!this.blockId) return;
    this.shown = Math.min(pieces, this.cues.length);
    this.lastShownAt = now;
    this.reveal(this.blockId, this.shown);
    if (this.shown >= this.cues.length) this.stop();
  }

  private stop(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    this.blockId = null;
  }
}
