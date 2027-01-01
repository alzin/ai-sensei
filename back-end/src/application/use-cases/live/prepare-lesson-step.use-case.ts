import type { CostTracker } from "@/application/services/cost-tracker";
import type {
  LessonMaterialLoader,
  LessonMaterialRequest
} from "@/application/services/lesson-material-loader";
import type { LessonOutline, LessonStep } from "@/domain/entities/lesson-plan";
import { NotFoundError, ValidationError } from "@/domain/errors/app-error";
import type { LessonPlanner } from "@/domain/services/lesson-planner";
import type { Logger } from "@/domain/services/logger";

export interface PrepareLessonStepInput extends LessonMaterialRequest {
  readonly language: string;
  readonly outline: LessonOutline;
  readonly step: number;
}

export class PrepareLessonStepUseCase {
  constructor(
    private readonly enabled: boolean,
    private readonly materials: Pick<LessonMaterialLoader, "load">,
    private readonly planner: Pick<LessonPlanner, "step">,
    private readonly costTracker: Pick<CostTracker, "track">,
    private readonly logger: Logger
  ) { }

  async execute(input: PrepareLessonStepInput): Promise<LessonStep> {
    if (!this.enabled) throw new NotFoundError("Lesson plans are not available.");
    const outlined = input.outline.steps[input.step - 1];
    if (!outlined) throw new ValidationError("That step is not in the lesson plan.");

    const material = await this.materials.load(input);
    const startedAt = Date.now();
    const planned = await this.planner.step({
      material: material.text,
      language: input.language,
      outline: input.outline,
      step: input.step
    });
    await this.costTracker.track(input.userId, planned.usage);

    this.logger
      .scope("live")
      .info(
        `lesson step ${input.step} for document ${material.documentId} · ${planned.value.board.tool} · ` +
        `${Date.now() - startedAt}ms`
      );
    return outlined.check ? planned.value : { ...planned.value, check: null };
  }
}
