import { Mic } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cx, ui } from "@/lib/uiClasses";
import { TeacherAvatar } from "@/components/workspace/teacher/TeacherAvatar";
import { VideoTeacherFace } from "@/components/workspace/teacher/TeacherAvatar/VideoTeacherFace";
import { videoTeacherWelcomes } from "@/lib/teacherVideo";
import { liveLesson } from "@/store/liveLesson";
import { useSessionStore } from "@/store/sessionStore";

const LINES = [
  { width: "w-[72%]" },
  { width: "w-[94%]", glow: 0 },
  { width: "w-[86%]" },
  { width: "w-[90%]", glow: 3 },
  { width: "w-[58%]" },
  { width: "w-[82%]", glow: 6 },
  { width: "w-[66%]" }
] as const;

export function LessonDemo() {
  const { t } = useTranslation();
  const onVideo = useSessionStore((s) => videoTeacherWelcomes(s, liveLesson.isSupported()));

  return (
    <figure
      className={cx(ui.gameCard, "m-0 w-full max-w-[520px] overflow-hidden motion-safe:animate-float-soft")}
      aria-label={t("landing.demoAria")}
      role="img"
    >
      <div className="grid grid-cols-[1.25fr_1fr]">
        <div className="bg-paper-strong p-5 sm:p-6" aria-hidden>
          <div className="mb-4 h-3.5 w-[46%] rounded-full bg-night/85" />
          {LINES.map((line, index) => (
            <div key={index} className={cx("relative my-2.5 h-2.5", line.width)}>
              {"glow" in line ? (
                <span
                  className={cx(
                    "absolute -inset-x-1.5 -inset-y-1.5 origin-left rounded-md bg-sun opacity-0 rtl:origin-right motion-safe:animate-line-glow",
                    line.glow === 0 && "motion-reduce:opacity-100"
                  )}
                  style={{ animationDelay: `${line.glow}s` }}
                />
              ) : null}
              <span className="absolute inset-0 rounded-full bg-night/20" />
            </div>
          ))}
        </div>

        <div
          className="flex flex-col items-center justify-center gap-2 border-s-2 border-night bg-[radial-gradient(circle_at_50%_30%,var(--color-night-soft),var(--color-night))] px-3 py-5"
          aria-hidden
        >
          {onVideo ? (
            <span className="block aspect-square w-[clamp(92px,22vw,132px)] overflow-hidden rounded-[30%] border-2 border-[oklch(0.99_0.01_95/0.85)] shadow-[0_10px_20px_oklch(0.18_0.04_277/0.55)]">
              <VideoTeacherFace teacher="video" />
            </span>
          ) : (
            <TeacherAvatar state="speaking" look="human" className="w-[clamp(92px,22vw,132px)]" />
          )}
        </div>
      </div>

      <figcaption className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-night bg-paper px-4 py-3">
        <span className="text-[0.86rem] font-semibold leading-snug text-night">
          “{t("landing.demoCaption")}”
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-night bg-paper-strong px-2.5 py-1 text-[0.76rem] font-bold text-night">
          <Mic size={13} aria-hidden /> {t("landing.demoAsk")}
        </span>
      </figcaption>
    </figure>
  );
}
