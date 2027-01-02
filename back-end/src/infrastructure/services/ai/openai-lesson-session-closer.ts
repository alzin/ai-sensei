import WebSocket from "ws";
import type { EnvConfig } from "@/config/env.config";
import { SESSION_CLOSE_TIMEOUT_MS } from "@/config/lesson-offers.config";
import type { LessonSession } from "@/domain/entities/lesson-allowance";
import { UpstreamError } from "@/domain/errors/app-error";
import type { LessonSessionCloser } from "@/domain/services/lesson-session-closer";

const LIVE_SESSIONS = "wss://api.openai.com/v1/live/sessions";
const REALTIME_CALLS = "https://api.openai.com/v1/realtime/calls";
const ALREADY_GONE = new Set([404, 409, 410]);

function typeOf(message: WebSocket.RawData): string {
  try {
    const event = JSON.parse(String(message)) as { type?: unknown };
    return typeof event.type === "string" ? event.type : "";
  } catch {
    return "";
  }
}

export class OpenAiLessonSessionCloser implements LessonSessionCloser {
  private readonly headers: Record<string, string>;

  constructor(
    config: Pick<EnvConfig, "OPENAI_API_KEY">,
    private readonly liveSessions = LIVE_SESSIONS,
    private readonly realtimeCalls = REALTIME_CALLS
  ) {
    this.headers = { Authorization: `Bearer ${config.OPENAI_API_KEY}` };
  }

  close(session: LessonSession): Promise<void> {
    return session.line === "live" ? this.closeLive(session.sessionId) : this.hangUp(session.sessionId);
  }

  private async hangUp(callId: string): Promise<void> {
    const response = await fetch(`${this.realtimeCalls}/${encodeURIComponent(callId)}/hangup`, {
      method: "POST",
      headers: this.headers,
      signal: AbortSignal.timeout(SESSION_CLOSE_TIMEOUT_MS)
    });
    if (!response.ok && !ALREADY_GONE.has(response.status)) {
      throw new UpstreamError(`The lesson could not be closed (${response.status}).`);
    }
  }

  private closeLive(sessionId: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const socket = new WebSocket(`${this.liveSessions}/${encodeURIComponent(sessionId)}/attach`, {
        headers: this.headers,
        handshakeTimeout: SESSION_CLOSE_TIMEOUT_MS
      });
      const settle = (failure?: Error) => {
        clearTimeout(limit);
        socket.removeAllListeners();
        socket.on("error", () => undefined);
        socket.terminate();
        if (failure) reject(failure);
        else resolve();
      };
      const limit = setTimeout(
        () => settle(new UpstreamError("The lesson did not confirm that it closed.")),
        SESSION_CLOSE_TIMEOUT_MS
      );
      socket.on("open", () => socket.send(JSON.stringify({ type: "session.close" })));
      socket.on("message", (message) => {
        if (typeOf(message) === "session.closed") settle();
      });
      socket.on("close", () => settle());
      socket.on("unexpected-response", (_request, response) => {
        const status = response.statusCode ?? 0;
        settle(ALREADY_GONE.has(status) ? undefined : new UpstreamError(`The lesson could not be closed (${status}).`));
      });
      socket.on("error", (error) => settle(error));
    });
  }
}
