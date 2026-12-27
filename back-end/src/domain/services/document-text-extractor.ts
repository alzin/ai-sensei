import type { DocumentPage } from "@/domain/entities/document";

export interface ExtractPagesOptions {
  /**
   * OCR model to recognise with ("default" | "arabic"). When omitted the
   * extractor picks it from the pages of this very request, so nothing is
   * read just to detect the script.
   */
  readonly model?: string;
  /**
   * Called when a request made without `model` held enough text to tell which
   * model the document needs. Pass that model on later requests.
   */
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
