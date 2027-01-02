import { create } from "zustand";
import { outOfMinutes, type RunningMinutes } from "@/lib/lessonMinutes";
import { fetchLessonAccount, type LessonAccount } from "@/services/billingApi";

export type MinutesNotice = "finished" | "elsewhere";

interface MinutesStore {
  account: LessonAccount | null;
  running: RunningMinutes | null;
  notice: MinutesNotice | null;
  loadAccount: () => Promise<void>;
  surelyOutOfMinutes: () => Promise<boolean>;
  setAccount: (account: LessonAccount) => void;
  showNotice: (notice: MinutesNotice) => void;
  closeNotice: () => void;
}

export const useMinutesStore = create<MinutesStore>((set, get) => ({
  account: null,
  running: null,
  notice: null,

  loadAccount: async () => {
    try {
      set({ account: await fetchLessonAccount() });
    } catch {
      return;
    }
  },

  surelyOutOfMinutes: async () => {
    await get().loadAccount();
    return outOfMinutes(get().account);
  },

  setAccount: (account) => set({ account }),
  showNotice: (notice) => set({ notice }),
  closeNotice: () => set({ notice: null })
}));
