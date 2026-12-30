import type { StateCreator } from "zustand";
import { fetchLiveAvailability } from "@/services/liveApi";
import type { SessionStore, UiSlice } from "./types";

export const createUiSlice: StateCreator<SessionStore, [], [], UiSlice> = (set, get) => ({
  error: null,
  speechLanguage: "",
  showTranscript: false,
  showCaption: true,
  teacherLook: "classic",
  lessonMode: "classic",
  liveAvailable: false,
  pendingQuestion: null,

  setError: (error) => set({ error }),

  setPendingQuestion: (question) => {
    set({ pendingQuestion: get().callMode ? question : null });
  },

  dismissQuestion: () => set({ pendingQuestion: null }),
  toggleTranscript: () => set((s) => ({ showTranscript: !s.showTranscript })),
  setTranscript: (showTranscript) => set({ showTranscript }),
  toggleCaption: () => set((s) => ({ showCaption: !s.showCaption })),
  setTeacherLook: (teacherLook) => set({ teacherLook }),
  setLessonMode: (lessonMode) => set({ lessonMode }),
  loadLiveAvailability: async () => {
    set({ liveAvailable: await fetchLiveAvailability() });
  },
  setSpeechLanguage: (speechLanguage) => set({ speechLanguage })
});
