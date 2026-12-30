import type { BoardBlock } from "./blocks";

const UNMARKED_BETWEEN_MARKS = 2;

function isMarked(block: BoardBlock): boolean {
  return block.kind === "note" && block.mark !== "none";
}

export function withSparingEmphasis(block: BoardBlock, earlier: BoardBlock[]): BoardBlock {
  if (block.kind !== "note" || block.mark === "none") return block;
  const markedLately = earlier.slice(-UNMARKED_BETWEEN_MARKS).some(isMarked);
  return markedLately ? { ...block, mark: "none" } : block;
}
