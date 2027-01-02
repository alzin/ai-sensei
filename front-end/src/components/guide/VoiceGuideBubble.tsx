import { Mic } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AvatarFace } from "@/components/workspace/teacher/TeacherAvatar/AvatarFace";
import { VideoTeacherFace } from "@/components/workspace/teacher/TeacherAvatar/VideoTeacherFace";
import { drawnTeacher, videoTeacherPicked } from "@/lib/teacherVideo";
import { liveLesson } from "@/store/liveLesson";
import { cx } from "@/lib/uiClasses";
import { useGuideStore } from "@/store/guideStore";
import { useSessionStore } from "@/store/sessionStore";
import { HUMAN_ONLY_LINES } from "@/voice-guide/lines";

interface VoiceGuideBubbleProps {
  className?: string;
}

export function VoiceGuideBubble({ className }: VoiceGuideBubbleProps) {
  const { t } = useTranslation();
  const enabled = useGuideStore((s) => s.enabled);
  const line = useGuideStore((s) => s.line);
  const heard = useGuideStore((s) => s.heard);
  const phase = useGuideStore((s) => s.phase);
  const listenAgain = useGuideStore((s) => s.listenAgain);
  const teacher = useSessionStore(drawnTeacher);
  const onVideo = useSessionStore((s) => videoTeacherPicked(s, liveLesson.isSupported()));

  if (!enabled || !line) return null;

  const text =
    teacher === "human" && HUMAN_ONLY_LINES.includes(line)
      ? t(`voiceGuide.linesHuman.${line as "welcome"}`)
      : t(`voiceGuide.lines.${line}`);

  return (
    <div
      className={cx(
        "flex items-center gap-3 rounded-2xl border-2 border-night bg-paper-strong p-2.5 pe-3 shadow-[0_4px_0_var(--color-night)]",
        className
      )}
      aria-live="polite"
    >
      <span className="h-14 w-12 shrink-0 overflow-hidden rounded-xl bg-night" aria-hidden>
        {onVideo ? (
          <VideoTeacherFace closeUp />
        ) : (
          <AvatarFace
            headAnimation=""
            speaking={phase === "speaking"}
            thinking={false}
            state={phase === "listening" ? "listening" : "ready"}
            look={teacher}
          />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p className="m-0 text-[0.9rem] font-semibold leading-snug text-night">{text}</p>
        <p className="m-0 mt-1 flex min-h-[1.2em] items-center gap-1.5 text-[0.76rem] font-medium text-muted">
          {phase === "listening" ? (
            <>
              <span className="h-2 w-2 animate-pulse rounded-full bg-accent" aria-hidden />
              {t("voiceGuide.listening")}
            </>
          ) : phase === "blocked" ? (
            t("voiceGuide.blocked")
          ) : phase === "unsupported" ? (
            t("voiceGuide.unsupported")
          ) : heard ? (
            t("voiceGuide.heard", { text: heard })
          ) : null}
        </p>
      </div>
      {phase === "idle" && listenAgain ? (
        <button
          type="button"
          onClick={listenAgain}
          className="grid h-10 min-w-10 shrink-0 place-items-center gap-1 rounded-xl border-2 border-night bg-sun px-2.5 text-[0.8rem] font-bold text-night focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          aria-label={t("voiceGuide.talk")}
          title={t("voiceGuide.talk")}
        >
          <Mic size={16} aria-hidden />
        </button>
      ) : null}
    </div>
  );
}
