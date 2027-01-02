const QUIET_PEAK = 200;
const QUIET_CHUNKS_TO_END = 8;

export interface ReplyOutlet {
  say(pcm: Uint8Array): void;
  finish(): void;
}

function isQuiet(pcm: Uint8Array): boolean {
  const samples = new Int16Array(pcm.buffer, pcm.byteOffset, pcm.byteLength >> 1);
  return samples.every((sample) => Math.abs(sample) < QUIET_PEAK);
}

export class ReplySplitter {
  private speaking = false;
  private quietChunks = 0;
  private breath: Uint8Array | null = null;

  constructor(private readonly outlet: ReplyOutlet) { }

  hear(pcm: Uint8Array): void {
    if (isQuiet(pcm)) {
      this.hearQuiet(pcm);
      return;
    }
    if (this.breath) this.outlet.say(this.breath);
    this.breath = null;
    this.speaking = true;
    this.quietChunks = 0;
    this.outlet.say(pcm);
  }

  reset(): void {
    this.speaking = false;
    this.quietChunks = 0;
    this.breath = null;
  }

  private hearQuiet(pcm: Uint8Array): void {
    if (!this.speaking) {
      this.breath = pcm;
      return;
    }
    this.outlet.say(pcm);
    this.quietChunks += 1;
    if (this.quietChunks < QUIET_CHUNKS_TO_END) return;
    this.reset();
    this.outlet.finish();
  }
}
