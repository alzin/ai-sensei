import type { AvatarState, CallStatus } from "@/types";

export function deriveOrbState({
  isSpeaking,
  isListening,
  isStreaming,
  isTranscribing,
  isPreparing,
  isPaused,
  callMode
}: CallStatus): AvatarState {
  if (isPaused) return "idle-call";
  if (isSpeaking) return "speaking";
  if (isStreaming || isTranscribing || isPreparing) return "thinking";
  if (isListening) return "listening";
  return callMode ? "idle-call" : "idle";
}
