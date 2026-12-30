import type { ExtractionLease } from "@/application/services/extraction-lease";
import type { DocumentPage } from "@/domain/entities/document";
import { NotFoundError, UpstreamError } from "@/domain/errors/app-error";
import type { DocumentTextExtractor } from "@/domain/services/document-text-extractor";
import type { FileStorage } from "@/domain/services/file-storage";
import type { CachedPage, PageCache } from "@/domain/services/page-cache";
import type { Logger } from "@/domain/services/logger";

export interface LoadLessonPagesInput {
  readonly userId: string;
  readonly documentId: string;
  readonly storagePath: string;
  readonly pageNumbers: number[];
}

const BACKGROUND_READ_WAIT_MS = 45_000;
const BACKGROUND_READ_POLL_MS = 500;

export class LoadLessonPagesUseCase {
  constructor(
    private readonly storage: FileStorage,
    private readonly extractor: DocumentTextExtractor,
    private readonly cache: PageCache,
    private readonly logger: Logger,
    private readonly sourceUrlTtlSeconds: number,
    private readonly lease: Pick<ExtractionLease, "activePages">,
    private readonly backgroundReadWaitMs: number = BACKGROUND_READ_WAIT_MS,
    private readonly backgroundReadPollMs: number = BACKGROUND_READ_POLL_MS
  ) { }

  async execute(input: LoadLessonPagesInput): Promise<DocumentPage[]> {
    const log = this.logger.scope("pages");
    const { userId, documentId } = input;
    const requested = Array.from(new Set(input.pageNumbers))
      .filter((pageNumber) => Number.isInteger(pageNumber) && pageNumber >= 1)
      .sort((a, b) => a - b);
    if (requested.length === 0) {
      await this.cache.retain(userId, documentId, []);
      return [];
    }

    const pages = new Map<number, CachedPage>();
    const uncached: number[] = [];
    for (const pageNumber of requested) {
      const cached = await this.cache.get(userId, documentId, pageNumber);
      if (cached === undefined) {
        uncached.push(pageNumber);
      } else {
        pages.set(pageNumber, cached);
      }
    }
    const missing = await this.awaitBackgroundReads(userId, documentId, uncached, pages);

    if (missing.length > 0) {
      log.info(
        `user ${userId} · document ${documentId} · extracting [${missing.join(", ")}] · ` +
        `cached [${requested.filter((page) => pages.has(page)).join(", ")}]`
      );
      if (!(await this.storage.head(input.storagePath))) {
        throw new NotFoundError("The document file could not be found.");
      }
      const pdfUrl = await this.storage.presignGet(input.storagePath, {
        expiresInSeconds: this.sourceUrlTtlSeconds,
        contentType: "application/pdf"
      });
      // A lesson waits on this, so latency beats efficiency: one request per
      // page, all in flight together, rather than one request that recognises
      // the pages one after another.
      const results = await Promise.all(
        missing.map((pageNumber) => this.readPage(pdfUrl, pageNumber))
      );
      const unreadable: number[] = [];
      for (const [index, page] of results.entries()) {
        if (!page) {
          unreadable.push(missing[index]!);
          continue;
        }
        const read: CachedPage = { text: page.text, boxes: page.boxes };
        await this.cache.set(userId, documentId, page.pageNumber, read);
        pages.set(page.pageNumber, read);
      }
      if (unreadable.length > 0) {
        log.warn(`user ${userId} · document ${documentId} · could not read [${unreadable.join(", ")}]`);
        throw new UpstreamError(
          unreadable.length === 1
            ? `Page ${unreadable[0]} could not be read. Try again, or pick other pages.`
            : `Pages ${unreadable.join(", ")} could not be read. Try again, or pick other pages.`
        );
      }
    } else {
      log.info(`user ${userId} · document ${documentId} · all pages cached [${requested.join(", ")}]`);
    }

    await this.cache.retain(userId, documentId, requested);

    return requested
      .filter((pageNumber) => pages.has(pageNumber))
      .map((pageNumber) => ({ documentId, pageNumber, ...pages.get(pageNumber)! }));
  }

  private async awaitBackgroundReads(
    userId: string,
    documentId: string,
    uncached: number[],
    pages: Map<number, CachedPage>
  ): Promise<number[]> {
    const deadline = Date.now() + this.backgroundReadWaitMs;
    let waiting = uncached;
    let announced = false;
    while (waiting.length > 0) {
      const active = new Set(await this.activeBackgroundPages(userId, documentId));
      if (announced) {
        waiting = await this.takeCached(userId, documentId, waiting, pages);
      }
      const underway = waiting.filter((pageNumber) => active.has(pageNumber));
      if (underway.length === 0 || Date.now() >= deadline) break;
      if (!announced) {
        announced = true;
        this.logger
          .scope("pages")
          .info(`document ${documentId} · waiting for background read of [${underway.join(", ")}]`);
      }
      await new Promise((resolve) => setTimeout(resolve, this.backgroundReadPollMs));
    }
    return waiting;
  }

  private async takeCached(
    userId: string,
    documentId: string,
    pageNumbers: number[],
    pages: Map<number, CachedPage>
  ): Promise<number[]> {
    const stillMissing: number[] = [];
    for (const pageNumber of pageNumbers) {
      const cached = await this.cache.get(userId, documentId, pageNumber);
      if (cached === undefined) {
        stillMissing.push(pageNumber);
      } else {
        pages.set(pageNumber, cached);
      }
    }
    return stillMissing;
  }

  private async activeBackgroundPages(userId: string, documentId: string): Promise<number[]> {
    try {
      return await this.lease.activePages(userId, documentId);
    } catch {
      return [];
    }
  }

  /**
   * Reads one page a learner picked. A second try covers a passing failure,
   * such as an OCR instance still starting. The pages that were read are kept
   * either way, so a retry of the lesson only reads what is still missing.
   */
  private async readPage(
    pdfUrl: string,
    pageNumber: number
  ): Promise<{ pageNumber: number; text: string; boxes?: number[] } | null> {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const extracted = await this.extractor.extractPages(pdfUrl, [pageNumber]);
        const page = extracted.find((item) => item.pageNumber === pageNumber);
        if (page) return page;
      } catch (error) {
        this.logger
          .scope("pages")
          .warn(`page ${pageNumber} · read attempt ${attempt + 1} failed`, error);
      }
    }
    return null;
  }
}
