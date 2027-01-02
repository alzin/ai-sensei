import { useSpokenPiece } from "@/hooks/useSpokenPiece";
import type { CodeBlock, LineSpan } from "@/lib/board/blocks";
import { walkKey } from "@/lib/board/outputGuess";
import { useBoardStore } from "@/store/boardStore";

export interface CodeWalk {
  reached: number;
  lit: LineSpan | null;
}

export function useCodeWalk(block: CodeBlock): CodeWalk {
  const walking = block.guessing === "walking" && block.guess !== null;
  const sentences = walking ? block.guess!.walk : block.explained;
  const key = walking ? walkKey(block.id) : block.id;
  const reached = useBoardStore((s) => s.shown[key]) ?? sentences.length;
  const sentence = sentences[useSpokenPiece(block.id, reached, key)];
  return {
    reached,
    lit: sentence && sentence.first > 0 ? sentence : null
  };
}
