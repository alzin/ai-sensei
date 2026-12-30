import OpenAI from "openai";
import type { EnvConfig } from "@/config/env.config";
import {
  LIVE_CLIENT_SECRET_TTL_SECONDS,
  LIVE_LESSON_TOOLS
} from "@/config/live-lesson.config";
import { UpstreamError } from "@/domain/errors/app-error";
import type {
  LiveSessionCredentials,
  LiveSessionRequest,
  LiveSessionService
} from "@/domain/services/live-session-service";

const TRANSCRIPTION_MODEL = "gpt-transcribe";

export class OpenAiLiveSessionService implements LiveSessionService {
  private readonly client: OpenAI;
  readonly model: string;

  constructor(config: EnvConfig) {
    this.client = new OpenAI({ apiKey: config.OPENAI_API_KEY });
    this.model = config.OPENAI_REALTIME_MODEL;
  }

  get enabled(): boolean {
    return this.model.length > 0;
  }

  async createSession(request: LiveSessionRequest): Promise<LiveSessionCredentials> {
    const body = {
      session: this.sessionConfig(request),
      expires_after: { anchor: "created_at", seconds: LIVE_CLIENT_SECRET_TTL_SECONDS }
    };
    const created = await this.client.realtime.clientSecrets.create(body as never);
    if (!created.value) {
      throw new UpstreamError("The live lesson could not be started.");
    }
    return { clientSecret: created.value, expiresAt: created.expires_at, model: this.model };
  }

  private sessionConfig(request: LiveSessionRequest): Record<string, unknown> {
    const language = request.language.trim().toLowerCase();
    return {
      type: "realtime",
      model: this.model,
      instructions: request.instructions,
      output_modalities: ["audio"],
      audio: {
        input: {
          noise_reduction: { type: "far_field" },
          transcription: {
            model: TRANSCRIPTION_MODEL,
            ...(language ? { languages: [language] } : {})
          },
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
      tool_choice: "auto"
    };
  }
}
