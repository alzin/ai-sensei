import { create } from "zustand";
import type { BoardBlock, RunProblem } from "@/lib/board/blocks";
import { withSparingEmphasis } from "@/lib/board/emphasis";

export type BoardView = "page" | "board";

interface BoardState {
  blocks: BoardBlock[];
  view: BoardView;
  shown: Record<string, number>;
  add: (block: BoardBlock, paced?: boolean) => void;
  remove: (blockId: string) => void;
  reveal: (blockId: string, pieces: number) => void;
  choose: (blockId: string, choice: number) => void;
  setOutput: (blockId: string, output: string, problem: RunProblem) => void;
  show: (view: BoardView) => void;
  clear: () => void;
}

export const useBoardStore = create<BoardState>((set) => ({
  blocks: [],
  view: "page",
  shown: {},
  add: (block, paced = false) =>
    set((state) => ({
      blocks: [...state.blocks, withSparingEmphasis(block, state.blocks)],
      view: "board",
      shown: paced ? { ...state.shown, [block.id]: 1 } : state.shown
    })),
  remove: (blockId) => set((state) => ({ blocks: state.blocks.filter((block) => block.id !== blockId) })),
  reveal: (blockId, pieces) =>
    set((state) => {
      const current = state.shown[blockId];
      return current === undefined || current >= pieces ? state : { shown: { ...state.shown, [blockId]: pieces } };
    }),
  choose: (blockId, choice) =>
    set((state) => ({
      blocks: state.blocks.map((block) =>
        block.id === blockId && block.kind === "question" ? { ...block, tried: [...block.tried, choice] } : block
      )
    })),
  setOutput: (blockId, output, problem) =>
    set((state) => ({
      blocks: state.blocks.map((block) =>
        block.id === blockId && block.kind === "code" ? { ...block, output, problem } : block
      )
    })),
  show: (view) => set({ view }),
  clear: () => set({ blocks: [], view: "page", shown: {} })
}));
