export interface OcrPrewarmer {
  uploadStarted(sizeBytes: number): Promise<void>;
  registering(pageCount: number): () => void;
}
