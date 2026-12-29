import { Square, Volume2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { cx, ui } from "@/lib/uiClasses";
import { useSessionStore } from "@/store/sessionStore";
import { toGuideLanguage } from "@/voice-guide/commands";
import { playGuideLine, stopGuideAudio } from "@/voice-guide/guideAudio";

/**
 * Lets a visitor hear the teacher before signing in. It plays a recording,
 * so a visitor who is not signed in never triggers a paid speech request.
 */
export function LandingGreeting() {
  const { t, i18n } = useTranslation();
  const teacher = useSessionStore((s) => s.teacherLook);
  const [playing, setPlaying] = useState(false);
  const controller = useRef<AbortController | null>(null);

  useEffect(
    () => () => {
      controller.current?.abort();
      stopGuideAudio();
    },
    []
  );

  const toggle = () => {
    if (playing) {
      controller.current?.abort();
      setPlaying(false);
      return;
    }
    const next = new AbortController();
    controller.current = next;
    setPlaying(true);
    const language = toGuideLanguage(i18n.resolvedLanguage ?? i18n.language);
    void playGuideLine(teacher, language, "welcome", next.signal).then(() => {
      if (controller.current === next) setPlaying(false);
    });
  };

  return (
    <div className="flex flex-col items-center gap-2 lg:items-start">
      <button
        type="button"
        onClick={toggle}
        aria-pressed={playing}
        className={cx(
          ui.gameGhost,
          "!min-h-11 gap-2 !rounded-xl !px-4 !text-[0.92rem] !shadow-[0_3px_0_var(--color-night)] active:!translate-y-[3px] active:!shadow-none"
        )}
      >
        {playing ? <Square size={15} aria-hidden /> : <Volume2 size={17} aria-hidden />}
        {t(playing ? "voiceGuide.stop" : "voiceGuide.hearTeacher")}
      </button>
      {playing ? (
        <p className="m-0 max-w-[46ch] text-[0.9rem] leading-normal text-night" aria-live="polite">
          {teacher === "human" ? t("voiceGuide.linesHuman.welcome") : t("voiceGuide.lines.welcome")}
        </p>
      ) : null}
    </div>
  );
}
