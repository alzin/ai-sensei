import { Mic, MicOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cx, ui } from "@/lib/uiClasses";
import { useGuideStore } from "@/store/guideStore";

/** Turns the voice guide on or off. The tap also lets the browser play the teacher's voice. */
export function VoiceGuideToggle() {
  const { t } = useTranslation();
  const enabled = useGuideStore((s) => s.enabled);
  const setEnabled = useGuideStore((s) => s.setEnabled);

  return (
    <button
      type="button"
      aria-pressed={enabled}
      onClick={() => setEnabled(!enabled)}
      title={t(enabled ? "voiceGuide.turnOff" : "voiceGuide.turnOn")}
      className={cx(
        enabled ? ui.gameSun : ui.gameGhost,
        "!min-h-10 gap-2 !rounded-xl !px-3 !text-[0.86rem] !shadow-[0_3px_0_var(--color-night)] active:!translate-y-[3px] active:!shadow-none"
      )}
    >
      {enabled ? <Mic size={16} aria-hidden /> : <MicOff size={16} aria-hidden />}
      <span className="max-sm:sr-only">{t("voiceGuide.toggle")}</span>
    </button>
  );
}
