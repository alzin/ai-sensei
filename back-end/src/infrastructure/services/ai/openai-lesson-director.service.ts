import OpenAI from "openai";
import type { EnvConfig } from "@/config/env.config";
import {
  DUPLEX_MOVE_MAX_OUTPUT_TOKENS,
  DUPLEX_MOVE_REASONING_EFFORT,
  DUPLEX_MOVE_TIMEOUT_MS,
  lessonMoveInput,
  lessonMoveInstructions,
  lessonMoveSchema
} from "@/config/duplex-lesson.config";
import { lessonLanguage } from "@/config/lesson-plan.config";
import type { LessonBrains } from "@/domain/logic/lesson-brains";
import { lessonMoveFrom, type ChosenMove } from "@/domain/logic/lesson-move";
import type { LessonDirector, LessonMove, LessonMoveRequest } from "@/domain/services/lesson-director";
import type { Planned } from "@/domain/services/lesson-planner";
import { strictSchema } from "./strict-json-schema";

interface ChatReply {
  choices: { message?: { content?: string | null } }[];
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    prompt_tokens_details?: { cached_tokens?: number };
  };
}

function chosenFrom(text: string): ChosenMove {
  try {
    return JSON.parse(text) as ChosenMove;
  } catch {
    return {};
  }
}

export class OpenAiLessonDirectorService implements LessonDirector {
  private readonly client: OpenAI;
  private readonly schema = strictSchema(lessonMoveSchema(false));
  private readonly schemaWithWalk = strictSchema(lessonMoveSchema(true));

  constructor(
    config: Pick<EnvConfig, "OPENAI_API_KEY">,
    private readonly brains: LessonBrains
  ) {
    this.client = new OpenAI({ apiKey: config.OPENAI_API_KEY });
  }

  async move(request: LessonMoveRequest): Promise<Planned<LessonMove>> {
    const model = this.brains.chosen(request.brain);
    const completion = (await this.client.chat.completions.create(
      {
        model,
        messages: [
          {
            role: "developer",
            content: lessonMoveInstructions(
              lessonLanguage(request.language, request.planLanguage),
              request.walkReady
            )
          },
          { role: "user", content: lessonMoveInput(request) }
        ],
        reasoning_effort: DUPLEX_MOVE_REASONING_EFFORT,
        prompt_cache_key: "lesson-move",
        max_completion_tokens: DUPLEX_MOVE_MAX_OUTPUT_TOKENS,
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "lesson_move",
            schema: request.walkReady ? this.schemaWithWalk : this.schema,
            strict: true
          }
        }
      } as never,
      { timeout: DUPLEX_MOVE_TIMEOUT_MS }
    )) as unknown as ChatReply;
    const chosen = chosenFrom(completion.choices[0]?.message?.content ?? "");
    return {
      value: lessonMoveFrom(chosen, request.steps.length, request.walkReady),
      usage: {
        model,
        inputTokens: completion.usage?.prompt_tokens ?? 0,
        outputTokens: completion.usage?.completion_tokens ?? 0,
        cachedInputTokens: completion.usage?.prompt_tokens_details?.cached_tokens ?? 0
      }
    };
  }
}
