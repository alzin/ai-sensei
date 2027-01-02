import { create } from "zustand";
import { persist } from "zustand/middleware";
import { createUiSlice } from "./session/uiSlice";
import { createCallSlice } from "./session/callSlice";
import { createDocumentSessionSlice } from "./session/documentSlice";
import type { SessionStore } from "./session/types";

const PREFS_VERSION = 1;

function videoTeacherAsDefault(saved: unknown): unknown {
  if (typeof saved !== "object" || saved === null) return saved;
  const prefs = saved as { teacherLook?: unknown };
  return prefs.teacherLook === "classic" ? saved : { ...prefs, teacherOnVideo: true };
}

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
      migrate: (saved, version) => (version < PREFS_VERSION ? videoTeacherAsDefault(saved) : saved),
      partialize: (s) => ({
        showTranscript: s.showTranscript,
        showCaption: s.showCaption,
        teacherLook: s.teacherLook,
        teacherOnVideo: s.teacherOnVideo,
        videoTeacherAvailable: s.videoTeacherAvailable,
        liveAvailable: s.liveAvailable,
        lessonMode: s.lessonMode,
        liveOnly: s.liveOnly,
        liveConfigKnown: s.liveConfigKnown,
        duplexAvailable: s.duplexAvailable,
        brainModels: s.brainModels,
        brainModel: s.brainModel,
        teacherAsks: s.teacherAsks
      })
    }
  )
);
