import { Mic } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { AvatarFace } from "@/components/workspace/teacher/TeacherAvatar/AvatarFace";
import { VideoTeacherFace } from "@/components/workspace/teacher/TeacherAvatar/VideoTeacherFace";
import { useLiveAvailability } from "@/hooks/teacher/useLiveAvailability";
import { drawnTeacher, videoTeacherPicked, videoTeacherWelcomes } from "@/lib/teacherVideo";
import { liveLesson } from "@/store/liveLesson";
import { useGuideStore } from "@/store/guideStore";
import { useSessionStore } from "@/store/sessionStore";
import { toGuideLanguage } from "@/voice-guide/commands";
import { playGuideLine, stopGuideAudio } from "@/voice-guide/guideAudio";
import { HUMAN_ONLY_LINES, type GuideLine } from "@/voice-guide/lines";
import type { TeacherLook } from "@/types";

interface TeacherCompanionProps {
  mode: "landing" | "library";
}

const LANDING_TEACHER: TeacherLook = "human";

const bubble =
  "relative mb-3 max-w-[min(300px,calc(100vw-128px))] rounded-2xl rounded-ee-md border-2 border-night bg-paper-strong px-3.5 py-2.5 shadow-[0_4px_0_var(--color-night)]";

export function TeacherCompanion({ mode }: TeacherCompanionProps) {
  const { t, i18n } = useTranslation();
  const savedLook = useSessionStore(drawnTeacher);
  const teacher = mode === "landing" ? LANDING_TEACHER : savedLook;
  const onVideo = useSessionStore((s) =>
    mode === "landing"
      ? videoTeacherWelcomes(s, liveLesson.isSupported())
      : videoTeacherPicked(s, liveLesson.isSupported())
  );
  useLiveAvailability();
  const enabled = useGuideStore((s) => s.enabled);
  const setEnabled = useGuideStore((s) => s.setEnabled);
  const line = useGuideStore((s) => s.line);
  const heard = useGuideStore((s) => s.heard);
  const phase = useGuideStore((s) => s.phase);
  const listenAgain = useGuideStore((s) => s.listenAgain);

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

  const lineText = (key: GuideLine) =>
    teacher === "human" && HUMAN_ONLY_LINES.includes(key)
      ? t(`voiceGuide.linesHuman.${key as "welcome"}`)
      : t(`voiceGuide.lines.${key}`);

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
    void playGuideLine(teacher, language, "welcome", next.signal).then(() => {
      if (controller.current === next) setGreeting(false);
    });
  };

  const landing = mode === "landing";
  const guiding = !landing && enabled && line !== null;
  const speaking = landing ? greeting : guiding && phase === "speaking";
  const listening = guiding && phase === "listening";

  const text = landing
    ? greeting
      ? lineText("welcome")
      : t("voiceGuide.companionLanding")
    : guiding
      ? lineText(line)
      : t("voiceGuide.companionOff");

  const status = !guiding
    ? null
    : listening
      ? t("voiceGuide.listening")
      : phase === "blocked"
        ? t("voiceGuide.blocked")
        : phase === "unsupported"
          ? t("voiceGuide.unsupported")
          : heard
            ? t("voiceGuide.heard", { text: heard })
            : null;

  const label = landing
    ? t(greeting ? "voiceGuide.stop" : "voiceGuide.hearTeacher")
    : t(enabled ? "voiceGuide.turnOff" : "voiceGuide.turnOn");

  return (
    <div className="pointer-events-none fixed bottom-3 end-3 z-40 flex items-end gap-2 sm:bottom-5 sm:end-5">
      <div className={`${bubble} pointer-events-auto`} aria-live="polite">
        <p className="m-0 text-[0.88rem] font-semibold leading-snug text-night">{text}</p>
        {status ? (
          <p className="m-0 mt-1 flex items-center gap-1.5 text-[0.75rem] font-medium text-muted">
            {listening ? (
              <span className="h-2 w-2 animate-pulse rounded-full bg-accent" aria-hidden />
            ) : null}
            {status}
          </p>
        ) : null}
        {guiding && phase === "idle" && listenAgain ? (
          <button
            type="button"
            onClick={listenAgain}
            className="mt-2 inline-flex min-h-9 items-center gap-1.5 rounded-xl border-2 border-night bg-sun px-2.5 text-[0.8rem] font-bold text-night focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <Mic size={15} aria-hidden />
            {t("voiceGuide.talk")}
          </button>
        ) : null}
      </div>
      <button
        type="button"
        onClick={landing ? toggleGreeting : () => setEnabled(!enabled)}
        aria-pressed={landing ? greeting : enabled}
        aria-label={label}
        title={label}
        className="pointer-events-auto relative h-[92px] w-[80px] shrink-0 animate-float-soft overflow-hidden rounded-3xl border-2 border-night bg-night shadow-[0_5px_0_var(--color-night)] transition-transform duration-150 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent active:translate-y-[3px] active:shadow-none"
      >
        {onVideo ? (
          <VideoTeacherFace closeUp teacher={landing ? "video" : undefined} />
        ) : (
          <AvatarFace
            headAnimation={speaking ? "animate-head-talk" : "animate-head-tilt"}
            speaking={speaking}
            thinking={false}
            state={listening ? "listening" : "ready"}
            look={teacher}
          />
        )}
        {listening ? (
          <span className="absolute end-1.5 top-1.5 h-2.5 w-2.5 animate-pulse rounded-full bg-sun" aria-hidden />
        ) : null}
      </button>
    </div>
  );
}
