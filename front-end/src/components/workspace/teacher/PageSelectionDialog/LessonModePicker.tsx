import { AudioLines, Check, MessagesSquare, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cx } from "@/lib/uiClasses";
import { liveLesson } from "@/store/liveLesson";
import { useSessionStore } from "@/store/sessionStore";
import { teacherCard, teacherCardActive, teacherCardIdle } from "@/styles/components/workspace/teacher/pageSelectionDialog";
import type { LessonMode } from "@/types";

const MODES: {
  mode: LessonMode;
  icon: LucideIcon;
  name: "dialogs.pages.modeClassic" | "dialogs.pages.modeLive";
  hint: "dialogs.pages.modeClassicHint" | "dialogs.pages.modeLiveHint";
}[] = [
  { mode: "classic", icon: MessagesSquare, name: "dialogs.pages.modeClassic", hint: "dialogs.pages.modeClassicHint" },
  { mode: "live", icon: AudioLines, name: "dialogs.pages.modeLive", hint: "dialogs.pages.modeLiveHint" }
];

export function LessonModePicker() {
  const { t } = useTranslation();
  const liveAvailable = useSessionStore((s) => s.liveAvailable);
  const liveOnly = useSessionStore((s) => s.liveOnly);
  const lessonMode = useSessionStore((s) => s.lessonMode);
  const setLessonMode = useSessionStore((s) => s.setLessonMode);

  if (liveOnly || !liveAvailable || !liveLesson.isSupported()) return null;

  return (
    <div role="radiogroup" aria-labelledby="mode-pick-title" className="flex flex-col gap-1.5">
      <span id="mode-pick-title" className="text-[0.78rem] font-semibold text-[oklch(0.42_0.02_277)]">
        {t("dialogs.pages.modeTitle")}
      </span>
      <div className="grid grid-cols-2 gap-2">
        {MODES.map(({ mode, icon: Icon, name, hint }) => {
          const active = lessonMode === mode;
          return (
            <button
              key={mode}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setLessonMode(mode)}
              className={cx(teacherCard, "min-h-[48px]!", active ? teacherCardActive : teacherCardIdle)}
            >
              <span className="hidden h-9 w-9 shrink-0 place-items-center rounded-xl bg-night text-paper min-[420px]:grid" aria-hidden>
                <Icon size={17} />
              </span>
              <span className="flex min-w-0 flex-col ps-1 text-start [overflow-wrap:anywhere] min-[420px]:ps-0">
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
