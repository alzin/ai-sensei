import { endLessonSession } from "@/services/documentsApi";
import { useDocumentStore } from "../documentStore";
import { liveLesson } from "../liveLesson";
import { useSpeechStore } from "../speechStore";
import { useVoiceStore } from "../voiceStore";
import type { SessionStore } from "./types";

type Set = (partial: Partial<SessionStore>) => void;
type Get = () => SessionStore;

export function haltCall(set: Set, get: Get): void {
  if (get().callMode) {
    const wasLive = get().liveCall;
    set({ callMode: false, liveCall: false });
    if (wasLive) liveLesson.stop();
    useVoiceStore.getState().cancel();
    void endLessonSession();
  }
  liveLesson.releaseTeacherVideo();
  useSpeechStore.getState().stopSpeaking();
  useSpeechStore.getState().resetPaused();
  useDocumentStore.getState().applyReference(null);
}
