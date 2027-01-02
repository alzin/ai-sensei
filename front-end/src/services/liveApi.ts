import { api, extractErrorCode, extractErrorMessage, resolveApiUrl } from "@/services/apiBase";
import type { DocumentReference, LessonTeacher, SpeechLanguage, VideoTeacher, VideoTeacherLook } from "@/types";

const CALLS_URL = "https://api.openai.com/v1/realtime/calls";

export interface LiveSessionPayload {
  documentId: string;
  selectedPages: number[];
  language: SpeechLanguage;
  teacherAsks: boolean;
  teacher: LessonTeacher;
}

export interface CountedLesson {
  lessonId: string;
  secondsLeft: number;
}

export interface LessonAnswer {
  sdp: string;
  counted: CountedLesson | null;
}

export interface LessonBeat {
  state: "running" | "finished" | "elsewhere" | "over";
  secondsLeft: number;
}

export class LessonRefused extends Error {
  constructor(
    message: string,
    readonly code: string | null,
    cause: unknown
  ) {
    super(message, { cause });
  }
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
  counted: boolean;
}

export type DuplexOpening = "greeting" | "pages" | "settings" | "reconnect" | "resume" | "onward" | "jump";

export interface DuplexSessionPayload extends LiveSessionPayload {
  opening: DuplexOpening;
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
  walkReady: boolean;
  spoken: SpokenLine[];
  brain?: string;
}

export interface LessonMove {
  kind: "next" | "step" | "draw" | "walk" | "go" | "end" | "reply";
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
      counted?: boolean;
    }>("/api/live/config");
    return {
      enabled: data.enabled === true,
      only: data.only === true,
      videoTeacher: data.avatar === true,
      videoTeacherLook: data.avatarLook === "higgs" ? "higgs" : "simli",
      duplex: data.duplex === true,
      brains: Array.isArray(data.brains) ? data.brains.filter((brain) => typeof brain === "string") : [],
      counted: data.counted === true
    };
  } catch {
    return null;
  }
}

const LIVE_SESSION_PATH = "/api/live/session";
const DUPLEX_SESSION_PATH = "/api/live/duplex/session";
const NOT_STARTED = "The live lesson could not start.";

async function startedLesson<T>(path: string, body: object): Promise<T> {
  try {
    return (await api.post<T>(path, body)).data;
  } catch (error) {
    throw new LessonRefused(extractErrorMessage(error, NOT_STARTED), extractErrorCode(error), error);
  }
}

async function answeredLesson(path: string, body: object, call: LessonCall): Promise<LessonAnswer> {
  const { sdp, counted } = await startedLesson<Partial<LessonAnswer>>(path, { ...body, ...call });
  if (!sdp) throw new Error(NOT_STARTED);
  return { sdp, counted: counted ?? null };
}

export interface LessonCall {
  sdp: string;
  continues: string | null;
}

export function answerCountedLesson(payload: LiveSessionPayload, call: LessonCall): Promise<LessonAnswer> {
  return answeredLesson(LIVE_SESSION_PATH, payload, call);
}

export async function answerUncountedLesson(payload: LiveSessionPayload, sdp: string): Promise<LessonAnswer> {
  const { clientSecret } = await startedLesson<{ clientSecret: string }>(LIVE_SESSION_PATH, payload);
  const answer = await fetch(CALLS_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${clientSecret}`,
      "Content-Type": "application/sdp"
    },
    body: sdp
  });
  if (!answer.ok) throw new Error("The live lesson could not connect.");
  return { sdp: await answer.text(), counted: null };
}

export function answerDuplexLesson(payload: DuplexSessionPayload, call: LessonCall): Promise<LessonAnswer> {
  return answeredLesson(DUPLEX_SESSION_PATH, payload, call);
}

const lessonPath = (lessonId: string, step: "beat" | "finish") => `/api/live/lessons/${lessonId}/${step}`;

export async function sendLessonBeat(lessonId: string): Promise<LessonBeat | null> {
  try {
    return (await api.post<LessonBeat>(lessonPath(lessonId, "beat"))).data;
  } catch {
    return null;
  }
}

export async function finishLesson(lessonId: string): Promise<void> {
  await api.post(lessonPath(lessonId, "finish")).catch(() => { });
}

function postOnLeave(path: string, body: object): void {
  void fetch(resolveApiUrl(path) ?? path, {
    method: "POST",
    keepalive: true,
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  }).catch(() => { });
}

export function finishLessonOnLeave(lessonId: string): void {
  postOnLeave(lessonPath(lessonId, "finish"), {});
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
  postOnLeave(END_ROOM_PATH, { sessionId: room.sessionId });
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
