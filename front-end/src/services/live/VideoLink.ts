export interface VideoLink {
  readonly chunkSamples: number;
  readonly lagMs: number;
  open(onLost: () => void): Promise<void>;
  send(pcm: Uint8Array): void;
  skip(): void;
  close(): void;
}
