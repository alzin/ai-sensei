import type { CostTracker } from "@/application/services/cost-tracker";
import type {
  LessonMaterialLoader,
  LessonMaterialRequest
} from "@/application/services/lesson-material-loader";
import type { LessonCheck, LessonOutline, LessonStep, OutputGuess } from "@/domain/entities/lesson-plan";
import { NotFoundError, ValidationError } from "@/domain/errors/app-error";
import { sameOutput, spokenOutput } from "@/domain/logic/code-walk";
import { askedBrain } from "@/domain/logic/lesson-brains";
import { offersTheAnswer, tellingWords, withSafeHint } from "@/domain/logic/lesson-check";
import type { AskedOutput, LessonPlanner, PlannedLessonStep } from "@/domain/services/lesson-planner";
import type { Logger } from "@/domain/services/logger";

export interface PrepareLessonStepInput extends LessonMaterialRequest {
  readonly language: string;
  readonly outline: LessonOutline;
  readonly step: number;
  readonly teacherAsks?: boolean;
  readonly brain?: string;
}

export class PrepareLessonStepUseCase {
  constructor(
    private readonly enabled: boolean,
    private readonly materials: Pick<LessonMaterialLoader, "load">,
    private readonly planner: Pick<
      LessonPlanner,
      "step" | "run" | "questionSaysBack" | "question" | "hintGivesAway" | "hint"
    >,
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
      step: input.step,
      mayAskForOutput: input.teacherAsks !== false,
      ...askedBrain(input)
    });
    await this.costTracker.track(input.userId, planned.usage);

    this.logger
      .scope("live")
      .info(
        `lesson step ${input.step} for document ${material.documentId} · ${planned.value.board.tool} · ` +
        `${planned.usage.model} · ` +
        `${Date.now() - startedAt}ms`
      );
    const { guess, ...taught } = planned.value;
    if (guess) return this.withTheOutputToGuess(input, taught, guess);
    const asked = outlined.check ? taught.check : null;
    if (!asked) return { ...taught, check: null };
    const toWorkOut = await this.withAQuestionToWorkOut(input, outlined.idea, taught.script, asked);
    return { ...taught, check: await this.withAHint(input, taught.script, toWorkOut) };
  }

  private async withTheOutputToGuess(
    input: PrepareLessonStepInput,
    taught: Omit<PlannedLessonStep, "guess">,
    { prints, question, hint }: AskedOutput
  ): Promise<LessonStep> {
    const asked = { question, answer: spokenOutput(prints), hint };
    const [ran, check] = await Promise.all([
      this.ranByItself(input, taught),
      this.withAHint(input, taught.script, asked)
    ]);
    const agreed = ran !== null && sameOutput(ran.prints, prints);
    this.logger.scope("live").info(`lesson step ${input.step} · output to guess ${agreed ? "agreed on" : "left out"}`);
    return agreed ? { ...taught, check, guess: ran } : { ...taught, check: null };
  }

  private async ranByItself(
    input: PrepareLessonStepInput,
    { board }: Pick<LessonStep, "board">
  ): Promise<OutputGuess | null> {
    try {
      const ran = await this.planner.run({
        language: input.language,
        planLanguage: input.outline.language,
        codeLanguage: String(board.args.language ?? ""),
        code: String(board.args.code ?? ""),
        ...askedBrain(input)
      });
      await this.costTracker.track(input.userId, ran.usage);
      return ran.value;
    } catch (error) {
      this.logger.scope("live").warn(`program not run through for lesson step ${input.step}`, error);
      return null;
    }
  }

  private async withAQuestionToWorkOut(
    input: PrepareLessonStepInput,
    idea: string,
    script: ReadonlyArray<string>,
    asked: LessonCheck
  ): Promise<LessonCheck> {
    try {
      if (!(await this.onlyAsksBack(input, script, asked))) return asked;
      const second = await this.planner.question({
        language: input.language,
        planLanguage: input.outline.language,
        idea,
        script,
        check: asked,
        ...askedBrain(input)
      });
      await this.costTracker.track(input.userId, second.usage);
      this.logger
        .scope("live")
        .info(`lesson step ${input.step} · question only asked a sentence back · ${second.value ? "written again" : "kept"}`);
      return second.value ?? asked;
    } catch (error) {
      this.logger.scope("live").warn(`question not checked a second time for lesson step ${input.step}`, error);
      return asked;
    }
  }

  private async onlyAsksBack(
    input: PrepareLessonStepInput,
    script: ReadonlyArray<string>,
    asked: LessonCheck
  ): Promise<boolean> {
    if (offersTheAnswer(asked)) return true;
    const verdict = await this.planner.questionSaysBack({ script, check: asked, ...askedBrain(input) });
    await this.costTracker.track(input.userId, verdict.usage);
    return verdict.value;
  }

  private async withAHint(
    input: PrepareLessonStepInput,
    script: ReadonlyArray<string>,
    asked: LessonCheck
  ): Promise<LessonCheck> {
    const first = await this.withCheckedHint(input, script, asked);
    if (first.hint) return first;
    const second = await this.withSecondHint(input, script, first);
    const checked = second.hint ? await this.withCheckedHint(input, script, second) : second;
    this.logger.scope("live").info(`lesson step ${input.step} · first hint told the answer · second ${checked.hint ? "kept" : "dropped"}`);
    return checked;
  }

  private async withCheckedHint(
    input: PrepareLessonStepInput,
    script: ReadonlyArray<string>,
    asked: LessonCheck
  ): Promise<LessonCheck> {
    const check = withSafeHint(asked);
    if (!check.hint) return check;
    try {
      const verdict = await this.planner.hintGivesAway({ script, check, ...askedBrain(input) });
      await this.costTracker.track(input.userId, verdict.usage);
      return verdict.value ? { ...check, hint: "" } : check;
    } catch (error) {
      this.logger.scope("live").warn(`hint not checked a second time for lesson step ${input.step}`, error);
      return check;
    }
  }

  private async withSecondHint(
    input: PrepareLessonStepInput,
    script: ReadonlyArray<string>,
    check: LessonCheck
  ): Promise<LessonCheck> {
    try {
      const second = await this.planner.hint({
        language: input.language,
        planLanguage: input.outline.language,
        script,
        question: check.question,
        answer: check.answer,
        avoid: tellingWords(check),
        ...askedBrain(input)
      });
      await this.costTracker.track(input.userId, second.usage);
      return { ...check, hint: second.value };
    } catch (error) {
      this.logger.scope("live").warn(`no second hint for lesson step ${input.step}`, error);
      return check;
    }
  }
}
