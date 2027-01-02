import { api, extractErrorMessage, resolveApiUrl } from "@/services/apiBase";
import type { DocumentReference, LessonTeacher, SpeechLanguage, VideoTeacher, VideoTeacherLook } from "@/types";

export interface LiveSessionPayload {
  documentId: string;
  selectedPages: number[];
  language: SpeechLanguage;
  teacherAsks: boolean;
  teacher: LessonTeacher;
}

export interface LiveCredentials {
  clientSecret: string;
  expiresAt: number;
  model: string;
}

export interface LiveHighlightPayload {
  documentId: string;
  selectedPages: number[];
  pageNumber: number;
  quote: string;
}

export interface LiveUsageReport {
  textInputTokens: number;
  cachedTextInputTokens: number;
  textOutputTokens: number;
  audioInputTokens: number;
  cachedAudioInputTokens: number;
  audioOutputTokens: number;
}

export type LiveHealthKind =
  | "summary"
  | "unheard"
  | "silent"
  | "muted"
  | "restored"
  | "error"
  | "reconnected";

export interface LiveHealthReport {
  kind: LiveHealthKind;
  detail: string;
  gainControl: "on" | "off" | "unknown";
  listenedSeconds: number;
  audibleSeconds: number;
  silentSeconds: number;
  peakLevel: number;
  speechLevel: number;
  heardTurns: number;
  unheard: number;
}

export interface LiveConfig {
  enabled: boolean;
  only: boolean;
  videoTeacher: boolean;
  videoTeacherLook: VideoTeacherLook;
  duplex: boolean;
  brains: string[];
}

export type DuplexOpening = "greeting" | "pages" | "settings" | "reconnect" | "resume" | "onward" | "jump";

export interface DuplexSessionPayload extends LiveSessionPayload {
  opening: DuplexOpening;
  sdp: string;
}

export interface SpokenLine {
  speaker: "teacher" | "learner";
  text: string;
}

export interface LessonMoveRequest {
  language: SpeechLanguage;
  planLanguage: string;
  topic: string;
  steps: string[];
  onBoard: number;
  asked: { question: string; answer: string } | null;
  spoken: SpokenLine[];
  brain?: string;
}

export interface LessonMove {
  kind: "next" | "step" | "draw" | "go" | "end" | "reply";
  step: number | null;
  idea: string;
  show: string;
}

export async function fetchLiveConfig(): Promise<LiveConfig | null> {
  try {
    const { data } = await api.get<{
      enabled?: boolean;
      only?: boolean;
      avatar?: boolean;
      avatarLook?: string;
      duplex?: boolean;
      brains?: unknown;
    }>("/api/live/config");
    return {
      enabled: data.enabled === true,
      only: data.only === true,
      videoTeacher: data.avatar === true,
      videoTeacherLook: data.avatarLook === "higgs" ? "higgs" : "simli",
      duplex: data.duplex === true,
      brains: Array.isArray(data.brains) ? data.brains.filter((brain) => typeof brain === "string") : []
    };
  } catch {
    return null;
  }
}

export async function createLiveSession(payload: LiveSessionPayload): Promise<LiveCredentials> {
  try {
    const { data } = await api.post<LiveCredentials>("/api/live/session", payload);
    return data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, "The live lesson could not start."), {
      cause: error
    });
  }
}

export async function createDuplexSession(payload: DuplexSessionPayload): Promise<string> {
  try {
    const { data } = await api.post<{ sdp?: string }>("/api/live/duplex/session", payload);
    if (!data.sdp) throw new Error("The live lesson could not start.");
    return data.sdp;
  } catch (error) {
    throw new Error(extractErrorMessage(error, "The live lesson could not start."), {
      cause: error
    });
  }
}

export async function chooseLessonMove(request: LessonMoveRequest): Promise<LessonMove | null> {
  try {
    const { data } = await api.post<{ move?: LessonMove }>("/api/live/duplex/move", request);
    return data.move ?? null;
  } catch {
    return null;
  }
}

export function reportDuplexUsage(seconds: number): Promise<void> {
  return api.post("/api/live/duplex/usage", { seconds }).then(
    () => undefined,
    () => undefined
  );
}

export interface TeacherVideoRoom {
  sessionId: string;
  url: string;
  token: string;
  avatarIdentity: string;
}

const END_ROOM_PATH = "/api/live/avatar/end";

export type TeacherVideoSession = { sessionToken: string } | { room: TeacherVideoRoom };

export async function createTeacherVideoSession(teacher: VideoTeacher): Promise<TeacherVideoSession | null> {
  try {
    const { data } = await api.post<{ sessionToken?: string; room?: TeacherVideoRoom }>("/api/live/avatar", {
      teacher
    });
    if (data.room) return { room: data.room };
    return data.sessionToken ? { sessionToken: data.sessionToken } : null;
  } catch {
    return null;
  }
}

export async function endTeacherVideoRoom(room: TeacherVideoRoom): Promise<void> {
  await api.post(END_ROOM_PATH, { sessionId: room.sessionId }).catch(() => { });
}

export function endTeacherVideoRoomOnLeave(room: TeacherVideoRoom): void {
  void fetch(resolveApiUrl(END_ROOM_PATH) ?? END_ROOM_PATH, {
    method: "POST",
    keepalive: true,
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionId: room.sessionId })
  }).catch(() => { });
}

export async function resolveLiveHighlight(
  payload: LiveHighlightPayload
): Promise<DocumentReference | null> {
  try {
    const { data } = await api.post<{ reference?: DocumentReference | null }>(
      "/api/live/highlight",
      payload
    );
    return data.reference ?? null;
  } catch {
    return null;
  }
}

export function reportLiveUsage(usage: LiveUsageReport): Promise<void> {
  return api.post("/api/live/usage", usage).then(
    () => undefined,
    () => undefined
  );
}

export function reportLiveHealth(report: LiveHealthReport): Promise<void> {
  return api.post("/api/live/health", report).then(
    () => undefined,
    () => undefined
  );
}
