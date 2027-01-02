import { buildLiveTutorInstructions, liveVoiceOf, type LiveTeacher, type LiveVoices } from "@/config/prompt.config";
import { BOOK_WAIT_FOR_A_CALL_MS, bookBriefForVoice } from "@/config/book-guide.config";
import { NotFoundError } from "@/domain/errors/app-error";
import { buildLessonMaterial } from "@/domain/logic/lesson-material";
import { normalizeLessonPages } from "@/domain/logic/lesson-page-selection";
import type { DocumentRepository } from "@/domain/repositories/document-repository";
import type {
  LiveCallAnswer,
  LiveSessionCredentials,
  LiveSessionRequest,
  LiveSessionService
} from "@/domain/services/live-session-service";
import type { Logger } from "@/domain/services/logger";
import type { BookOverviews } from "@/application/services/book-overviews";
import type { LoadLessonPagesUseCase } from "@/application/use-cases/documents/load-lesson-pages.use-case";

export interface StartLiveLessonInput {
  readonly userId: string;
  readonly documentId: string;
  readonly selectedPages: number[];
  readonly language: string;
  readonly teacherAsks?: boolean;
  readonly teacher?: LiveTeacher;
}

export class StartLiveLessonUseCase {
  constructor(
    private readonly repository: DocumentRepository,
    private readonly loadLessonPages: Pick<LoadLessonPagesUseCase, "execute">,
    private readonly sessions: LiveSessionService,
    private readonly voices: LiveVoices,
    private readonly logger: Logger,
    private readonly books?: Pick<BookOverviews, "within">
  ) { }

  async execute(input: StartLiveLessonInput): Promise<LiveSessionCredentials> {
    return this.sessions.createSession(await this.prepare(input));
  }

  async answer(input: StartLiveLessonInput, offerSdp: string): Promise<LiveCallAnswer> {
    return this.sessions.answerCall(await this.prepare(input), offerSdp);
  }

  private async prepare(input: StartLiveLessonInput): Promise<LiveSessionRequest> {
    const log = this.logger.scope("live");
    if (!this.sessions.enabled) {
      throw new NotFoundError("The live lesson is not available.");
    }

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
    const instructions = buildLiveTutorInstructions({
      allowAsking: input.teacherAsks ?? true,
      teacher,
      language: input.language,
      lessonMaterial: buildLessonMaterial(pages, selectedPages),
      bookBrief: bookBriefForVoice(book ?? null, selectedPages)
    });

    log.info(
      `live lesson on document ${document.id} · model=${this.sessions.model} · ` +
      `pages=[${selectedPages.join(", ")}] · instructions=${instructions.length} chars`
    );
    return { instructions, voice: liveVoiceOf(teacher, this.voices), language: input.language };
  }
}
