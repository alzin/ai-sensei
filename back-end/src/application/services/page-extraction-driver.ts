import type { DocumentPagesStore } from "@/application/services/document-pages-store";
import { abortableSleep, type PageExtractionSession } from "@/application/services/page-extraction-session";
import { PageWriteBuffer } from "@/application/services/page-write-buffer";
import type { DocumentPagesFile } from "@/domain/entities/document-pages";
import { pagesNeedingWork } from "@/domain/entities/document-pages";
import { NotFoundError } from "@/domain/errors/app-error";
import type {
  DocumentTextExtractor,
  ExtractPagesOptions
} from "@/domain/services/document-text-extractor";
import type { FileStorage } from "@/domain/services/file-storage";

export interface PageExtractionDriverOptions {
  readonly batchSize: number;
  readonly concurrency: number;
  readonly sourceUrlTtlSeconds: number;
  readonly maxPageAttempts: number;
  /**
   * Consecutive page failures, with no success in between, after which the
   * driver stops calling the OCR service for this document and gives up on
   * the pages still pending. Bounds what a broken OCR service can cost.
   */
  readonly breakerFailures: number;
  readonly flushEveryPages: number;
  readonly flushEveryMs: number;
  readonly activeReportIntervalMs: number;
}

// One page can mislead (a table of numbers reads like a foreign script), so
// the document's model is settled only when this many pages agree.
const MODEL_VOTES_TO_SETTLE = 2;

/** The OCR model for one drive: unset until enough pages agree on it. */
interface DocumentModel {
  value: string | null;
  readonly votes: Map<string, number>;
  /**
   * Default-model readings of pages that held too little text to judge (a
   * cover, a chapter title). Stored text is never overwritten, so these wait
   * here until the document's model is known.
   */
  readonly held: Map<number, string>;
}

/** Tracks back-to-back failures across the workers of one drive. */
class CircuitBreaker {
  private consecutive = 0;
  private open = false;

  constructor(private readonly threshold: number) { }

  get tripped(): boolean {
    return this.open;
  }

  success(): void {
    this.consecutive = 0;
  }

  failure(): void {
    this.consecutive += 1;
    if (this.consecutive >= this.threshold) this.open = true;
  }
}

export class PageExtractionDriver {
  constructor(
    private readonly storage: FileStorage,
    private readonly extractor: DocumentTextExtractor,
    private readonly pagesStore: DocumentPagesStore,
    private readonly options: PageExtractionDriverOptions
  ) { }

  nextBatch(file: DocumentPagesFile | null, pageCount: number): number[] {
    return pagesNeedingWork(file, pageCount, this.options.maxPageAttempts).slice(
      0,
      this.normalized(this.options.batchSize)
    );
  }

