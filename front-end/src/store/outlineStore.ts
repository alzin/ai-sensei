import { create } from "zustand";
import type { OutlineEntry, OutlineSource } from "@/lib/documentOutline";

interface OutlineStore {
  entries: OutlineEntry[];
  source: OutlineSource | null;
  panelOpen: boolean;
  show: (entries: OutlineEntry[], source: OutlineSource) => void;
  clear: () => void;
  openPanel: () => void;
  closePanel: () => void;
}

export const useOutlineStore = create<OutlineStore>((set) => ({
  entries: [],
  source: null,
  panelOpen: false,
  show: (entries, source) => set({ entries, source }),
  clear: () => set({ entries: [], source: null, panelOpen: false }),
  openPanel: () => set({ panelOpen: true }),
  closePanel: () => set({ panelOpen: false })
}));
