import { create } from "zustand";
import type { BoardBlock, RunProblem } from "@/lib/board/blocks";

export type BoardView = "page" | "board";

interface BoardState {
  blocks: BoardBlock[];
  view: BoardView;
  add: (block: BoardBlock) => void;
  choose: (blockId: string, choice: number) => void;
  setOutput: (blockId: string, output: string, problem: RunProblem) => void;
  show: (view: BoardView) => void;
  clear: () => void;
}

export const useBoardStore = create<BoardState>((set) => ({
  blocks: [],
  view: "page",
  add: (block) => set((state) => ({ blocks: [...state.blocks, block], view: "board" })),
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
  clear: () => set({ blocks: [], view: "page" })
}));
