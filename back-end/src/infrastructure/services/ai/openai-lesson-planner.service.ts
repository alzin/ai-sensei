import OpenAI from "openai";
import type { EnvConfig } from "@/config/env.config";
import {
  LESSON_CHECK_SCHEMA,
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
  PLANNED_BOARD_TOOL_DEFINITIONS,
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
import type { LessonCheck, LessonOutline, LessonStep } from "@/domain/entities/lesson-plan";
import { UpstreamError } from "@/domain/errors/app-error";
import type { LessonBrains } from "@/domain/logic/lesson-brains";
import { askedAboutACase } from "@/domain/logic/lesson-check";
import type { AiUsage } from "@/domain/services/ai-usage";
import type {
  LessonDrawingRequest,
  LessonCheckRequest,
  LessonHintRequest,
  LessonQuestionRequest,
  LessonOutlineRequest,
  LessonPlanner,
  LessonStepRequest,
  Planned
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

interface PlannedStep extends Omit<LessonStep, "check"> {
  readonly check: PlannedCheck | null;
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
    script: { type: "array", items: { type: "string" } },
    check: {
      anyOf: [LESSON_CHECK_SCHEMA, { type: "null" }]
    },
    quote: { type: ["string", "null"] }
  },
  required: ["explanation", "board", "script", "check", "quote"]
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

  async step(request: LessonStepRequest): Promise<Planned<LessonStep>> {
    const plan = request.outline.steps
      .map((step, index) => `${index + 1}. ${step.title} (page ${step.page}): ${step.idea} Drawing: ${step.visual}`)
      .join("\n");
    const endsWithCheck = request.outline.steps[request.step - 1]?.check ?? false;
    return this.prepared(
      lessonStepInstructions(lessonLanguage(request.language, request.outline.language), endsWithCheck),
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
    return { value: { ...planned.value, check: null, quote: null }, usage: planned.usage };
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

  private async prepared(instructions: string, input: string, brain?: string): Promise<Planned<LessonStep>> {
    const planned = await this.structured<PlannedStep>({
      name: "lesson_step",
      instructions,
      input,
      schema: this.stepSchema,
      maxOutputTokens: LESSON_STEP_MAX_OUTPUT_TOKENS,
      reasoningEffort: LESSON_STEP_REASONING_EFFORT,
      brain
    });
    const { board, script, check, quote } = planned.value;
    return {
      value: {
        board: { tool: board.tool, args: withoutNulls(board.args) as Record<string, unknown> },
        script: script.map(spoken).filter(Boolean),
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
