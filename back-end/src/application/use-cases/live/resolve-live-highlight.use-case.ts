import type { Reference } from "@/domain/entities/chat";
import { NotFoundError } from "@/domain/errors/app-error";
import type { ReferenceSelector } from "@/domain/logic/citation/reference-selector";
import { normalizeLessonPages } from "@/domain/logic/lesson-page-selection";
import type { DocumentRepository } from "@/domain/repositories/document-repository";
import type { Logger } from "@/domain/services/logger";
import type { LoadLessonPagesUseCase } from "@/application/use-cases/documents/load-lesson-pages.use-case";

export interface ResolveLiveHighlightInput {
  readonly userId: string;
  readonly documentId: string;
  readonly selectedPages: number[];
  readonly pageNumber: number;
  readonly quote: string;
}

export class ResolveLiveHighlightUseCase {
  constructor(
    private readonly repository: DocumentRepository,
    private readonly loadLessonPages: Pick<LoadLessonPagesUseCase, "execute">,
    private readonly referenceSelector: Pick<ReferenceSelector, "select">,
    private readonly logger: Logger
  ) { }

  async execute(input: ResolveLiveHighlightInput): Promise<Reference | null> {
    const document = await this.repository.findById(input.documentId, input.userId);
    if (!document) {
      throw new NotFoundError("Document not found.");
    }

    const selectedPages = normalizeLessonPages(input.selectedPages, document.pageCount);
    const pages = await this.loadLessonPages.execute({
      userId: input.userId,
      documentId: document.id,
      storagePath: document.storagePath,
      pageNumbers: selectedPages
    });

    const reference = this.referenceSelector.select({
      pages,
      citedCandidates: [{ pageNumber: input.pageNumber, quote: input.quote }]
    });
    this.logger
      .scope("live")
      .info(
        reference
          ? `highlight → page ${reference.pageNumber}`
          : `highlight not found on page ${input.pageNumber}: "${this.logger.preview(input.quote)}"`
      );
    return reference;
  }
}
