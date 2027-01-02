import { endLessonSession } from "@/services/documentsApi";
import { useDocumentStore } from "../documentStore";
import { lessonEngine } from "../lessonEngine";
import { lessonStage } from "../lessonStage";
import { useSpeechStore } from "../speechStore";
import { useVoiceStore } from "../voiceStore";
import type { SessionStore } from "./types";

type Set = (partial: Partial<SessionStore>) => void;
type Get = () => SessionStore;

export function haltCall(set: Set, get: Get): void {
  if (get().callMode) {
    const wasLive = get().liveCall;
    const engine = lessonEngine();
    set({ callMode: false, liveCall: false, duplexCall: false });
    if (wasLive) engine.stop();
    useVoiceStore.getState().cancel();
    void endLessonSession();
  }
  lessonStage.releaseVideo();
  useSpeechStore.getState().stopSpeaking();
  useSpeechStore.getState().resetPaused();
  useDocumentStore.getState().applyReference(null);
}
