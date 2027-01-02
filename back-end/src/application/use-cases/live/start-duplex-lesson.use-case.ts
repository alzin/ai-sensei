import type { BookOverviews } from "@/application/services/book-overviews";
import type { LoadLessonPagesUseCase } from "@/application/use-cases/documents/load-lesson-pages.use-case";
import type { LiveVoices } from "@/application/use-cases/live/start-live-lesson.use-case";
import {
  buildDuplexTutorInstructions,
  duplexOpeningLine,
  type DuplexOpening
} from "@/config/duplex-lesson.config";
import type { LiveTeacher } from "@/config/prompt.config";
import { BOOK_WAIT_FOR_A_CALL_MS, bookBriefForVoice } from "@/config/book-guide.config";
import { NotFoundError } from "@/domain/errors/app-error";
import { buildLessonMaterial } from "@/domain/logic/lesson-material";
import { normalizeLessonPages } from "@/domain/logic/lesson-page-selection";
import type { DocumentRepository } from "@/domain/repositories/document-repository";
import type { DuplexSessionAnswer, DuplexSessionService } from "@/domain/services/duplex-session-service";
import type { Logger } from "@/domain/services/logger";

export interface StartDuplexLessonInput {
  readonly userId: string;
  readonly documentId: string;
  readonly selectedPages: number[];
  readonly language: string;
  readonly teacherAsks?: boolean;
  readonly teacher?: LiveTeacher;
  readonly opening?: DuplexOpening;
  readonly sdp: string;
}

export class StartDuplexLessonUseCase {
  constructor(
    private readonly repository: DocumentRepository,
    private readonly loadLessonPages: Pick<LoadLessonPagesUseCase, "execute">,
    private readonly sessions: DuplexSessionService,
    private readonly voices: LiveVoices,
    private readonly logger: Logger,
    private readonly books?: Pick<BookOverviews, "within">
  ) { }

  async execute(input: StartDuplexLessonInput): Promise<DuplexSessionAnswer> {
    const log = this.logger.scope("live");
    if (!this.sessions.enabled) throw new NotFoundError("This lesson style is not available.");

    const document = await this.repository.findById(input.documentId, input.userId);
    if (!document) {
      log.warn(`document ${input.documentId} not found`);
      throw new NotFoundError("Document not found.");
    }

    const selectedPages = normalizeLessonPages(input.selectedPages, document.pageCount);
    const pages = await this.loadLessonPages.execute({
      userId: input.userId,
      documentId: document.id,
      storagePath: document.storagePath,
      pageNumbers: selectedPages
    });

    const book = await this.books?.within(input.userId, document.id, BOOK_WAIT_FOR_A_CALL_MS);
    const teacher = input.teacher ?? "classic";
    const instructions = buildDuplexTutorInstructions({
      allowAsking: input.teacherAsks ?? true,
      teacher,
      language: input.language,
      lessonMaterial: buildLessonMaterial(pages, selectedPages),
      bookBrief: bookBriefForVoice(book ?? null, selectedPages)
    });

    const answer = await this.sessions.connect({
      instructions,
      openingLine: duplexOpeningLine(input.opening ?? "greeting", input.language),
      voice: teacher === "classic" ? this.voices.default : this.voices.female,
      offerSdp: input.sdp
    });

    log.info(
      `duplex lesson on document ${document.id} · model=${answer.model} · ` +
      `pages=[${selectedPages.join(", ")}] · instructions=${instructions.length} chars`
    );
    return answer;
  }
}
