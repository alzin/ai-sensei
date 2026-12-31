import { MicOff, RotateCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cx } from "@/lib/uiClasses";
import { useSessionStore } from "@/store/sessionStore";
import {
  alertIcon,
  cardBase,
  cardOverlay,
  cardPanel,
  contactLink as actionButton,
  message,
  title
} from "@/styles/components/workspace/teacher/tutorRestingState";

interface MicProblemCardProps {
  variant: "overlay" | "panel";
}

export function MicProblemCard({ variant }: MicProblemCardProps) {
  const { t } = useTranslation();
  const problem = useSessionStore((s) => s.micProblem);
  const startAgain = useSessionStore((s) => s.handleCallToggle);

  if (!problem) return null;

  return (
    <div role="alert" className={cx(cardBase, variant === "overlay" ? cardOverlay : cardPanel)}>
      <MicOff className={alertIcon} aria-hidden="true" />
      <div className="flex flex-col items-center gap-1">
        <p className={title}>{t(`teacher.micProblem.${problem}.title`)}</p>
        <p className={message}>{t(`teacher.micProblem.${problem}.body`)}</p>
      </div>
      <button type="button" className={actionButton} onClick={() => void startAgain()}>
        <RotateCw className="h-4 w-4" aria-hidden="true" />
        {t("teacher.micProblem.retry")}
      </button>
    </div>
  );
}
