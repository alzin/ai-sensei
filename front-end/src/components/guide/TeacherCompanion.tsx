import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLiveAvailability } from "@/hooks/teacher/useLiveAvailability";
import { videoTeacherWelcomes } from "@/lib/teacherVideo";
import { liveLesson } from "@/store/liveLesson";
import { useSessionStore } from "@/store/sessionStore";
import { toGuideLanguage } from "@/voice-guide/commands";
import { playGuideLine, stopGuideAudio } from "@/voice-guide/guideAudio";
import type { TeacherLook } from "@/types";
import { CompanionFace } from "./CompanionFace";

const LANDING_TEACHER: TeacherLook = "human";

const bubble =
  "relative mb-3 max-w-[min(300px,calc(100vw-128px))] rounded-2xl rounded-ee-md border-2 border-night bg-paper-strong px-3.5 py-2.5 shadow-[0_4px_0_var(--color-night)]";

export function TeacherCompanion() {
  const { t, i18n } = useTranslation();
  const onVideo = useSessionStore((s) => videoTeacherWelcomes(s, liveLesson.isSupported()));
  useLiveAvailability();

  const [greeting, setGreeting] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      if (!controller.current) return;
      controller.current.abort();
      stopGuideAudio();
    },
    []
  );

  const toggleGreeting = () => {
    if (greeting) {
      controller.current?.abort();
      setGreeting(false);
      return;
    }
    const next = new AbortController();
    controller.current = next;
    setGreeting(true);
    const language = toGuideLanguage(i18n.resolvedLanguage ?? i18n.language);
    void playGuideLine(LANDING_TEACHER, language, "welcome", next.signal).then(() => {
      if (controller.current === next) setGreeting(false);
    });
  };

  const label = t(greeting ? "voiceGuide.stop" : "voiceGuide.hearTeacher");

  return (
    <div className="pointer-events-none fixed bottom-3 end-3 z-40 flex items-end gap-2 sm:bottom-5 sm:end-5">
      <div className={`${bubble} pointer-events-auto`} aria-live="polite">
        <p className="m-0 text-[0.88rem] font-semibold leading-snug text-night">
          {t(greeting ? "voiceGuide.linesHuman.welcome" : "voiceGuide.companionLanding")}
        </p>
      </div>
      <button
        type="button"
        onClick={toggleGreeting}
        aria-pressed={greeting}
        aria-label={label}
        title={label}
        className="pointer-events-auto relative h-[92px] w-[80px] shrink-0 animate-float-soft overflow-hidden rounded-3xl border-2 border-night bg-night shadow-[0_5px_0_var(--color-night)] transition-transform duration-150 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent active:translate-y-[3px] active:shadow-none"
      >
        <CompanionFace onVideo={onVideo} videoTeacher="video" look={LANDING_TEACHER} speaking={greeting} closeUp />
      </button>
    </div>
  );
}
