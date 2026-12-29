export interface ExtractionJob {
  readonly userId: string;
  readonly documentId: string;
  /** The pages to read. The first pages of the document when absent. */
  readonly pages?: number[];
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
