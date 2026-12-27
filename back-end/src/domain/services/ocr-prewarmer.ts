/**
 * Gets OCR instances loading their models before the first page is sent.
 * Purely an optimisation: implementations never throw, and never keep an
 * instance busy once extraction is about to need it.
 */
export interface OcrPrewarmer {
  /** An upload URL was issued; the browser is now sending `sizeBytes` to storage. */
  uploadStarted(sizeBytes: number): Promise<void>;
  /**
   * The upload is being registered (compressed, saved). Returns a function to
   * call just before extraction is queued, which lets the instances go.
   */
  registering(pageCount: number): () => void;
}