  async drive(session: PageExtractionSession, known: DocumentPagesFile | null): Promise<void> {
    const { documentId, pageCount, signal, queue, log } = session;
    if (!(await this.storage.head(session.storagePath))) {
      throw new NotFoundError("The document file could not be found.");
    }

    const pdfUrl = await this.storage.presignGet(session.storagePath, {
      expiresInSeconds: this.options.sourceUrlTtlSeconds,
      contentType: "application/pdf"
    });

    // The first requests go out without a model, so every OCR instance starts
    // working at once. Each such page is read with the model its own text
    // calls for; once pages agree, later requests are told the model.
    const model: DocumentModel = { value: null, votes: new Map(), held: new Map() };

    const buffer = new PageWriteBuffer(
      this.pagesStore,
      session.userId,
      documentId,
      pageCount,
      this.options.maxPageAttempts,
      known,
      {
        flushEveryPages: this.options.flushEveryPages,
        flushEveryMs: this.options.flushEveryMs
      }
    );

    const concurrency = this.normalized(this.options.concurrency);
    log.info(
      `document ${documentId} · driving extraction of ${pageCount} page(s) · ` +
      `${concurrency} worker(s) × ${this.normalized(this.options.batchSize)} page(s)/request`
    );

    const active = new Set<number>();
    const stopReporting = this.reportActivePeriodically(session, active);
    const breaker = new CircuitBreaker(this.normalized(this.options.breakerFailures));

    try {
      for (let pass = 0; !signal.aborted && !breaker.tripped; pass += 1) {
        const targets = buffer.pending();
        if (targets.length === 0) break;

        if (pass > 0) {
          log.info(
            `document ${documentId} · retry pass ${pass} · ${targets.length} page(s) still pending`
          );
          await abortableSleep(this.retryBackoffMs(pass), signal);
          if (signal.aborted) break;
        }

        await this.runPool(session, pdfUrl, targets, buffer, model, active, breaker);
        await this.releaseHeld(session, pdfUrl, buffer, model, true);
        await buffer.flush();
      }

      if (breaker.tripped) {
        await buffer.flush();
        const abandoned = buffer.pending();
        log.warn(
          `document ${documentId} · ${this.normalized(this.options.breakerFailures)} page(s) failed ` +
          `in a row · OCR looks unavailable · giving up on ${abandoned.length} pending page(s)`
        );
        await buffer.recordExhausted(abandoned);
        for (const page of abandoned) {
          queue.push({ event: "page-failed", data: { page } });
        }
      }
    } finally {
      stopReporting();
      await buffer.flush().catch((error) => {
        log.error(`document ${documentId} · could not persist extracted pages`, error);
      });
      await (session.reportActive?.([]) ?? Promise.resolve(true)).catch(() => undefined);
    }

    const remaining = buffer.pending().length;
    if (signal.aborted && remaining > 0) {
      log.info(`document ${documentId} · extraction paused · ${remaining} page(s) left`);
      return;
    }

    if (buffer.snapshot?.done) {
      log.info(`document ${documentId} · extraction complete`);
      queue.push({ event: "done", data: {} });
    }
  }

  private async runPool(
    session: PageExtractionSession,
    pdfUrl: string,
    targets: readonly number[],
    buffer: PageWriteBuffer,
    model: DocumentModel,
    active: Set<number>,
    breaker: CircuitBreaker
  ): Promise<void> {
    const size = this.normalized(this.options.batchSize);
    let cursor = 0;
    const take = (): number[] => {
      const slice = targets.slice(cursor, cursor + size);
      cursor += slice.length;
      return [...slice];
    };

    const worker = async (): Promise<void> => {
      for (let batch = take(); batch.length > 0; batch = take()) {
        if (session.signal.aborted || breaker.tripped) return;
        await this.extractBatch(session, pdfUrl, batch, buffer, model, active, breaker);
      }
    };

    await Promise.all(
      Array.from({ length: this.normalized(this.options.concurrency) }, () => worker())
    );
  }

  private async extractBatch(
    session: PageExtractionSession,
    pdfUrl: string,
    pages: number[],
    buffer: PageWriteBuffer,
    model: DocumentModel,
    active: Set<number>,
    breaker: CircuitBreaker
  ): Promise<void> {
    const { documentId, queue, log } = session;
    for (const page of pages) {
      active.add(page);
      queue.push({ event: "page-start", data: { page } });
    }

    try {
      const request = this.requestOptions(session, model);
      const extracted = await this.extractor.extractPages(pdfUrl, pages, request.options);
      const textByPage = new Map(extracted.map((page) => [page.pageNumber, page.text]));
      breaker.success();
      if (request.judged()) {
        await buffer.recordExtracted(
          pages.map((pageNumber) => ({
            pageNumber,
            text: textByPage.get(pageNumber) ?? ""
          }))
        );
        for (const page of pages) {
          queue.push({ event: "page-ready", data: { page } });
        }
      } else {
        for (const page of pages) model.held.set(page, textByPage.get(page) ?? "");
      }
      await this.releaseHeld(session, pdfUrl, buffer, model, false);
    } catch (error) {
      if (session.signal.aborted) return;
      log.warn(`document ${documentId} · batch [${pages.join(", ")}] extraction failed`, error);
      if (pages.length > 1) {
        // Only a multi-page batch is worth splitting: one bad page should not
        // sink its neighbours. A single page has nothing to split, and
        // re-sending it here just doubled every failure.
        await this.extractPagesIndividually(session, pdfUrl, pages, buffer, model, breaker);
        return;
      }
      breaker.failure();
      await buffer.recordFailed(pages);
      for (const page of pages) {
        queue.push({ event: "page-failed", data: { page } });
      }
    } finally {
      for (const page of pages) active.delete(page);
    }
  }

