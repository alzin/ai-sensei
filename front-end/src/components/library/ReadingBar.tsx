import { useTranslation } from "react-i18next";
import { cx } from "@/lib/uiClasses";

interface ReadingBarProps {
  progress: number;
  className?: string;
  track?: string;
  fill?: string;
}

export function ReadingBar({ progress, className, track = "bg-line/70", fill = "bg-accent" }: ReadingBarProps) {
  const { t } = useTranslation();
  const percent = Math.round(progress * 100);
  return (
    <span
      role="progressbar"
      aria-label={t("shelf.progress")}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      className={cx("block h-[7px] overflow-hidden rounded-[3px]", track, className)}
    >
      <span className={cx("block h-full rounded-[3px]", fill)} style={{ width: `${percent}%` }} />
    </span>
  );
}
