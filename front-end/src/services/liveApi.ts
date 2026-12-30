import { api, extractErrorMessage } from "@/services/apiBase";
import type { DocumentReference, LessonTeacher, SpeechLanguage } from "@/types";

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
}

export async function fetchLiveConfig(): Promise<LiveConfig | null> {
  try {
    const { data } = await api.get<{ enabled?: boolean; only?: boolean; avatar?: boolean }>(
      "/api/live/config"
    );
    return {
      enabled: data.enabled === true,
      only: data.only === true,
      videoTeacher: data.avatar === true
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

export async function createTeacherVideoSession(): Promise<string | null> {
  try {
    const { data } = await api.post<{ sessionToken?: string }>("/api/live/avatar");
    return data.sessionToken || null;
  } catch {
    return null;
  }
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
