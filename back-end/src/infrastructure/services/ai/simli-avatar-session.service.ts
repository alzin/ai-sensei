import type { EnvConfig } from "@/config/env.config";
import {
  AVATAR_MAX_IDLE_SECONDS,
  AVATAR_MAX_SESSION_SECONDS,
  AVATAR_TOKEN_TIMEOUT_MS
} from "@/config/live-lesson.config";
import { UpstreamError } from "@/domain/errors/app-error";
import type { AvatarSession, AvatarSessionService } from "@/domain/services/avatar-session-service";

const TOKEN_URL = "https://api.simli.ai/compose/token";

export function buildAvatarSessionRequest(faceId: string): Record<string, unknown> {
  return {
    faceId,
    handleSilence: false,
    maxSessionLength: AVATAR_MAX_SESSION_SECONDS,
    maxIdleTime: AVATAR_MAX_IDLE_SECONDS
  };
}

export class SimliAvatarSessionService implements AvatarSessionService {
  private readonly apiKey: string;
  private readonly faceId: string;

  constructor(config: Pick<EnvConfig, "SIMLI_API_KEY" | "SIMLI_FACE_ID">) {
    this.apiKey = config.SIMLI_API_KEY;
    this.faceId = config.SIMLI_FACE_ID;
  }

  get enabled(): boolean {
    return this.apiKey.length > 0 && this.faceId.length > 0;
  }

  async createSession(): Promise<AvatarSession> {
    const response = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-simli-api-key": this.apiKey },
      body: JSON.stringify(buildAvatarSessionRequest(this.faceId)),
      signal: AbortSignal.timeout(AVATAR_TOKEN_TIMEOUT_MS)
    }).catch(() => null);
    if (!response?.ok) {
      throw new UpstreamError(`The video teacher could not be started (${response?.status ?? "no answer"}).`);
    }
    const body = (await response.json().catch(() => null)) as { session_token?: unknown } | null;
    if (typeof body?.session_token !== "string" || !body.session_token) {
      throw new UpstreamError("The video teacher could not be started.");
    }
    return { sessionToken: body.session_token };
  }
}