  private async extractPagesIndividually(
    session: PageExtractionSession,
    pdfUrl: string,
    pages: number[],
    buffer: PageWriteBuffer,
    model: DocumentModel,
    breaker: CircuitBreaker
  ): Promise<void> {
    const { documentId, queue, log } = session;
    for (const page of pages) {
      if (session.signal.aborted || breaker.tripped) return;
      try {
        const request = this.requestOptions(session, model);
        const extracted = await this.extractor.extractPages(pdfUrl, [page], request.options);
        const text = extracted.find((item) => item.pageNumber === page)?.text ?? "";
        breaker.success();
        if (request.judged()) {
          await buffer.recordExtracted([{ pageNumber: page, text }]);
          queue.push({ event: "page-ready", data: { page } });
        } else {
          model.held.set(page, text);
        }
        await this.releaseHeld(session, pdfUrl, buffer, model, false);
      } catch (error) {
        if (session.signal.aborted) return;
        breaker.failure();
        log.warn(`document ${documentId} · page ${page} extraction failed`, error);
        await buffer.recordFailed([page]);
        queue.push({ event: "page-failed", data: { page } });
      }
    }
  }

  private reportActivePeriodically(
    session: PageExtractionSession,
    active: Set<number>
  ): () => void {
    const report = session.reportActive;
    if (!report) return () => undefined;

    let inFlight = false;
    const publish = (): void => {
      if (inFlight) return;
      inFlight = true;
      void report([...active].sort((a, b) => a - b))
        .catch(() => undefined)
        .finally(() => {
          inFlight = false;
        });
    };

    const timer = setInterval(publish, Math.max(1_000, this.options.activeReportIntervalMs));
    return () => clearInterval(timer);
  }

  /**
   * Options for one OCR request, and whether its pages' reading can be stored
   * as it comes back: yes when the model was given or the pages had enough
   * text to pick one, no when they were too sparse to judge.
   */
  private requestOptions(
    session: PageExtractionSession,
    model: DocumentModel
  ): { options: ExtractPagesOptions; judged: () => boolean } {
    if (model.value) {
      return { options: { model: model.value, signal: session.signal }, judged: () => true };
    }
    let judged = false;
    return {
      judged: () => judged,
      options: {
        signal: session.signal,
        onDetectedModel: (detected) => {
          judged = true;
          const votes = (model.votes.get(detected) ?? 0) + 1;
          model.votes.set(detected, votes);
          if (model.value || votes < MODEL_VOTES_TO_SETTLE) return;
          model.value = detected;
          session.log.info(`document ${session.documentId} · OCR model settled · ${detected}`);
        }
      }
    };
  }

  /**
   * Stores the held sparse pages once the document's model is known, or at
   * the end of a pass (`force`) if it never was. If the document needs another
   * model than the default, those pages are read again with it first.
   */
  private async releaseHeld(
    session: PageExtractionSession,
    pdfUrl: string,
    buffer: PageWriteBuffer,
    model: DocumentModel,
    force: boolean
  ): Promise<void> {
    if (model.held.size === 0 || (!model.value && !force)) return;
    const held = [...model.held].sort(([a], [b]) => a - b);
    model.held.clear();

    for (const [page, defaultText] of held) {
      let text = defaultText;
      if (model.value && model.value !== "default" && !session.signal.aborted) {
        try {
          const extracted = await this.extractor.extractPages(pdfUrl, [page], {
            model: model.value,
            signal: session.signal
          });
          text = extracted.find((item) => item.pageNumber === page)?.text ?? defaultText;
        } catch (error) {
          session.log.warn(
            `document ${session.documentId} · page ${page} re-read with ${model.value} failed · ` +
            `keeping the default reading`,
            error
          );
        }
      }
      await buffer.recordExtracted([{ pageNumber: page, text }]);
      session.queue.push({ event: "page-ready", data: { page } });
    }
  }

  private retryBackoffMs(pass: number): number {
    return Math.min(30_000, 2_000 * 2 ** (pass - 1));
  }

  private normalized(value: number): number {
    const size = Math.floor(value);
    return Number.isFinite(size) && size >= 1 ? size : 1;
  }
}
