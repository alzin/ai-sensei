import type { SimliClient } from "simli-client";
import { LIVE_TEACHER_VIDEO_LAG_MS } from "@/lib/constants";
import type { VideoLink } from "./VideoLink";

export class SimliVideoLink implements VideoLink {
  readonly chunkSamples = 3000;
  readonly lagMs = LIVE_TEACHER_VIDEO_LAG_MS;
  private client: SimliClient | null = null;
  private closed = false;

  constructor(
    private readonly sessionToken: string,
    private readonly screen: HTMLVideoElement,
    private readonly speaker: HTMLAudioElement
  ) { }

  async open(onLost: () => void): Promise<void> {
    const { SimliClient: Client, LogLevel } = await import("simli-client");
    if (this.closed) throw new Error("closed while connecting");
    const client = new Client(this.sessionToken, this.screen, this.speaker, null, LogLevel.ERROR);
    this.client = client;
    await client.start();
    client.on("stop", onLost);
    client.on("error", onLost);
  }

  send(pcm: Uint8Array): void {
    this.client?.sendAudioData(pcm);
  }

  skip(): void {
    this.client?.ClearBuffer();
  }

  close(): void {
    this.closed = true;
    const client = this.client;
    this.client = null;
    if (!client) return;
    void client.stop().catch(() => { });
    // simli-client opens an AudioContext per client and never closes it
    const leaked = (client as unknown as { audioContext?: AudioContext }).audioContext;
    void leaked?.close().catch(() => { });
  }
}
