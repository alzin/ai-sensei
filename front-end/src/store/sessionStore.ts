import { create } from "zustand";
import { persist } from "zustand/middleware";
import { createUiSlice } from "./session/uiSlice";
import { createCallSlice } from "./session/callSlice";
import { createDocumentSessionSlice } from "./session/documentSlice";
import { PREFS_VERSION, upgradedPrefs } from "./session/savedPrefs";
import type { SessionStore } from "./session/types";

export type { SessionStore } from "./session/types";

export const useSessionStore = create<SessionStore>()(
  persist(
    (...a) => ({
      ...createUiSlice(...a),
      ...createCallSlice(...a),
      ...createDocumentSessionSlice(...a)
    }),
    {
      name: "session-ui-prefs",
      version: PREFS_VERSION,
      migrate: upgradedPrefs,
      partialize: (s) => ({
        showTranscript: s.showTranscript,
        showCaption: s.showCaption,
        teacherLook: s.teacherLook,
        teacherOnVideo: s.teacherOnVideo,
        videoTeacherAvailable: s.videoTeacherAvailable,
        videoTeacherLook: s.videoTeacherLook,
        videoTeacher: s.videoTeacher,
        teacherSmall: s.teacherSmall,
        liveAvailable: s.liveAvailable,
        lessonMode: s.lessonMode,
        liveOnly: s.liveOnly,
        liveConfigKnown: s.liveConfigKnown,
        duplexAvailable: s.duplexAvailable,
        brainModels: s.brainModels,
        brainModel: s.brainModel,
        lessonBookmarks: s.lessonBookmarks,
        finishedBooks: s.finishedBooks
      })
    }
  )
);
