import type { CostTracker } from "@/application/services/cost-tracker";
import type {
  LessonMaterialLoader,
  LessonMaterialRequest
} from "@/application/services/lesson-material-loader";
import type { AskedQuestion, LessonStep } from "@/domain/entities/lesson-plan";
import { NotFoundError } from "@/domain/errors/app-error";
import { askedBrain } from "@/domain/logic/lesson-brains";
import { showsTheAnswer } from "@/domain/logic/lesson-check";
import type { LessonDrawingRequest, LessonPlanner } from "@/domain/services/lesson-planner";
import type { Logger } from "@/domain/services/logger";

export interface DrawLessonIdeaInput extends LessonMaterialRequest {
  readonly language: string;
  readonly planLanguage: string;
  readonly idea: string;
  readonly show: string;
  readonly unanswered?: Partial<AskedQuestion> | null;
  readonly brain?: string;
}

function stillAsked(unanswered: DrawLessonIdeaInput["unanswered"]): AskedQuestion | null {
  const question = unanswered?.question?.trim();
  const answer = unanswered?.answer?.trim();
  return question && answer ? { question, answer } : null;
}

export class DrawLessonIdeaUseCase {
  constructor(
    private readonly enabled: boolean,
    private readonly materials: Pick<LessonMaterialLoader, "load">,
    private readonly planner: Pick<LessonPlanner, "drawing">,
    private readonly costTracker: Pick<CostTracker, "track">,
    private readonly logger: Logger
  ) { }

  async execute(input: DrawLessonIdeaInput): Promise<LessonStep> {
    if (!this.enabled) throw new NotFoundError("Lesson plans are not available.");

    const material = await this.materials.load(input);
    const startedAt = Date.now();
    const drawn = await this.withoutTheAnswer(input.userId, {
      material: material.text,
      language: input.language,
      planLanguage: input.planLanguage,
      idea: input.idea,
      show: input.show,
      unanswered: stillAsked(input.unanswered),
      ...askedBrain(input)
    });

    this.logger
      .scope("live")
      .info(`extra drawing for document ${material.documentId} · ${drawn.board.tool} · ${Date.now() - startedAt}ms`);
    return drawn;
  }

  private async withoutTheAnswer(userId: string, request: LessonDrawingRequest): Promise<LessonStep> {
    const first = await this.drawn(userId, request);
    const answer = request.unanswered?.answer;
    if (!answer || !showsTheAnswer(first, answer)) return first;
    const second = await this.drawn(userId, request);
    if (showsTheAnswer(second, answer)) this.logger.scope("live").warn("an extra drawing gives an open answer away");
    return second;
  }

  private async drawn(userId: string, request: LessonDrawingRequest): Promise<LessonStep> {
    const planned = await this.planner.drawing(request);
    await this.costTracker.track(userId, planned.usage);
    return planned.value;
  }
}
