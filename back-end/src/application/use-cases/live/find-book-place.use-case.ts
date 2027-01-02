import type { BookOverviews } from "@/application/services/book-overviews";
import type { CostTracker } from "@/application/services/cost-tracker";
import { BOOK_WAIT_FOR_A_CALL_MS } from "@/config/book-guide.config";
import type { BookPlace } from "@/domain/entities/book-overview";
import { NotFoundError } from "@/domain/errors/app-error";
import { placeAround, placeOfEntry, tidyContents } from "@/domain/logic/book-contents";
import { askedBrain } from "@/domain/logic/lesson-brains";
import type { DocumentRepository } from "@/domain/repositories/document-repository";
import type { BookGuide } from "@/domain/services/book-guide";
import type { Logger } from "@/domain/services/logger";

export interface FindBookPlaceInput {
  readonly userId: string;
  readonly documentId: string;
  readonly wanted: string;
  readonly selectedPages?: number[];
  readonly contents?: ReadonlyArray<unknown>;
  readonly brain?: string;
}

export class FindBookPlaceUseCase {
  constructor(
    private readonly enabled: boolean,
    private readonly repository: DocumentRepository,
    private readonly guide: Pick<BookGuide, "place">,
    private readonly overviews: Pick<BookOverviews, "within">,
    private readonly costTracker: Pick<CostTracker, "track">,
    private readonly logger: Logger
  ) { }

  async execute(input: FindBookPlaceInput): Promise<BookPlace | null> {
    if (!this.enabled) throw new NotFoundError("Book overviews are not available.");

    const document = await this.repository.findById(input.documentId, input.userId);
    if (!document) throw new NotFoundError("Document not found.");

    const book = await this.overviews.within(input.userId, document.id, BOOK_WAIT_FOR_A_CALL_MS);
    const stored = book?.contents ?? [];
    const contents = stored.length > 0 ? stored : tidyContents(input.contents ?? [], document.pageCount);
    const startedAt = Date.now();
    const planned = await this.guide.place({
      wanted: input.wanted,
      lessonPages: input.selectedPages ?? [],
      pageCount: document.pageCount,
      contents,
      ...askedBrain(input)
    });
    await this.costTracker.track(input.userId, planned.usage);

    const { entry, page } = planned.value;
    const place =
      entry >= 1 && entry <= contents.length
        ? placeOfEntry(contents, entry - 1, document.pageCount)
        : page >= 1 && page <= document.pageCount
          ? placeAround(contents, page, document.pageCount)
          : null;
    this.logger
      .scope("live")
      .info(
        `book place for document ${document.id} · ` +
        `${place ? `pages ${place.firstPage}-${place.lastPage} from page ${place.startPage}` : "not found"} · ` +
        `${planned.usage.model} · ${Date.now() - startedAt}ms`
      );
    return place;
  }
}
