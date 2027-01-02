import type { CostTracker } from "@/application/services/cost-tracker";
import type {
  LessonMaterialLoader,
  LessonMaterialRequest
} from "@/application/services/lesson-material-loader";
import type { LessonOutline } from "@/domain/entities/lesson-plan";
import { NotFoundError } from "@/domain/errors/app-error";
import { askedBrain } from "@/domain/logic/lesson-brains";
import type { LessonPlanner } from "@/domain/services/lesson-planner";
import type { Logger } from "@/domain/services/logger";

export interface PlanLiveLessonInput extends LessonMaterialRequest {
  readonly language: string;
  readonly teacherAsks?: boolean;
  readonly brain?: string;
}

const FIRST_STEP_WITH_A_CHECK = 1;

export class PlanLiveLessonUseCase {
  constructor(
    private readonly enabled: boolean,
    private readonly materials: Pick<LessonMaterialLoader, "load">,
    private readonly planner: Pick<LessonPlanner, "outline">,
    private readonly costTracker: Pick<CostTracker, "track">,
    private readonly logger: Logger
  ) { }

  async execute(input: PlanLiveLessonInput): Promise<LessonOutline> {
    if (!this.enabled) throw new NotFoundError("Lesson plans are not available.");

    const material = await this.materials.load(input);
    if (!material.text) throw new NotFoundError("These pages have no text to plan from.");

    const startedAt = Date.now();
    const planned = await this.planner.outline({
      material: material.text,
      language: input.language,
      ...askedBrain(input)
    });
    await this.costTracker.track(input.userId, planned.usage);

    const asks = input.teacherAsks ?? true;
    const steps = planned.value.steps.map((step, index) => ({
      ...step,
      check: asks && step.check && index >= FIRST_STEP_WITH_A_CHECK
    }));
    this.logger
      .scope("live")
      .info(
        `lesson plan for document ${material.documentId} · pages=[${material.selectedPages.join(", ")}] · ` +
        `${steps.length} steps · ${planned.value.language || "language of the pages"} · ${planned.usage.model} · ` +
        `${Date.now() - startedAt}ms`
      );
    return { ...planned.value, steps };
  }
}
