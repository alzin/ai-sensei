import { create } from "zustand";
import type { BoardBlock, CodeBlock, Guessing, RunProblem } from "@/lib/board/blocks";
import { withSparingEmphasis } from "@/lib/board/emphasis";
import { isGuessOpen, walkKey } from "@/lib/board/outputGuess";

export type BoardView = "page" | "board";

interface BoardState {
  blocks: BoardBlock[];
  view: BoardView;
  shown: Record<string, number>;
  explaining: string | null;
  add: (block: BoardBlock, paced?: boolean) => void;
  remove: (blockId: string) => void;
  reveal: (blockId: string, pieces: number) => void;
  choose: (blockId: string, choice: number) => void;
  setOutput: (blockId: string, output: string, problem: RunProblem) => void;
  missGuess: (blockId: string) => void;
  walkThrough: (blockId: string) => void;
  settleGuess: (blockId: string, guessing: "right" | "shown") => void;
  show: (view: BoardView) => void;
  clear: () => void;
}

function withCode(blocks: BoardBlock[], blockId: string, change: (block: CodeBlock) => Partial<CodeBlock>): BoardBlock[] {
  return blocks.map((block) => (block.id === blockId && block.kind === "code" ? { ...block, ...change(block) } : block));
}

function guessedAs(guessing: Guessing) {
  return (block: CodeBlock): Partial<CodeBlock> => (isGuessOpen(block) ? { guessing } : {});
}

export const useBoardStore = create<BoardState>((set) => ({
  blocks: [],
  view: "page",
  shown: {},
  explaining: null,
  add: (block, paced = false) =>
    set((state) => ({
      blocks: [...state.blocks, withSparingEmphasis(block, state.blocks)],
      view: "board",
      explaining: block.id,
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
    set((state) => ({ blocks: withCode(state.blocks, blockId, () => ({ output, problem })) })),
  missGuess: (blockId) => set((state) => ({ blocks: withCode(state.blocks, blockId, guessedAs("missed")) })),
  walkThrough: (blockId) =>
    set((state) => ({
      blocks: withCode(state.blocks, blockId, guessedAs("walking")),
      view: "board",
      explaining: blockId,
      shown: { ...state.shown, [walkKey(blockId)]: 1 }
    })),
  settleGuess: (blockId, guessing) =>
    set((state) => ({
      blocks: withCode(state.blocks, blockId, (block) =>
        isGuessOpen(block) ? { guessing, output: block.guess.prints, problem: "none" } : {}
      )
    })),
  show: (view) => set({ view }),
  clear: () => set({ blocks: [], view: "page", shown: {}, explaining: null })
}));
