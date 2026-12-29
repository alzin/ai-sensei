import { Check } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cx } from "@/lib/uiClasses";
import { useSessionStore } from "@/store/sessionStore";
import { teacherCard, teacherCardActive, teacherCardIdle } from "@/styles/components/workspace/teacher/pageSelectionDialog";
import type { TeacherLook } from "@/types";
import { AvatarFace } from "../TeacherAvatar/AvatarFace";

const LOOKS: { look: TeacherLook; name: "dialogs.pages.teacherClassic" | "dialogs.pages.teacherHuman"; hint: "dialogs.pages.teacherClassicHint" | "dialogs.pages.teacherHumanHint" }[] = [
  { look: "classic", name: "dialogs.pages.teacherClassic", hint: "dialogs.pages.teacherClassicHint" },
  { look: "human", name: "dialogs.pages.teacherHuman", hint: "dialogs.pages.teacherHumanHint" }
];

/** Lets the learner choose which teacher appears in the lesson. The choice is remembered. */
export function TeacherPicker() {
  const { t } = useTranslation();
  const teacherLook = useSessionStore((s) => s.teacherLook);
  const setTeacherLook = useSessionStore((s) => s.setTeacherLook);

  return (
    <div role="radiogroup" aria-labelledby="teacher-pick-title" className="flex flex-col gap-1.5">
      <span id="teacher-pick-title" className="text-[0.78rem] font-semibold text-[oklch(0.42_0.02_277)]">
        {t("dialogs.pages.teacherTitle")}
      </span>
      <div className="grid grid-cols-2 gap-2">
        {LOOKS.map(({ look, name, hint }) => {
          const active = teacherLook === look;
          return (
            <button
              key={look}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setTeacherLook(look)}
              className={cx(teacherCard, active ? teacherCardActive : teacherCardIdle)}
            >
              <span className="h-12 w-11 shrink-0 overflow-hidden rounded-xl bg-night" aria-hidden>
                <AvatarFace headAnimation="" speaking={false} thinking={false} state="ready" look={look} />
              </span>
              <span className="flex min-w-0 flex-col text-start">
                <span className="text-[0.84rem] font-extrabold leading-tight">{t(name)}</span>
                <span className="text-[0.7rem] font-medium leading-tight opacity-75">{t(hint)}</span>
              </span>
              {active ? <Check size={14} className="absolute end-1.5 top-1.5" aria-hidden /> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
