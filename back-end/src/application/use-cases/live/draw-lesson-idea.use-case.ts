import type { CostTracker } from "@/application/services/cost-tracker";
import type {
  LessonMaterialLoader,
  LessonMaterialRequest
} from "@/application/services/lesson-material-loader";
import type { LessonStep } from "@/domain/entities/lesson-plan";
import { NotFoundError } from "@/domain/errors/app-error";
import type { LessonPlanner } from "@/domain/services/lesson-planner";
import type { Logger } from "@/domain/services/logger";

export interface DrawLessonIdeaInput extends LessonMaterialRequest {
  readonly language: string;
  readonly planLanguage: string;
  readonly idea: string;
  readonly show: string;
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
    const planned = await this.planner.drawing({
      material: material.text,
      language: input.language,
      planLanguage: input.planLanguage,
      idea: input.idea,
      show: input.show
    });
    await this.costTracker.track(input.userId, planned.usage);

    this.logger
      .scope("live")
      .info(
        `extra drawing for document ${material.documentId} · ${planned.value.board.tool} · ${Date.now() - startedAt}ms`
      );
    return planned.value;
  }
}
