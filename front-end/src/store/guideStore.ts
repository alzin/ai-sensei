import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { GuideLine } from "@/voice-guide/lines";

export type GuidePhase = "idle" | "speaking" | "listening" | "blocked" | "unsupported";

interface GuideStore {
  enabled: boolean;
  setEnabled: (enabled: boolean) => void;
  line: GuideLine | null;
  heard: string | null;
  phase: GuidePhase;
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
