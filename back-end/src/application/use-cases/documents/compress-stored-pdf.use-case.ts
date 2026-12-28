import type { DocumentRepository } from "@/domain/repositories/document-repository";
import type { FileStorage } from "@/domain/services/file-storage";
import type { Logger } from "@/domain/services/logger";
import type { PdfCompressor } from "@/domain/services/pdf-compressor";

export interface CompressStoredPdfInput {
  readonly userId: string;
  readonly documentId: string;
}

export type CompressStoredPdfStatus = "compressed" | "kept" | "missing";

export interface CompressStoredPdfResult {
  readonly status: CompressStoredPdfStatus;
}

/**
 * Replaces a stored PDF with a smaller copy, as a background job.
 *
 * It runs once a document's pages have been read, never during the upload:
 * Ghostscript can take minutes on a long PDF, and the OCR service reads the
 * stored file in byte ranges, so swapping it while pages are still being
 * read could hand it a mix of two files.
 */
export class CompressStoredPdfUseCase {
  constructor(
    private readonly repository: DocumentRepository,
    private readonly storage: FileStorage,
    private readonly compressor: PdfCompressor,
    private readonly logger: Logger
  ) { }

  async execute(input: CompressStoredPdfInput): Promise<CompressStoredPdfResult> {
    const log = this.logger.scope("compress-job");
    const { userId, documentId } = input;

    const document = await this.repository.findById(documentId, userId);
    if (!document) {
      return { status: "missing" };
    }
    const key = document.storagePath;
    const meta = await this.storage.head(key);
    if (!meta) {
      return { status: "missing" };
    }

    try {
      const result = await this.compressor.compress({
        bytes: meta.size,
        saveTo: (path) => this.storage.downloadToFile(key, path)
      });
      try {
        if (!result.compressed || !result.outputPath) {
          return { status: "kept" };
        }

        // Compression can outlast the document: storing the copy after a
        // delete would leave a file nobody owns.
        const current = await this.repository.findById(documentId, userId);
        if (!current || current.storagePath !== key) {
          log.info(`document ${documentId} · deleted while compressing · dropping the copy`);
          return { status: "missing" };
        }

        await this.storage.putFile({
          key,
          path: result.outputPath,
          size: result.bytesAfter,
          contentType: current.mimeType
        });
        await this.repository.save({
          ...current,
          fileSize: result.bytesAfter,
          updatedAt: new Date().toISOString()
        });
        log.info(
          `document ${documentId} · replaced with compressed copy · ` +
          `${result.bytesBefore} → ${result.bytesAfter} bytes`
        );
        return { status: "compressed" };
      } finally {
        await result.dispose();
      }
    } catch (error) {
      log.warn(
        `document ${documentId} · compression skipped — ` +
        `${error instanceof Error ? error.message : String(error)}`
      );
      return { status: "kept" };
    }
  }
}
