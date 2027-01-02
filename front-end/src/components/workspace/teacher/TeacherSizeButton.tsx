import { Maximize2, Minimize2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cx } from "@/lib/uiClasses";
import { useSessionStore } from "@/store/sessionStore";
import { quietTool } from "@/styles/components/workspace/board";
import { growButton, shrinkButton } from "@/styles/components/workspace/teacher/besideTutor";

export function TeacherSizeButton() {
  const { t } = useTranslation();
  const small = useSessionStore((s) => s.teacherSmall);
  const setSmall = useSessionStore((s) => s.setTeacherSmall);
  const label = t(small ? "teacher.makeBigger" : "teacher.makeSmaller");

  return (
    <button
      type="button"
      onClick={() => setSmall(!small)}
      onPointerDown={(event) => event.stopPropagation()}
      aria-label={label}
      title={label}
      className={cx(quietTool, small ? growButton : shrinkButton)}
    >
      {small ? <Maximize2 size={16} aria-hidden /> : <Minimize2 size={15} aria-hidden />}
      {small ? null : t("teacher.smaller")}
    </button>
  );
}
