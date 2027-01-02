import OpenAI from "openai";
import type { EnvConfig } from "@/config/env.config";
import {
  LESSON_CHECK_SCHEMA,
  LESSON_GUESS_SCHEMA,
  LESSON_HINT_CHECK_INSTRUCTIONS,
  LESSON_HINT_CHECK_MAX_OUTPUT_TOKENS,
  LESSON_HINT_CHECK_SCHEMA,
  LESSON_HINT_MAX_OUTPUT_TOKENS,
  LESSON_QUESTION_CHECK_INSTRUCTIONS,
  LESSON_QUESTION_CHECK_MAX_OUTPUT_TOKENS,
  LESSON_QUESTION_CHECK_SCHEMA,
  LESSON_QUESTION_MAX_OUTPUT_TOKENS,
  LESSON_HINT_SCHEMA,
  LESSON_HINT_TIMEOUT_MS,
  LESSON_OUTLINE_MAX_OUTPUT_TOKENS,
  LESSON_OUTLINE_SCHEMA,
  LESSON_PLAN_MAX_STEPS,
  LESSON_OUTLINE_REASONING_EFFORT,
  LESSON_PLAN_SECOND_TRY_AFTER_MS,
  LESSON_PLAN_TIMEOUT_MS,
  LESSON_STEP_MAX_OUTPUT_TOKENS,
  LESSON_STEP_REASONING_EFFORT,
  LESSON_RUN_MAX_OUTPUT_TOKENS,
  LESSON_RUN_SCHEMA,
  LESSON_SCRIPT_SCHEMA,
  PLANNED_BOARD_TOOL_DEFINITIONS,
  lessonRunInput,
  lessonRunInstructions,
  lessonDrawingInput,
  lessonDrawingInstructions,
  lessonHintCheckInput,
  lessonHintInput,
  lessonQuestionCheckInput,
  lessonQuestionInput,
  lessonQuestionInstructions,
  lessonHintInstructions,
  lessonLanguage,
  lessonOutlineInstructions,
  lessonStepInstructions
} from "@/config/lesson-plan.config";
import { LIVE_TOOL_BOARD_CODE } from "@/config/live-lesson.config";
import type { LessonCheck, LessonOutline, LessonStep, OutputGuess } from "@/domain/entities/lesson-plan";
import { UpstreamError } from "@/domain/errors/app-error";
import { languageOfCode } from "@/domain/logic/code-language";
import {
  linesOfSentences,
  tidyOutput,
  walkThrough,
  worthGuessing,
  type CopiedSentence,
  type CopiedWalkStep
} from "@/domain/logic/code-walk";
import type { LessonBrains } from "@/domain/logic/lesson-brains";
import { askedAboutACase } from "@/domain/logic/lesson-check";
import type { AiUsage } from "@/domain/services/ai-usage";
import type {
  AskedOutput,
  CodeRunRequest,
  LessonDrawingRequest,
  LessonCheckRequest,
  LessonHintRequest,
  LessonQuestionRequest,
  LessonOutlineRequest,
  LessonPlanner,
  LessonStepRequest,
  Planned,
  PlannedLessonStep
} from "@/domain/services/lesson-planner";
import { firstToAnswer } from "./first-to-answer";
import { strictSchema, withoutNulls } from "./strict-json-schema";

interface StructuredRequest {
  readonly name: string;
  readonly instructions: string;
  readonly input: string;
  readonly schema: Record<string, unknown>;
  readonly maxOutputTokens: number;
  readonly reasoningEffort: string;
  readonly timeoutMs?: number;
  readonly brain?: string;
}

interface ChatUsage {
  prompt_tokens?: number;
  completion_tokens?: number;
  prompt_tokens_details?: { cached_tokens?: number };
}

interface ChatReply {
  choices: { message?: { content?: string | null } }[];
  usage?: ChatUsage;
}

