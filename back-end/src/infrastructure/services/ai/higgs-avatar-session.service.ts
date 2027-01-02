import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import type { EnvConfig } from "@/config/env.config";
import {
  AVATAR_ROOM_DESERTED_SECONDS,
  AVATAR_ROOM_MAX_SECONDS,
  AVATAR_ROOM_START_TIMEOUT_MS,
  AVATAR_ROOM_START_WAITS_MS,
  AVATAR_ROOM_TOKEN_SPARE_SECONDS,
  AVATAR_ROOM_UNUSED_SECONDS,
  AVATAR_TOKEN_TIMEOUT_MS
} from "@/config/live-lesson.config";
import { UpstreamError } from "@/domain/errors/app-error";
import type { AvatarSession, AvatarSessionService, VideoTeacher } from "@/domain/services/avatar-session-service";

const SESSIONS_URL = "https://api.boson.ai/v1/avatar/sessions";
const AVATAR_IDENTITY = "teacher";
const LESSON_IDENTITY = "lesson";
const ROOM_DOES_NOT_WAIT_FOR_IT = { kind: "agent" };
const CLAIRE_AVATAR_ID = "builtin_claire_v1";
const JAMES_AVATAR_ID = "builtin_james_v1";
const FREE_AGAIN_SOON = new Set(["rate_limit_exceeded", "capacity_exhausted"]);

type HiggsAvatarConfig = Pick<
  EnvConfig,
  "BOSON_API_KEY" | "BOSON_AVATAR_ID" | "LIVEKIT_URL" | "LIVEKIT_API_KEY" | "LIVEKIT_API_SECRET"
>;

interface SessionAnswer {
  readonly id: string | null;
  readonly refusal: string;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class HiggsAvatarSessionService implements AvatarSessionService {
  private readonly avatarIds: Readonly<Record<VideoTeacher, string>>;

  constructor(
    private readonly config: HiggsAvatarConfig,
    private readonly startWaitsMs: readonly number[] = AVATAR_ROOM_START_WAITS_MS
  ) {
    this.avatarIds = { video: config.BOSON_AVATAR_ID, claire: CLAIRE_AVATAR_ID, james: JAMES_AVATAR_ID };
  }

  get enabled(): boolean {
    const { BOSON_API_KEY, BOSON_AVATAR_ID, LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET } = this.config;
    return [BOSON_API_KEY, BOSON_AVATAR_ID, LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET].every(Boolean);
  }

  async createSession(teacher: VideoTeacher, longestSeconds = AVATAR_ROOM_MAX_SECONDS): Promise<AvatarSession> {
    const roomName = `lesson-${randomUUID()}`;
    const sessionId = await this.openSession(JSON.stringify(
      this.sessionRequest(roomName, this.avatarIds[teacher], Math.min(longestSeconds, AVATAR_ROOM_MAX_SECONDS))
    ));
    return {
      room: {
        sessionId,
        url: this.config.LIVEKIT_URL,
        token: this.roomToken(roomName, LESSON_IDENTITY, { canPublish: false, canSubscribe: true }),
        avatarIdentity: AVATAR_IDENTITY
      }
    };
  }

  async endSession(sessionId: string): Promise<void> {
    const response = await this.call(`${SESSIONS_URL}/${encodeURIComponent(sessionId)}`, AVATAR_TOKEN_TIMEOUT_MS, {
      method: "DELETE"
    });
    if (!response?.ok && response?.status !== 404) {
      throw new UpstreamError(`The video teacher could not be released (${response?.status ?? "no answer"}).`);
    }
  }

  private async openSession(request: string): Promise<string> {
    let answer = await this.askForSession(request);
    for (const waitMs of this.startWaitsMs) {
      if (!FREE_AGAIN_SOON.has(answer.refusal)) break;
      await sleep(waitMs);
      answer = await this.askForSession(request);
    }
    if (!answer.id) throw new UpstreamError(`The video teacher could not be started (${answer.refusal}).`);
    return answer.id;
  }

  private async askForSession(request: string): Promise<SessionAnswer> {
    const response = await this.call(SESSIONS_URL, AVATAR_ROOM_START_TIMEOUT_MS, { method: "POST", body: request });
    if (!response) return { id: null, refusal: "no answer" };
    const body = (await response.json().catch(() => null)) as Record<string, any> | null;
    if (response.ok && typeof body?.id === "string" && body.id) return { id: body.id, refusal: "" };
    const code = body?.error?.code ?? body?.code;
    return { id: null, refusal: typeof code === "string" ? code : String(response.status) };
  }

  private sessionRequest(roomName: string, avatarId: string, longestSeconds: number): Record<string, unknown> {
    return {
      avatar_id: avatarId,
      transport: {
        type: "livekit",
        url: this.config.LIVEKIT_URL,
        room_name: roomName,
        participant_token: this.roomToken(
          roomName,
          AVATAR_IDENTITY,
          { canPublish: true, canPublishSources: ["camera", "microphone"], canSubscribe: false },
          ROOM_DOES_NOT_WAIT_FOR_IT
        ),
        participant_identity: AVATAR_IDENTITY,
        publisher_identity: LESSON_IDENTITY
      },
      max_duration_seconds: longestSeconds
    };
  }

  private roomToken(
    room: string,
    identity: string,
    grants: Record<string, unknown>,
    role: Record<string, unknown> = {}
  ): string {
    return jwt.sign(
      {
        video: { roomJoin: true, room, canPublishData: true, ...grants },
        roomConfig: {
          name: room,
          emptyTimeout: AVATAR_ROOM_UNUSED_SECONDS,
          departureTimeout: AVATAR_ROOM_DESERTED_SECONDS
        },
        ...role
      },
      this.config.LIVEKIT_API_SECRET,
      {
        algorithm: "HS256",
        issuer: this.config.LIVEKIT_API_KEY,
        subject: identity,
        expiresIn: AVATAR_ROOM_MAX_SECONDS + AVATAR_ROOM_TOKEN_SPARE_SECONDS
      }
    );
  }

  private call(url: string, timeoutMs: number, init: RequestInit): Promise<Response | null> {
    return fetch(url, {
      ...init,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${this.config.BOSON_API_KEY}` },
      signal: AbortSignal.timeout(timeoutMs)
    }).catch(() => null);
  }
}
