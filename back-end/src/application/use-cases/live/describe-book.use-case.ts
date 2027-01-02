import type { BookOverviews } from "@/application/services/book-overviews";
import type { CostTracker } from "@/application/services/cost-tracker";
import type { LoadLessonPagesUseCase } from "@/application/use-cases/documents/load-lesson-pages.use-case";
import { prereadPages } from "@/config/constant.config";
import type { BookContentsEntry, BookFile, BookOverview } from "@/domain/entities/book-overview";
import type { DocumentRecord } from "@/domain/entities/document";
import { NotFoundError } from "@/domain/errors/app-error";
import { chapterIndexes, placeOfEntry, tidyContents } from "@/domain/logic/book-contents";
import { askedBrain } from "@/domain/logic/lesson-brains";
import type { DocumentRepository } from "@/domain/repositories/document-repository";
import type { BookGuide } from "@/domain/services/book-guide";
import type { Logger } from "@/domain/services/logger";

export interface DescribeBookInput {
  readonly userId: string;
  readonly documentId: string;
  readonly contents?: ReadonlyArray<unknown>;
  readonly brain?: string;
}

export class DescribeBookUseCase {
  constructor(
    private readonly enabled: boolean,
    private readonly repository: DocumentRepository,
    private readonly loadLessonPages: Pick<LoadLessonPagesUseCase, "execute">,
    private readonly guide: Pick<BookGuide, "overview">,
    private readonly overviews: Pick<BookOverviews, "read" | "save" | "writtenOnce">,
    private readonly costTracker: Pick<CostTracker, "track">,
    private readonly logger: Logger
  ) { }

  async execute(input: DescribeBookInput): Promise<BookOverview> {
    if (!this.enabled) throw new NotFoundError("Book overviews are not available.");

    const document = await this.repository.findById(input.documentId, input.userId);
    if (!document) throw new NotFoundError("Document not found.");

    const contents = tidyContents(input.contents ?? [], document.pageCount);
    const stored = await this.overviews.read(input.userId, document.id);
    if (stored && (stored.contents.length > 0 || contents.length === 0)) return stored.overview;

    const written = await this.overviews.writtenOnce(input.userId, document.id, () =>
      this.written(input, document, contents)
    );
    if (!written) throw new NotFoundError("This book has no overview yet.");
    return written.overview;
  }

  private async written(
    input: DescribeBookInput,
    document: DocumentRecord,
    contents: BookContentsEntry[]
  ): Promise<BookFile> {
    const startedAt = Date.now();
    const pages = await this.loadLessonPages.execute({
      userId: input.userId,
      documentId: document.id,
      storagePath: document.storagePath,
      pageNumbers: prereadPages(document.pageCount)
    });
    const firstPages = pages
      .filter((page) => page.text.trim())
      .map((page) => `===== PAGE ${page.pageNumber} =====\n${page.text.trim()}`)
      .join("\n\n");

    const planned = await this.guide.overview({
      name: document.title || document.fileName,
      pageCount: document.pageCount,
      contents,
      firstPages,
      ...askedBrain(input)
    });
    await this.costTracker.track(input.userId, planned.usage);

    const chapters = chapterIndexes(contents).map((index, position) => {
      const { title, firstPage, lastPage } = placeOfEntry(contents, index, document.pageCount);
      return { title, firstPage, lastPage, line: planned.value.chapterLines[position] ?? "" };
    });
    const { title, about, audience } = planned.value;
    const file: BookFile = { version: 1, overview: { title, about, audience, chapters }, contents };
    await this.overviews.save(input.userId, document.id, file);
    this.logger
      .scope("live")
      .info(
        `book overview for document ${document.id} · ${chapters.length} chapters from ${contents.length} contents lines · ` +
        `${planned.usage.model} · ${Date.now() - startedAt}ms`
      );
    return file;
  }
}
