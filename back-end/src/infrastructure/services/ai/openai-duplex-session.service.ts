import type { EnvConfig } from "@/config/env.config";
import {
  DUPLEX_ACKNOWLEDGEMENT_DELAY_MS,
  DUPLEX_CONNECT_TIMEOUT_MS,
  DUPLEX_SESSIONS_URL,
  DUPLEX_SPEECH_EAGERNESS
} from "@/config/duplex-lesson.config";
import { UpstreamError } from "@/domain/errors/app-error";
import type {
  DuplexSessionAnswer,
  DuplexSessionRequest,
  DuplexSessionService
} from "@/domain/services/duplex-session-service";

const NOT_STARTED = "The live lesson could not be started.";

interface SessionReply {
  session?: { id?: unknown };
  transport?: { sdp?: unknown };
  error?: { code?: unknown; message?: unknown };
}

export function buildDuplexSessionConfig(
  model: string,
  request: Omit<DuplexSessionRequest, "offerSdp">
): Record<string, unknown> {
  return {
    model,
    instructions: request.instructions,
    input: [
      {
        type: "message",
        role: "developer",
        content: [{ type: "input_text", text: request.openingLine }]
      }
    ],
    audio: { output: { voice: request.voice } },
    speech_eagerness: DUPLEX_SPEECH_EAGERNESS,
    delegation: { type: "client", acknowledgement_delay_ms: DUPLEX_ACKNOWLEDGEMENT_DELAY_MS }
  };
}

export class OpenAiDuplexSessionService implements DuplexSessionService {
  private readonly apiKey: string;
  readonly model: string;

  constructor(config: Pick<EnvConfig, "OPENAI_API_KEY" | "OPENAI_DUPLEX_MODEL">) {
    this.apiKey = config.OPENAI_API_KEY;
    this.model = config.OPENAI_DUPLEX_MODEL;
  }

  get enabled(): boolean {
    return this.model.length > 0;
  }

  async connect(request: DuplexSessionRequest): Promise<DuplexSessionAnswer> {
    const reply = await fetch(DUPLEX_SESSIONS_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${this.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        session: buildDuplexSessionConfig(this.model, request),
        transport: { type: "webrtc", sdp: request.offerSdp }
      }),
      signal: AbortSignal.timeout(DUPLEX_CONNECT_TIMEOUT_MS)
    });
    const body = (await reply.json().catch(() => ({}))) as SessionReply;
    const sessionId = typeof body.session?.id === "string" ? body.session.id : "";
    const answerSdp = typeof body.transport?.sdp === "string" ? body.transport.sdp : "";
    if (!reply.ok || !answerSdp) {
      const code = typeof body.error?.code === "string" ? body.error.code : `status ${reply.status}`;
      throw new UpstreamError(`${NOT_STARTED} (${code})`);
    }
    return { sessionId, answerSdp, model: this.model };
  }
}
