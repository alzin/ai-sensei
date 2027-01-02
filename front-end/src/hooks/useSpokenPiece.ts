import { spokenPiece } from "@/lib/board/spokenPiece";
import { useBoardStore } from "@/store/boardStore";
import { useSpeechStore } from "@/store/speechStore";

export function useSpokenPiece(blockId: string, piecesShown: number): number {
  const onNewestBlock = useBoardStore((s) => s.blocks[s.blocks.length - 1]?.id === blockId);
  const teacherSpeaking = useSpeechStore((s) => s.isSpeaking);
  return spokenPiece(onNewestBlock, teacherSpeaking, piecesShown);
}
