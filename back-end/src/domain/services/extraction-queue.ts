export interface ExtractionJob {
  readonly userId: string;
  readonly documentId: string;
  /** What the worker should do. Page extraction when absent. */
  readonly kind?: "extract" | "compress";
}

export interface EnqueueOptions {
  readonly delaySeconds?: number;
  readonly dedupeKey?: string;
}

export interface ExtractionQueue {
  enqueue(job: ExtractionJob, options?: EnqueueOptions): Promise<void>;
}
