/**
 * Asks the OCR service to get instances ready before the first page is sent.
 * Purely an optimisation: implementations never throw and never wait for the
 * instances to finish loading.
 */
export interface OcrPrewarmer {
  prewarm(): Promise<void>;
}
