import { Check } from "lucide-react";
import { useTranslation } from "react-i18next";
import { brainName } from "@/lib/lessonBrain";
import { cx } from "@/lib/uiClasses";
import { useSessionStore } from "@/store/sessionStore";
import { teacherCard, teacherCardActive, teacherCardIdle } from "@/styles/components/workspace/teacher/pageSelectionDialog";

export function BrainPicker() {
  const { t } = useTranslation();
  const brainModels = useSessionStore((s) => s.brainModels);
  const brainModel = useSessionStore((s) => s.brainModel);
  const setBrainModel = useSessionStore((s) => s.setBrainModel);
  const plansTheLesson = useSessionStore((s) => s.liveAvailable && (s.liveOnly || s.lessonMode !== "classic"));

  if (brainModels.length < 2 || !plansTheLesson) return null;

  return (
    <div role="radiogroup" aria-labelledby="brain-pick-title" className="flex flex-col gap-1.5">
      <span id="brain-pick-title" className="text-[0.78rem] font-semibold text-[oklch(0.42_0.02_277)]">
        {t("dialogs.pages.brainTitle")}
      </span>
      <div className="grid grid-cols-2 gap-2 min-[560px]:grid-cols-3">
        {brainModels.map((model) => {
          const active = brainModel === model;
          return (
            <button
              key={model}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setBrainModel(model)}
              className={cx(teacherCard, "min-h-[44px]! ps-3", active ? teacherCardActive : teacherCardIdle)}
            >
              <span className="text-start text-[0.8rem] font-extrabold leading-tight [overflow-wrap:anywhere]">
                {brainName(model)}
              </span>
              {active ? <Check size={14} className="absolute end-1.5 top-1.5" aria-hidden /> : null}
            </button>
          );
        })}
      </div>
      <span className="text-[0.7rem] font-medium leading-tight text-muted">{t("dialogs.pages.brainHint")}</span>
    </div>
  );
}
