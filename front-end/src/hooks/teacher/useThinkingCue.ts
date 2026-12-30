import { useState } from "react";
import { useChatStore } from "@/store/chatStore";
import type { CallStatus } from "@/types";

export function useThinkingCue(status: CallStatus): boolean {
  const { callMode, isPaused, isStreaming, isTranscribing, isSpeaking, isPreparing } = status;

  const working = isTranscribing || isStreaming || !!isPreparing;

  const turnId = useChatStore((s) => s.turnId);
  const [spoke, setSpoke] = useState(false);
  const [seenTurn, setSeenTurn] = useState(turnId);

  if (turnId !== seenTurn) {
    setSeenTurn(turnId);
    if (spoke) setSpoke(false);
  } else if (!working || !callMode) {
    if (spoke) setSpoke(false);
  } else if (isSpeaking && !spoke) {
    setSpoke(true);
  }

  return callMode && !isPaused && working && !isSpeaking && !spoke;
}
