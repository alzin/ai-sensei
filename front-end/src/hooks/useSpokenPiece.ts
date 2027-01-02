import { useEffect, useState } from "react";
import { NO_PIECE, spokenPiece } from "@/lib/board/spokenPiece";
import { useBoardStore } from "@/store/boardStore";
import { useSpeechStore } from "@/store/speechStore";

const LIT_FOR_MS = 10000;

export function useSpokenPiece(blockId: string, piecesShown: number): number {
  const onNewestBlock = useBoardStore((s) => s.blocks[s.blocks.length - 1]?.id === blockId);
  const teacherSpeaking = useSpeechStore((s) => s.isSpeaking);
  const [fadedAt, setFadedAt] = useState(NO_PIECE);

  useEffect(() => {
    const timer = window.setTimeout(() => setFadedAt(piecesShown), LIT_FOR_MS);
    return () => window.clearTimeout(timer);
  }, [piecesShown]);

  if (fadedAt === piecesShown) return NO_PIECE;
  return spokenPiece(onNewestBlock, teacherSpeaking, piecesShown);
}
