import { api } from "@/services/apiBase";
import type { LessonOutline, LessonStep } from "@/lib/lessonPlan";
import type { SpeechLanguage } from "@/types";

export interface LessonPlanRequest {
  documentId: string;
  selectedPages: number[];
  language: SpeechLanguage;
  teacherAsks: boolean;
  brain?: string;
}

export interface LessonStepRequest extends LessonPlanRequest {
  outline: LessonOutline;
  step: number;
}

export interface LessonDrawingRequest {
  documentId: string;
  selectedPages: number[];
  language: SpeechLanguage;
  planLanguage: string;
  idea: string;
  show: string;
  unanswered: { question: string; answer: string } | null;
  brain?: string;
}

export async function fetchLessonOutline(request: LessonPlanRequest): Promise<LessonOutline | null> {
  try {
    const { data } = await api.post<{ outline?: LessonOutline }>("/api/live/plan", request);
    return data.outline && data.outline.steps.length > 0 ? data.outline : null;
  } catch {
    return null;
  }
}

export async function fetchLessonStep(request: LessonStepRequest): Promise<LessonStep | null> {
  try {
    const { data } = await api.post<{ step?: LessonStep }>("/api/live/plan/step", request);
    return data.step ?? null;
  } catch {
    return null;
  }
}

export async function fetchLessonDrawing(request: LessonDrawingRequest): Promise<LessonStep | null> {
  try {
    const { data } = await api.post<{ step?: LessonStep }>("/api/live/plan/drawing", request);
    return data.step ?? null;
  } catch {
    return null;
  }
}
