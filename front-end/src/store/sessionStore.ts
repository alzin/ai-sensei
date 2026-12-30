import { create } from "zustand";
import { persist } from "zustand/middleware";
import { createUiSlice } from "./session/uiSlice";
import { createCallSlice } from "./session/callSlice";
import { createDocumentSessionSlice } from "./session/documentSlice";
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
      partialize: (s) => ({
        showTranscript: s.showTranscript,
        showCaption: s.showCaption,
        teacherLook: s.teacherLook,
        teacherOnVideo: s.teacherOnVideo,
        lessonMode: s.lessonMode,
        liveOnly: s.liveOnly,
        liveConfigKnown: s.liveConfigKnown,
        teacherAsks: s.teacherAsks
      })
    }
  )
);
