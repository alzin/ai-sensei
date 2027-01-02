import { useTranslation } from "react-i18next";
import { statusPill, thinkingDots } from "@/styles/components/workspace/teacher/floatingTutor";
import { ThinkingDots } from "./TeacherPanel/ThinkingDots";

interface TutorStatusProps {
  thinking: boolean;
  paused: boolean;
}

export function TutorStatus({ thinking, paused }: TutorStatusProps) {
  const { t } = useTranslation();
  if (!thinking && !paused) return null;

  return (
    <div className={statusPill} role="status" aria-live="polite">
      {t(thinking ? "teacher.thinking" : "teacher.status.paused")}
      {thinking ? <ThinkingDots className={thinkingDots} /> : null}
    </div>
  );
}
