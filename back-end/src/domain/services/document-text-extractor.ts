import type { DocumentPage } from "@/domain/entities/document";

export interface ExtractPagesOptions {
  readonly model?: string;
  readonly onDetectedModel?: (model: string) => void;
  readonly signal?: AbortSignal;
}

export interface DocumentTextExtractor {
  extractPages(
    pdfUrl: string,
    pageNumbers: number[],
    options?: ExtractPagesOptions
  ): Promise<DocumentPage[]>;
}
