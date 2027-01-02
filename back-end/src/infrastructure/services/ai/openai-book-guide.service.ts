import OpenAI from "openai";
import {
  BOOK_OVERVIEW_INSTRUCTIONS,
  BOOK_OVERVIEW_MAX_OUTPUT_TOKENS,
  BOOK_OVERVIEW_REASONING_EFFORT,
  BOOK_OVERVIEW_SCHEMA,
  BOOK_OVERVIEW_SECOND_TRY_AFTER_MS,
  BOOK_OVERVIEW_TIMEOUT_MS,
  BOOK_PLACE_INSTRUCTIONS,
  BOOK_PLACE_MAX_OUTPUT_TOKENS,
  BOOK_PLACE_SCHEMA,
  BOOK_PLACE_SECOND_TRY_AFTER_MS,
  BOOK_PLACE_TIMEOUT_MS,
  bookOverviewInput,
  bookPlaceInput,
  chapterLine,
  sentence
} from "@/config/book-guide.config";
import type { EnvConfig } from "@/config/env.config";
import { UpstreamError } from "@/domain/errors/app-error";
import { chapterIndexes } from "@/domain/logic/book-contents";
import type { LessonBrains } from "@/domain/logic/lesson-brains";
import type { AiUsage } from "@/domain/services/ai-usage";
import type {
  BookGuide,
  BookOverviewRequest,
  BookPlaceRequest,
  PickedPlace,
  WrittenOverview
} from "@/domain/services/book-guide";
import type { Planned } from "@/domain/services/lesson-planner";
import { firstToAnswer } from "./first-to-answer";
import { strictSchema } from "./strict-json-schema";

interface Question {
  readonly name: string;
  readonly instructions: string;
  readonly input: string;
  readonly schema: Record<string, unknown>;
  readonly maxOutputTokens: number;
  readonly timeoutMs: number;
  readonly secondTryAfterMs: number;
  readonly brain?: string;
}

interface ChatReply {
  choices: { message?: { content?: string | null } }[];
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    prompt_tokens_details?: { cached_tokens?: number };
  };
}

interface OverviewReply {
  title?: unknown;
  about?: unknown;
  audience?: unknown;
  chapters?: { number?: unknown; line?: unknown }[];
}

function wholeNumber(value: unknown): number {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : 0;
}

export class OpenAiBookGuideService implements BookGuide {
  private readonly client: OpenAI;
  private readonly overviewSchema = strictSchema(BOOK_OVERVIEW_SCHEMA);
  private readonly placeSchema = strictSchema(BOOK_PLACE_SCHEMA);

  constructor(
    config: Pick<EnvConfig, "OPENAI_API_KEY">,
    private readonly brains: LessonBrains
  ) {
    this.client = new OpenAI({ apiKey: config.OPENAI_API_KEY });
  }

  async overview(request: BookOverviewRequest): Promise<Planned<WrittenOverview>> {
    const written = await this.answered<OverviewReply>({
      name: "book_overview",
      instructions: BOOK_OVERVIEW_INSTRUCTIONS,
      input: bookOverviewInput(request),
      schema: this.overviewSchema,
      maxOutputTokens: BOOK_OVERVIEW_MAX_OUTPUT_TOKENS,
      timeoutMs: BOOK_OVERVIEW_TIMEOUT_MS,
      secondTryAfterMs: BOOK_OVERVIEW_SECOND_TRY_AFTER_MS,
      brain: request.brain
    });
    const lines = new Map<number, string>();
    (written.value.chapters ?? []).forEach((chapter) => lines.set(wholeNumber(chapter.number), chapterLine(chapter.line)));
    return {
      value: {
        title: sentence(written.value.title),
        about: sentence(written.value.about),
        audience: sentence(written.value.audience),
        chapterLines: chapterIndexes(request.contents).map((_, position) => lines.get(position + 1) ?? "")
      },
      usage: written.usage
    };
  }

  async place(request: BookPlaceRequest): Promise<Planned<PickedPlace>> {
    const picked = await this.answered<{ entry?: unknown; page?: unknown }>({
      name: "book_place",
      instructions: BOOK_PLACE_INSTRUCTIONS,
      input: bookPlaceInput(request),
      schema: this.placeSchema,
      maxOutputTokens: BOOK_PLACE_MAX_OUTPUT_TOKENS,
      timeoutMs: BOOK_PLACE_TIMEOUT_MS,
      secondTryAfterMs: BOOK_PLACE_SECOND_TRY_AFTER_MS,
      brain: request.brain
    });
    return {
      value: { entry: wholeNumber(picked.value.entry), page: wholeNumber(picked.value.page) },
      usage: picked.usage
    };
  }

  private async answered<T>(question: Question): Promise<Planned<T>> {
    const model = this.brains.chosen(question.brain);
    const reply = await firstToAnswer((signal) => this.ask(model, question, signal), question.secondTryAfterMs);
    return { value: this.parsed<T>(reply.choices[0]?.message?.content ?? ""), usage: this.usageOf(model, reply) };
  }

  private async ask(model: string, question: Question, signal: AbortSignal): Promise<ChatReply> {
    const completion = await this.client.chat.completions.create(
      {
        model,
        messages: [
          { role: "developer", content: question.instructions },
          { role: "user", content: question.input }
        ],
        reasoning_effort: BOOK_OVERVIEW_REASONING_EFFORT,
        prompt_cache_key: `book-${question.name}`,
        max_completion_tokens: question.maxOutputTokens,
        response_format: {
          type: "json_schema",
          json_schema: { name: question.name, schema: question.schema, strict: true }
        }
      } as never,
      { timeout: question.timeoutMs, signal }
    );
    return completion as unknown as ChatReply;
  }

  private parsed<T>(text: string): T {
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new UpstreamError("The book could not be read.");
    }
  }

  private usageOf(model: string, reply: ChatReply): AiUsage {
    return {
      model,
      inputTokens: reply.usage?.prompt_tokens ?? 0,
      outputTokens: reply.usage?.completion_tokens ?? 0,
      cachedInputTokens: reply.usage?.prompt_tokens_details?.cached_tokens ?? 0
    };
  }
}
