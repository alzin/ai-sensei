import OpenAI from "openai";
import type { EnvConfig } from "@/config/env.config";
import {
  LIVE_CLIENT_SECRET_TTL_SECONDS,
  LIVE_LESSON_TOOLS,
  LIVE_MAX_OUTPUT_TOKENS
} from "@/config/live-lesson.config";
import { UpstreamError } from "@/domain/errors/app-error";
import type {
  LiveSessionCredentials,
  LiveSessionRequest,
  LiveSessionService
} from "@/domain/services/live-session-service";

export interface LiveSessionModels {
  readonly model: string;
  readonly transcriptionModel: string;
}

export function buildLiveSessionConfig(
  request: LiveSessionRequest,
  models: LiveSessionModels
): Record<string, unknown> {
  const language = request.language.trim().toLowerCase();
  const transcription = models.transcriptionModel
    ? { transcription: { model: models.transcriptionModel, ...(language ? { languages: [language] } : {}) } }
    : {};
  return {
    type: "realtime",
    model: models.model,
    instructions: request.instructions,
    output_modalities: ["audio"],
    audio: {
      input: {
        noise_reduction: { type: "far_field" },
        ...transcription,
        turn_detection: {
          type: "semantic_vad",
          eagerness: "auto",
          create_response: true,
          interrupt_response: true
        }
      },
      output: { voice: request.voice }
    },
    tools: LIVE_LESSON_TOOLS,
    tool_choice: "auto",
    max_output_tokens: LIVE_MAX_OUTPUT_TOKENS
  };
}

export class OpenAiLiveSessionService implements LiveSessionService {
  private readonly client: OpenAI;
  readonly model: string;
  private readonly transcriptionModel: string;

  constructor(config: EnvConfig) {
    this.client = new OpenAI({ apiKey: config.OPENAI_API_KEY });
    this.model = config.OPENAI_REALTIME_MODEL;
    this.transcriptionModel = config.OPENAI_REALTIME_TRANSCRIBE_MODEL;
  }

  get enabled(): boolean {
    return this.model.length > 0;
  }

  async createSession(request: LiveSessionRequest): Promise<LiveSessionCredentials> {
    const body = {
      session: buildLiveSessionConfig(request, {
        model: this.model,
        transcriptionModel: this.transcriptionModel
      }),
      expires_after: { anchor: "created_at", seconds: LIVE_CLIENT_SECRET_TTL_SECONDS }
    };
    const created = await this.client.realtime.clientSecrets.create(body as never);
    if (!created.value) {
      throw new UpstreamError("The live lesson could not be started.");
    }
    return { clientSecret: created.value, expiresAt: created.expires_at, model: this.model };
  }
}
