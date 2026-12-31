import type { StateCreator } from "zustand";
import { fetchLiveConfig } from "@/services/liveApi";
import type { SessionStore, UiSlice } from "./types";

export const createUiSlice: StateCreator<SessionStore, [], [], UiSlice> = (set, get) => ({
  error: null,
  micProblem: null,
  speechLanguage: "",
  showTranscript: false,
  showCaption: true,
  teacherLook: "human",
  teacherOnVideo: true,
  videoTeacherAvailable: false,
  teacherVideo: "off",
  lessonMode: "live",
  liveAvailable: false,
  liveOnly: false,
  liveConfigKnown: false,
  pendingQuestion: null,

  setError: (error) => set({ error }),
  setMicProblem: (micProblem) => set({ micProblem }),

  setPendingQuestion: (question) => {
    set({ pendingQuestion: get().callMode ? question : null });
  },

  dismissQuestion: () => set({ pendingQuestion: null }),
  toggleTranscript: () => set((s) => ({ showTranscript: !s.showTranscript })),
  setTranscript: (showTranscript) => set({ showTranscript }),
  toggleCaption: () => set((s) => ({ showCaption: !s.showCaption })),
  setTeacherLook: (teacherLook, teacherOnVideo = false) => {
    set({ teacherLook, teacherOnVideo });
    get().warmTeacherVideoForDialog();
  },
  setLessonMode: (lessonMode) => {
    set({ lessonMode });
    get().warmTeacherVideoForDialog();
  },
  loadLiveAvailability: async () => {
    const config = await fetchLiveConfig();
    if (!config) {
      set({ liveAvailable: false, videoTeacherAvailable: false });
      return;
    }
    set({
      liveAvailable: config.enabled,
      liveOnly: config.only,
      liveConfigKnown: true,
      videoTeacherAvailable: config.videoTeacher
    });
  },
  setSpeechLanguage: (speechLanguage) => set({ speechLanguage })
});
