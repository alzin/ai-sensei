import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { videoTeacherOffered, videoTeacherPicked } from "@/lib/teacherVideo";
import { cx } from "@/lib/uiClasses";
import { liveLesson } from "@/store/liveLesson";
import { useSessionStore } from "@/store/sessionStore";
import { teacherCard, teacherCardActive, teacherCardIdle } from "@/styles/components/workspace/teacher/pageSelectionDialog";
import type { TeacherLook } from "@/types";
import { AvatarFace } from "../TeacherAvatar/AvatarFace";
import { VideoTeacherFace } from "../TeacherAvatar/VideoTeacherFace";

const LOOKS: { look: TeacherLook; name: "dialogs.pages.teacherClassic" | "dialogs.pages.teacherHuman"; hint: "dialogs.pages.teacherClassicHint" | "dialogs.pages.teacherHumanHint" }[] = [
  { look: "classic", name: "dialogs.pages.teacherClassic", hint: "dialogs.pages.teacherClassicHint" },
  { look: "human", name: "dialogs.pages.teacherHuman", hint: "dialogs.pages.teacherHumanHint" }
];

interface TeacherCardProps {
  active: boolean;
  name: string;
  hint: string;
  wide?: boolean;
  onPick: () => void;
  children: ReactNode;
}

function TeacherCard({ active, name, hint, wide = false, onPick, children }: TeacherCardProps) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onPick}
      className={cx(teacherCard, active ? teacherCardActive : teacherCardIdle, wide && "col-span-2")}
    >
      <span className="grid h-12 w-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-night text-sun" aria-hidden>
        {children}
      </span>
      <span className="flex min-w-0 flex-col text-start">
        <span className="text-[0.84rem] font-extrabold leading-tight">{name}</span>
        <span className="text-[0.7rem] font-medium leading-tight opacity-75">{hint}</span>
      </span>
      {active ? <Check size={14} className="absolute end-1.5 top-1.5" aria-hidden /> : null}
    </button>
  );
}

export function TeacherPicker() {
  const { t } = useTranslation();
  const teacherLook = useSessionStore((s) => s.teacherLook);
  const setTeacherLook = useSessionStore((s) => s.setTeacherLook);
  const videoOffered = useSessionStore((s) => videoTeacherOffered(s, liveLesson.isSupported()));
  const onVideo = useSessionStore((s) => videoTeacherPicked(s, liveLesson.isSupported()));

  return (
    <div role="radiogroup" aria-labelledby="teacher-pick-title" className="flex flex-col gap-1.5">
      <span id="teacher-pick-title" className="text-[0.78rem] font-semibold text-[oklch(0.42_0.02_277)]">
        {t("dialogs.pages.teacherTitle")}
      </span>
      <div className="grid grid-cols-2 gap-2">
        {videoOffered ? (
          <TeacherCard
            wide
            active={onVideo}
            name={t("dialogs.pages.teacherVideo")}
            hint={t("dialogs.pages.teacherVideoHint")}
            onPick={() => setTeacherLook("human", true)}
          >
            <VideoTeacherFace closeUp />
          </TeacherCard>
        ) : null}
        {LOOKS.map(({ look, name, hint }) => (
          <TeacherCard
            key={look}
            active={teacherLook === look && !onVideo}
            name={t(name)}
            hint={t(hint)}
            onPick={() => setTeacherLook(look)}
          >
            <AvatarFace headAnimation="" speaking={false} thinking={false} state="ready" look={look} />
          </TeacherCard>
        ))}
      </div>
    </div>
  );
}
