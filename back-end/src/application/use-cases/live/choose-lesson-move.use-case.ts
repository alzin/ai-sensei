import type { CostTracker } from "@/application/services/cost-tracker";
import type { AskedQuestion } from "@/domain/entities/lesson-plan";
import { NotFoundError } from "@/domain/errors/app-error";
import { askedBrain } from "@/domain/logic/lesson-brains";
import type { LessonDirector, LessonMove, SpokenLine } from "@/domain/services/lesson-director";
import type { Logger } from "@/domain/services/logger";

export interface ChooseLessonMoveInput {
  readonly userId: string;
  readonly language: string;
  readonly planLanguage: string;
  readonly topic: string;
  readonly steps: string[];
  readonly onBoard: number;
  readonly asked?: Partial<AskedQuestion> | null;
  readonly walkReady?: boolean;
  readonly spoken: SpokenLine[];
  readonly brain?: string;
}

function stillAsked(asked: ChooseLessonMoveInput["asked"]): AskedQuestion | null {
  const question = asked?.question?.trim();
  const answer = asked?.answer?.trim();
  return question && answer ? { question, answer } : null;
}

export class ChooseLessonMoveUseCase {
  constructor(
    private readonly enabled: boolean,
    private readonly director: LessonDirector,
    private readonly costTracker: Pick<CostTracker, "track">,
    private readonly logger: Logger
  ) { }

  async execute(input: ChooseLessonMoveInput): Promise<LessonMove> {
    if (!this.enabled) throw new NotFoundError("This lesson style is not available.");

    const startedAt = Date.now();
    const asked = stillAsked(input.asked);
    const chosen = await this.director.move({
      language: input.language,
      planLanguage: input.planLanguage,
      topic: input.topic,
      steps: input.steps,
      onBoard: input.onBoard,
      asked,
      walkReady: asked !== null && input.walkReady === true,
      spoken: input.spoken,
      ...askedBrain(input)
    });
    await this.costTracker.track(input.userId, chosen.usage);

    const move = chosen.value;
    this.logger
      .scope("live")
      .info(
        `lesson move ${move.kind}${move.step ? ` ${move.step}` : ""} after step ${input.onBoard} · ` +
        `${chosen.usage.model} · ` +
        `${Date.now() - startedAt}ms`
      );
    return move;
  }
}
