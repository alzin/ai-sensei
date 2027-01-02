import { Clock } from "lucide-react";
import { useSecondsLeft } from "@/hooks/minutes/useSecondsLeft";
import { cx } from "@/lib/uiClasses";
import { lessonChip, lessonChipEnding } from "@/styles/components/plans";
import { TimeLeftWords } from "./TimeLeftWords";

const ENDING_SECONDS = 60;

export function LessonMinutes() {
  const seconds = useSecondsLeft();
  if (seconds === null) return null;
  return (
    <span className={cx(lessonChip, seconds < ENDING_SECONDS && lessonChipEnding)} role="timer">
      <Clock size={14} aria-hidden />
      <TimeLeftWords seconds={seconds} />
    </span>
  );
}
