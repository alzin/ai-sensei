export interface PdfCompressionSource {
  readonly bytes: number;
  saveTo(path: string): Promise<boolean>;
}

export interface PdfCompressionResult {
  readonly compressed: boolean;
  readonly bytesBefore: number;
  readonly bytesAfter: number;
  readonly outputPath?: string;
  readonly skippedReason?:
  | "disabled"
  | "below-threshold"
  | "above-limit"
  | "missing"
  | "no-gain"
  | "page-count-changed"
  | "failed";
  dispose(): Promise<void>;
}

export interface PdfCompressor {
  compress(source: PdfCompressionSource): Promise<PdfCompressionResult>;
}
