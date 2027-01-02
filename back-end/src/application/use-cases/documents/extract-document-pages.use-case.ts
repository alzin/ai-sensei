import type { PageExtractionEvent } from "@/application/dto/page-extraction-event";
import { AsyncEventQueue } from "@/application/services/async-event-queue";
import type { DocumentPagesStore } from "@/application/services/document-pages-store";
import type { ExtractionLease } from "@/application/services/extraction-lease";
import type { PageExtractionDriver } from "@/application/services/page-extraction-driver";
import type { PageExtractionSession } from "@/application/services/page-extraction-session";
import type { PageExtractionWatcher } from "@/application/services/page-extraction-watcher";
import type { DocumentPagesFile } from "@/domain/entities/document-pages";
import { prereadPages } from "@/config/constant.config";
import { extractedPages, targetsNeedingWork } from "@/domain/entities/document-pages";
import { NotFoundError } from "@/domain/errors/app-error";
import type { DocumentRepository } from "@/domain/repositories/document-repository";
import type { ExtractionQueue } from "@/domain/services/extraction-queue";
import type { Logger } from "@/domain/services/logger";

export interface ExtractDocumentPagesInput {
  readonly userId: string;
  readonly documentId: string;
}

const HEARTBEAT_MS = 15_000;
const UPLOAD_GRACE_MS = 30_000;

function alreadyRead(pageCount: number): PageExtractionEvent {
  return {
    event: "progress",
    data: { pageCount, extracted: prereadPages(pageCount), failed: [], extracting: [], done: true }
  };
}

export class ExtractDocumentPagesUseCase {
  constructor(
    private readonly repository: DocumentRepository,
    private readonly pagesStore: DocumentPagesStore,
    private readonly lease: ExtractionLease,
    private readonly extractionQueue: ExtractionQueue,
    private readonly watcher: PageExtractionWatcher,
    private readonly driver: PageExtractionDriver,
    private readonly logger: Logger,
    private readonly maxPageAttempts: number
  ) { }

  async execute(
    input: ExtractDocumentPagesInput,
    signal: AbortSignal
  ): Promise<AsyncIterable<PageExtractionEvent>> {
    const document = await this.repository.findById(input.documentId, input.userId);
    if (!document) {
      throw new NotFoundError("Document not found.");
    }

    const queue = new AsyncEventQueue<PageExtractionEvent>();
    if (document.starter) {
      queue.push(alreadyRead(document.pageCount));
      queue.push({ event: "done", data: {} });
      queue.end();
      return queue;
    }
    void this.run(
      {
        userId: input.userId,
        documentId: input.documentId,
        storagePath: document.storagePath,
        pageCount: document.pageCount,
        signal,
        queue,
        log: this.logger.scope("extract-stream")
      },
      Date.parse(document.createdAt)
    );
    return queue;
  }

  private async run(session: PageExtractionSession, uploadedAt: number): Promise<void> {
    const { userId, documentId, pageCount, signal, queue, log } = session;
    const heartbeat = setInterval(() => queue.push({ event: "ping", data: {} }), HEARTBEAT_MS);
    try {
      const targets = prereadPages(pageCount);
      const known = (await this.pagesStore.read(userId, documentId))?.file ?? null;
      const pending = targetsNeedingWork(known, targets, this.maxPageAttempts);
      queue.push(await this.snapshot(session, known, targets, pending.length === 0));

      if (pending.length === 0) {
        queue.push({ event: "done", data: {} });
        return;
      }
      if (signal.aborted) return;

      if (await this.alreadyUnderway(userId, documentId, uploadedAt)) {
        log.info(`document ${documentId} · extraction already underway · following it`);
      } else {
        try {
          await this.extractionQueue.enqueue(
            { userId, documentId, pages: targets },
            { dedupeKey: `extract-${documentId}-${Math.floor(Date.now() / 60_000)}` }
          );
        } catch (error) {
          log.warn(`document ${documentId} · could not queue extraction`, error);
        }
      }

      await this.watcher.follow(session, known, targets);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Extraction failed.";
      log.error(`document ${documentId} · extraction stream failed`, error);
      queue.push({ event: "error", data: { error: message } });
    } finally {
      clearInterval(heartbeat);
      queue.end();
    }
  }

  private async alreadyUnderway(
    userId: string,
    documentId: string,
    uploadedAt: number
  ): Promise<boolean> {
    if (await this.lease.isHeld(userId, documentId)) return true;
    const age = Date.now() - uploadedAt;
    return age >= 0 && age < UPLOAD_GRACE_MS;
  }

  private async snapshot(
    session: PageExtractionSession,
    file: DocumentPagesFile | null,
    targets: readonly number[],
    done: boolean
  ): Promise<PageExtractionEvent> {
    return {
      event: "progress",
      data: {
        pageCount: file?.pageCount || session.pageCount,
        extracted: extractedPages(file),
        failed: file?.failed ?? [],
        extracting: done ? [] : await this.extractingPages(session, file, targets),
        done
      }
    };
  }

  private async extractingPages(
    session: PageExtractionSession,
    file: DocumentPagesFile | null,
    targets: readonly number[]
  ): Promise<number[]> {
    const active = await this.lease.activePages(session.userId, session.documentId);
    if (active.length > 0) return active;
    return this.driver.nextBatch(file, session.pageCount, targets);
  }
}
