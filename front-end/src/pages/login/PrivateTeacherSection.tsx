import { CalendarClock, Check, EyeOff, Pointer, Repeat, Search, UserRound, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AvatarFace } from "@/components/workspace/teacher/TeacherAvatar/AvatarFace";
import { VideoTeacherFace } from "@/components/workspace/teacher/TeacherAvatar/VideoTeacherFace";
import { videoTeacherWelcomes } from "@/lib/teacherVideo";
import { cx, ui } from "@/lib/uiClasses";
import { liveLesson } from "@/store/liveLesson";
import { useSessionStore } from "@/store/sessionStore";

const points = [
  { icon: Search, problem: "landing.t1Problem", title: "landing.t1Title", body: "landing.t1Body", tile: "bg-sun text-night" },
  { icon: CalendarClock, problem: "landing.t2Problem", title: "landing.t2Title", body: "landing.t2Body", tile: "bg-night text-paper-strong" },
  { icon: UserRound, problem: "landing.t3Problem", title: "landing.t3Title", body: "landing.t3Body", tile: "bg-teacher-soft text-night" },
  { icon: Repeat, problem: "landing.t4Problem", title: "landing.t4Title", body: "landing.t4Body", tile: "bg-accent text-white" },
  { icon: EyeOff, problem: "landing.t5Problem", title: "landing.t5Title", body: "landing.t5Body", tile: "bg-sun text-night" },
  { icon: Pointer, problem: "landing.t6Problem", title: "landing.t6Title", body: "landing.t6Body", tile: "bg-night text-paper-strong" }
] as const;

interface PrivateTeacherSectionProps {
  className?: string;
  titleClassName: string;
}

function TeacherFreeNow() {
  const { t } = useTranslation();
  const onVideo = useSessionStore((s) => videoTeacherWelcomes(s, liveLesson.isSupported()));

  return (
    <p className="m-0 inline-flex items-center gap-2.5 rounded-full border-2 border-night bg-paper-strong py-1 pe-4 ps-1 text-[0.84rem] font-bold text-night shadow-[0_3px_0_var(--color-night)]">
      <span className="relative block h-9 w-9 flex-none" aria-hidden>
        <span className="block h-full w-full overflow-hidden rounded-full bg-night">
          {onVideo ? (
            <VideoTeacherFace closeUp teacher="video" />
          ) : (
            <AvatarFace headAnimation="" speaking={false} thinking={false} state="ready" look="human" />
          )}
        </span>
        <span className="absolute -end-0.5 bottom-0 h-3 w-3 rounded-full border-2 border-paper-strong bg-accent" />
      </span>
      {t("landing.tutorEyebrow")}
    </p>
  );
}

export function PrivateTeacherSection({ className, titleClassName }: PrivateTeacherSectionProps) {
  const { t } = useTranslation();

  return (
    <section className={className} aria-labelledby="tutor-title">
      <div className="text-center">
        <TeacherFreeNow />
        <h2 id="tutor-title" className={cx(titleClassName, "mt-4 text-balance")}>{t("landing.tutorTitle")}</h2>
        <p className="mx-auto mb-0 mt-3 max-w-[58ch] text-balance text-[1.02rem] leading-[1.6] text-muted">
          {t("landing.tutorBody")}
        </p>
      </div>

      <ul className="m-0 mt-8 grid list-none gap-5 p-0 sm:grid-cols-2 lg:grid-cols-3">
        {points.map(({ icon: Icon, problem, title, body, tile }) => (
          <li key={title} className={cx(ui.gameCard, "flex flex-col p-6")}>
            <p className="m-0 flex items-start gap-2.5 text-[0.9rem] leading-[1.45] text-muted lg:min-h-[2.9em]">
              <span className="mt-0.5 grid h-5 w-5 flex-none place-items-center rounded-full bg-line text-muted" aria-hidden>
                <X size={12} strokeWidth={3} />
              </span>
              {t(problem)}
            </p>
            <div className="my-4 border-t-2 border-dashed border-line" aria-hidden />
            <div className="flex items-center gap-3">
              <span className={cx("grid h-11 w-11 flex-none place-items-center rounded-xl border-2 border-night", tile)} aria-hidden>
                <Icon size={20} />
              </span>
              <h3 className="m-0 font-display text-[1.12rem] font-extrabold leading-tight text-night">{t(title)}</h3>
            </div>
            <p className="mb-0 mt-3 text-[0.95rem] leading-[1.55] text-muted">{t(body)}</p>
          </li>
        ))}
      </ul>

      <p className="mx-auto mb-0 mt-8 flex w-fit max-w-[64ch] items-start gap-3 rounded-2xl border-2 border-dashed border-line bg-panel px-5 py-3.5 text-start text-[0.95rem] font-semibold leading-[1.55] text-night">
        <span className="mt-0.5 grid h-6 w-6 flex-none place-items-center rounded-full border-2 border-night bg-sun text-night" aria-hidden>
          <Check size={13} strokeWidth={3.5} />
        </span>
        <span className="text-balance">{t("landing.tutorNote")}</span>
      </p>
    </section>
  );
}
