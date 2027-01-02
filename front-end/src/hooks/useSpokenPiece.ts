import { useEffect, useState } from "react";
import { NO_PIECE, spokenPiece } from "@/lib/board/spokenPiece";
import { useBoardStore } from "@/store/boardStore";
import { useSpeechStore } from "@/store/speechStore";

const LIT_FOR_MS = 10000;

export function useSpokenPiece(blockId: string, piecesShown: number, explanation = blockId): number {
  const beingExplained = useBoardStore((s) => s.explaining === blockId);
  const teacherSpeaking = useSpeechStore((s) => s.isSpeaking);
  const [fadedAt, setFadedAt] = useState("");
  const moment = `${explanation}:${piecesShown}`;

  useEffect(() => {
    const timer = window.setTimeout(() => setFadedAt(moment), LIT_FOR_MS);
    return () => window.clearTimeout(timer);
  }, [moment]);

  if (fadedAt === moment) return NO_PIECE;
  return spokenPiece(beingExplained, teacherSpeaking, piecesShown);
}