function spoken(sentence: string): string {
  return sentence.replace(/\*\*|`/g, "").trim();
}

interface PlannedCheck extends LessonCheck {
  readonly case?: string;
}

interface PlannedGuess {
  readonly prints: string;
  readonly question: string;
  readonly hint: string;
}

interface PlannedRun {
  readonly steps?: ReadonlyArray<CopiedWalkStep>;
  readonly certain?: boolean;
  readonly prints?: string;
}

interface PlannedStep extends Pick<LessonStep, "board" | "quote"> {
  readonly script: ReadonlyArray<CopiedSentence>;
  readonly guess: PlannedGuess | null;
  readonly check: PlannedCheck | null;
}

const LEFT_TO_THE_LESSON: ReadonlySet<string> = new Set(["learner_predicts"]);

function drawnWith(tool: string, args: Record<string, unknown>): Record<string, unknown> {
  const given = withoutNulls(args) as Record<string, unknown>;
  const drawn = Object.fromEntries(Object.entries(given).filter(([name]) => !LEFT_TO_THE_LESSON.has(name)));
  if (tool !== LIVE_TOOL_BOARD_CODE) return drawn;
  return { ...drawn, language: languageOfCode(String(drawn.language ?? ""), String(drawn.code ?? "")) };
}

function codeLinesOf(tool: string, args: Record<string, unknown>): string[] {
  return tool === LIVE_TOOL_BOARD_CODE && typeof args.code === "string" ? args.code.split(/\r?\n/) : [];
}

function askedOutput(guess: PlannedGuess | null, code: ReadonlyArray<string>): AskedOutput | undefined {
  if (!guess || code.length === 0 || !guess.question.trim()) return undefined;
  if (!worthGuessing(guess.prints)) return undefined;
  return { prints: tidyOutput(guess.prints), question: guess.question.trim(), hint: spoken(guess.hint) };
}

function guessFrom({ steps = [], certain, prints = "" }: PlannedRun, code: ReadonlyArray<string>): OutputGuess | null {
  const said = steps.map((step) => ({ ...step, said: spoken(step.said) }));
  const walk = walkThrough(said, prints, code);
  return certain === true && worthGuessing(prints) && walk.length > 0 ? { prints: tidyOutput(prints), walk } : null;
}

function writtenCheck(check: Partial<PlannedCheck>): LessonCheck | null {
  const question = (check.question ?? "").trim();
  const answer = (check.answer ?? "").trim();
  if (!question || !answer) return null;
  return askedAboutACase(check.case ?? "", { question, answer, hint: spoken(check.hint ?? "") });
}

function boardSchema(): Record<string, unknown> {
  return {
    anyOf: PLANNED_BOARD_TOOL_DEFINITIONS.map((tool) => ({
      type: "object",
      description: tool.description,
      properties: {
        tool: { type: "string", enum: [tool.name] },
        args: tool.parameters
      },
      required: ["tool", "args"]
    }))
  };
}

const STEP_SCHEMA: Record<string, unknown> = {
  type: "object",
  properties: {
    explanation: { type: "string" },
    board: boardSchema(),
    guess: { anyOf: [LESSON_GUESS_SCHEMA, { type: "null" }] },
    script: LESSON_SCRIPT_SCHEMA,
    check: {
      anyOf: [LESSON_CHECK_SCHEMA, { type: "null" }]
    },
    quote: { type: ["string", "null"] }
  },
  required: ["explanation", "board", "guess", "script", "check", "quote"]
};

function strictUnion(schema: Record<string, unknown>): Record<string, unknown> {
  const strict = strictSchema(schema);
  const properties = strict.properties as Record<string, Record<string, unknown>>;
  for (const property of Object.values(properties)) {
    if (!Array.isArray(property.anyOf)) continue;
    property.anyOf = (property.anyOf as Record<string, unknown>[]).map(strictSchema);
  }
  return strict;
}

export class OpenAiLessonPlannerService implements LessonPlanner {
  private readonly client: OpenAI;
  private readonly stepSchema = strictUnion(STEP_SCHEMA);
  private readonly outlineSchema = strictSchema(LESSON_OUTLINE_SCHEMA);
  private readonly hintSchema = strictSchema(LESSON_HINT_SCHEMA);
  private readonly hintCheckSchema = strictSchema(LESSON_HINT_CHECK_SCHEMA);
  private readonly questionCheckSchema = strictSchema(LESSON_QUESTION_CHECK_SCHEMA);
  private readonly questionSchema = strictSchema(LESSON_CHECK_SCHEMA);
  private readonly runSchema = strictSchema(LESSON_RUN_SCHEMA);

  constructor(
    config: Pick<EnvConfig, "OPENAI_API_KEY">,
    private readonly brains: LessonBrains
  ) {
    this.client = new OpenAI({ apiKey: config.OPENAI_API_KEY });
  }

  async outline(request: LessonOutlineRequest): Promise<Planned<LessonOutline>> {
    const planned = await this.structured<LessonOutline>({
      name: "lesson_outline",
      instructions: lessonOutlineInstructions(lessonLanguage(request.language)),
      input: request.material,
      schema: this.outlineSchema,
      maxOutputTokens: LESSON_OUTLINE_MAX_OUTPUT_TOKENS,
      reasoningEffort: LESSON_OUTLINE_REASONING_EFFORT,
      brain: request.brain
    });
    const steps = planned.value.steps.slice(0, LESSON_PLAN_MAX_STEPS);
    if (steps.length === 0) throw new UpstreamError("The lesson could not be planned.");
    const language = lessonLanguage(request.language, planned.value.language);
    return { value: { language, topic: planned.value.topic, steps }, usage: planned.usage };
  }

  async step(request: LessonStepRequest): Promise<Planned<PlannedLessonStep>> {
    const plan = request.outline.steps
      .map((step, index) => `${index + 1}. ${step.title} (page ${step.page}): ${step.idea} Drawing: ${step.visual}`)
      .join("\n");
    const endsWithCheck = request.outline.steps[request.step - 1]?.check ?? false;
    return this.prepared(
      lessonStepInstructions(
        lessonLanguage(request.language, request.outline.language),
        endsWithCheck,
        request.mayAskForOutput
      ),
      `${request.material}\n\nTHE PLAN OF THE LESSON\n${plan}\n\nPrepare step ${request.step}.`,
      request.brain
    );
  }

  async drawing(request: LessonDrawingRequest): Promise<Planned<LessonStep>> {
    const planned = await this.prepared(
      lessonDrawingInstructions(lessonLanguage(request.language, request.planLanguage)),
      lessonDrawingInput(request),
      request.brain
    );
    return { value: { ...planned.value, guess: undefined, check: null, quote: null }, usage: planned.usage };
  }

  async run(request: CodeRunRequest): Promise<Planned<OutputGuess | null>> {
    const planned = await this.structured<PlannedRun>({
      name: "lesson_code_run",
      instructions: lessonRunInstructions(lessonLanguage(request.language, request.planLanguage)),
      input: lessonRunInput(request),
      schema: this.runSchema,
      maxOutputTokens: LESSON_RUN_MAX_OUTPUT_TOKENS,
      reasoningEffort: LESSON_STEP_REASONING_EFFORT,
      timeoutMs: LESSON_HINT_TIMEOUT_MS,
      brain: request.brain
    });
    return { value: guessFrom(planned.value, request.code.split(/\r?\n/)), usage: planned.usage };
  }

  async questionSaysBack(request: LessonCheckRequest): Promise<Planned<boolean>> {
    const planned = await this.structured<{ says_back?: boolean }>({
      name: "lesson_question_check",
      instructions: LESSON_QUESTION_CHECK_INSTRUCTIONS,
      input: lessonQuestionCheckInput(request),
      schema: this.questionCheckSchema,
      maxOutputTokens: LESSON_QUESTION_CHECK_MAX_OUTPUT_TOKENS,
      reasoningEffort: LESSON_STEP_REASONING_EFFORT,
      timeoutMs: LESSON_HINT_TIMEOUT_MS,
      brain: request.brain
    });
    return { value: planned.value.says_back === true, usage: planned.usage };
  }

  async question(request: LessonQuestionRequest): Promise<Planned<LessonCheck | null>> {
    const planned = await this.structured<Partial<PlannedCheck>>({
      name: "lesson_question",
      instructions: lessonQuestionInstructions(lessonLanguage(request.language, request.planLanguage)),
      input: lessonQuestionInput(request),
      schema: this.questionSchema,
      maxOutputTokens: LESSON_QUESTION_MAX_OUTPUT_TOKENS,
      reasoningEffort: LESSON_STEP_REASONING_EFFORT,
      timeoutMs: LESSON_HINT_TIMEOUT_MS,
      brain: request.brain
    });
    return { value: writtenCheck(planned.value), usage: planned.usage };
  }

  async hintGivesAway(request: LessonCheckRequest): Promise<Planned<boolean>> {
    const planned = await this.structured<{ gives_away?: boolean }>({
      name: "lesson_hint_check",
      instructions: LESSON_HINT_CHECK_INSTRUCTIONS,
      input: lessonHintCheckInput(request),
      schema: this.hintCheckSchema,
      maxOutputTokens: LESSON_HINT_CHECK_MAX_OUTPUT_TOKENS,
      reasoningEffort: LESSON_STEP_REASONING_EFFORT,
      timeoutMs: LESSON_HINT_TIMEOUT_MS,
      brain: request.brain
    });
    return { value: planned.value.gives_away === true, usage: planned.usage };
  }

  async hint(request: LessonHintRequest): Promise<Planned<string>> {
    const planned = await this.structured<{ hint?: string }>({
      name: "lesson_hint",
      instructions: lessonHintInstructions(lessonLanguage(request.language, request.planLanguage)),
      input: lessonHintInput(request),
      schema: this.hintSchema,
      maxOutputTokens: LESSON_HINT_MAX_OUTPUT_TOKENS,
      reasoningEffort: LESSON_STEP_REASONING_EFFORT,
      timeoutMs: LESSON_HINT_TIMEOUT_MS,
      brain: request.brain
    });
    return { value: spoken(planned.value.hint ?? ""), usage: planned.usage };
  }

  private async prepared(instructions: string, input: string, brain?: string): Promise<Planned<PlannedLessonStep>> {
    const planned = await this.structured<PlannedStep>({
      name: "lesson_step",
      instructions,
      input,
      schema: this.stepSchema,
      maxOutputTokens: LESSON_STEP_MAX_OUTPUT_TOKENS,
      reasoningEffort: LESSON_STEP_REASONING_EFFORT,
      brain
    });
    const { board, guess, script, check, quote } = planned.value;
    const args = drawnWith(board.tool, board.args);
    const sentences = script.map((sentence) => ({ ...sentence, said: spoken(sentence.said) })).filter(({ said }) => said);
    const code = codeLinesOf(board.tool, args);
    return {
      value: {
        board: { tool: board.tool, args },
        script: sentences.map(({ said }) => said),
        lines: code.length > 0 ? linesOfSentences(sentences, code) : undefined,
        guess: askedOutput(guess, code),
        check: check && askedAboutACase(check.case ?? "", check),
        quote
      },
      usage: planned.usage
    };
  }

  private async structured<T>(request: StructuredRequest): Promise<Planned<T>> {
    const model = this.brains.chosen(request.brain);
    const reply = await firstToAnswer(
      (signal) => this.ask(model, request, signal),
      LESSON_PLAN_SECOND_TRY_AFTER_MS
    );
    return { value: this.parse<T>(reply.choices[0]?.message?.content ?? ""), usage: this.usageOf(model, reply.usage) };
  }

  private async ask(model: string, request: StructuredRequest, signal: AbortSignal): Promise<ChatReply> {
    const completion = await this.client.chat.completions.create(
      {
        model,
        messages: [
          { role: "developer", content: request.instructions },
          { role: "user", content: request.input }
        ],
        reasoning_effort: request.reasoningEffort,
        prompt_cache_key: `lesson-plan-${request.name}`,
        max_completion_tokens: request.maxOutputTokens,
        response_format: {
          type: "json_schema",
          json_schema: { name: request.name, schema: request.schema, strict: true }
        }
      } as never,
      { timeout: request.timeoutMs ?? LESSON_PLAN_TIMEOUT_MS, signal }
    );
    return completion as unknown as ChatReply;
  }

  private parse<T>(text: string): T {
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new UpstreamError("The lesson could not be planned.");
    }
  }

  private usageOf(model: string, usage: ChatUsage | undefined): AiUsage {
    return {
      model,
      inputTokens: usage?.prompt_tokens ?? 0,
      outputTokens: usage?.completion_tokens ?? 0,
      cachedInputTokens: usage?.prompt_tokens_details?.cached_tokens ?? 0
    };
  }
}
