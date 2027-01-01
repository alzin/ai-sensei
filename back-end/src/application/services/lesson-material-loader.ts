import { NotFoundError } from "@/domain/errors/app-error";
import { buildLessonMaterial } from "@/domain/logic/lesson-material";
import { normalizeLessonPages } from "@/domain/logic/lesson-page-selection";
import type { DocumentRepository } from "@/domain/repositories/document-repository";
import type { LoadLessonPagesUseCase } from "@/application/use-cases/documents/load-lesson-pages.use-case";

export interface LessonMaterialRequest {
  readonly userId: string;
  readonly documentId: string;
  readonly selectedPages: number[];
}

export interface LessonMaterial {
  readonly documentId: string;
  readonly selectedPages: number[];
  readonly text: string;
}

export class LessonMaterialLoader {
  constructor(
    private readonly repository: DocumentRepository,
    private readonly loadLessonPages: Pick<LoadLessonPagesUseCase, "execute">
  ) { }

  async load(request: LessonMaterialRequest): Promise<LessonMaterial> {
    const document = await this.repository.findById(request.documentId, request.userId);
    if (!document) throw new NotFoundError("Document not found.");

    const selectedPages = normalizeLessonPages(request.selectedPages, document.pageCount);
    const pages = await this.loadLessonPages.execute({
      userId: request.userId,
      documentId: document.id,
      storagePath: document.storagePath,
      pageNumbers: selectedPages
    });
    return { documentId: document.id, selectedPages, text: buildLessonMaterial(pages, selectedPages) };
  }
}
