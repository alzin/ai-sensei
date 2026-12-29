import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { GuideLine } from "@/voice-guide/lines";

export type GuidePhase = "idle" | "speaking" | "listening" | "blocked" | "unsupported";

interface GuideStore {
  /** The learner's choice to be guided by voice. Remembered across visits. */
  enabled: boolean;
  setEnabled: (enabled: boolean) => void;
  /** The line the teacher is saying or last said on this screen. */
  line: GuideLine | null;
  /** What the browser understood the learner to say. */
  heard: string | null;
  phase: GuidePhase;
  /** Starts listening again, when the current screen offers it. */
  listenAgain: (() => void) | null;
}

export const useGuideStore = create<GuideStore>()(
  persist(
    (set) => ({
      enabled: false,
      setEnabled: (enabled) => set({ enabled }),
      line: null,
      heard: null,
      phase: "idle",
      listenAgain: null
    }),
    {
      name: "voice-guide",
      partialize: (state) => ({ enabled: state.enabled })
    }
  )
);
