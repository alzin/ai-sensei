import type { StateCreator } from "zustand";
import { brainAmong } from "@/lib/lessonBrain";
import { fetchLiveConfig } from "@/services/liveApi";
import { useMinutesStore } from "../minutesStore";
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
  videoTeacherLook: "simli",
  videoTeacher: "video",
  teacherSmall: false,
  setTeacherSmall: (teacherSmall) => set({ teacherSmall }),
  teacherVideo: "off",
  lessonMode: "live",
  liveAvailable: false,
  liveOnly: false,
  liveConfigKnown: false,
  duplexAvailable: false,
  minutesCounted: false,
  brainModels: [],
  brainModel: "",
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
  setTeacherLook: (teacherLook) => {
    set({ teacherLook, teacherOnVideo: false });
    get().warmTeacherVideoForDialog();
  },
  pickVideoTeacher: (videoTeacher) => {
    set({ teacherLook: "human", teacherOnVideo: true, videoTeacher });
    get().warmTeacherVideoForDialog();
  },
  setLessonMode: (lessonMode) => {
    set({ lessonMode });
    get().warmTeacherVideoForDialog();
  },
  setBrainModel: (brainModel) => set({ brainModel }),
  loadLiveAvailability: async () => {
    const config = await fetchLiveConfig();
    if (!config) {
      set({ liveAvailable: false, videoTeacherAvailable: false, duplexAvailable: false, brainModels: [] });
      return;
    }
    set({
      liveAvailable: config.enabled,
      liveOnly: config.only,
      liveConfigKnown: true,
      videoTeacherAvailable: config.videoTeacher,
      videoTeacherLook: config.videoTeacherLook,
      duplexAvailable: config.duplex,
      minutesCounted: config.counted,
      lessonMode: get().lessonMode === "duplex" && !config.duplex ? "live" : get().lessonMode,
      brainModels: config.brains,
      brainModel: brainAmong(get().brainModel, config.brains)
    });
    if (config.counted) void useMinutesStore.getState().loadAccount();
  },
  setSpeechLanguage: (speechLanguage) => set({ speechLanguage })
});
