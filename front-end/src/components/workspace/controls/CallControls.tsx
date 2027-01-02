import { Loader2, Mic, MicOff, Pause, Play } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { cx } from "@/lib/uiClasses";
import { useSpeechStore } from "@/store/speechStore";
import { useVoiceStore } from "@/store/voiceStore";
import {
  callBar,
  circleActive,
  circleBase,
  circleDanger,
  circleIdle,
  circlePaused
} from "@/styles/components/workspace/controls/callControls";

const ICON_SIZE = 19;

interface CallControlsProps {
  className?: string;
  children?: ReactNode;
}

export function CallControls({ className, children }: CallControlsProps) {
  const { t } = useTranslation();

  const permission = useVoiceStore((s) => s.permission);
  const micMuted = useVoiceStore((s) => s.micMuted);
  const isUserSpeaking = useVoiceStore((s) => s.isUserSpeaking);
  const isTranscribing = useVoiceStore((s) => s.isTranscribing);
  const toggleMicMuted = useVoiceStore((s) => s.toggleMicMuted);
  const setMicMuted = useVoiceStore((s) => s.setMicMuted);

  const agentPaused = useSpeechStore((s) => s.agentPaused);
  const toggleAgentPaused = useSpeechStore((s) => s.toggleAgentPaused);

  const micBlocked = permission === "denied";

  const handlePauseToggle = () => {
    const nextPaused = !agentPaused;
    toggleAgentPaused();
    setMicMuted(nextPaused);
  };

  return (
    <div className={cx(callBar, className)} role="group" aria-label={t("controls.callControls")}>
      <button
        type="button"
        className={cx(circleBase, micMuted ? circleDanger : isUserSpeaking ? circleActive : circleIdle)}
        aria-label={micMuted ? t("controls.micMute.unmuteAria") : t("controls.micMute.muteAria")}
        aria-pressed={micMuted}
        title={micMuted ? t("controls.micMute.off") : t("controls.micMute.on")}
        onClick={toggleMicMuted}
        disabled={micBlocked}
      >
        {isTranscribing ? (
          <Loader2 className="animate-spin-fast" size={ICON_SIZE} aria-hidden />
        ) : micMuted ? (
          <MicOff size={ICON_SIZE} aria-hidden />
        ) : (
          <Mic size={ICON_SIZE} aria-hidden />
        )}
      </button>

      <button
        type="button"
        className={cx(circleBase, agentPaused ? circlePaused : circleIdle)}
        aria-label={agentPaused ? t("controls.voice.resumeAria") : t("controls.voice.pauseAria")}
        aria-pressed={agentPaused}
        title={agentPaused ? t("controls.voice.resumeAria") : t("controls.voice.pauseAria")}
        onClick={handlePauseToggle}
      >
        {agentPaused ? <Play size={ICON_SIZE} aria-hidden /> : <Pause size={ICON_SIZE} aria-hidden />}
      </button>
      {children}
    </div>
  );
}
