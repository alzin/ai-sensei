import type { ReplyOutlet } from "./ReplySplitter";

export interface VoiceStream {
  write(pcm: Uint8Array): Promise<void>;
  close(): Promise<void>;
}

export interface AvatarEar {
  openStream(): Promise<VoiceStream>;
  clear(): Promise<unknown>;
}

export class AvatarVoice implements ReplyOutlet {
  private stream: VoiceStream | null = null;
  private work: Promise<void> = Promise.resolve();
  private reply = 0;

  constructor(private readonly ear: AvatarEar) { }

  say(pcm: Uint8Array): void {
    const reply = this.reply;
    this.enqueue(async () => {
      if (reply !== this.reply) return;
      this.stream ??= await this.ear.openStream();
      await this.stream.write(pcm);
    });
  }

  finish(): void {
    this.enqueue(() => this.closeStream());
  }

  skip(): void {
    this.reply += 1;
    this.enqueue(async () => {
      await this.closeStream();
      void this.ear.clear().catch(() => { });
    });
  }

  settled(): Promise<void> {
    return this.work;
  }

  private async closeStream(): Promise<void> {
    const stream = this.stream;
    this.stream = null;
    await stream?.close();
  }

  private enqueue(step: () => Promise<void>): void {
    this.work = this.work.then(step).catch(() => {
      this.stream = null;
    });
  }
}
