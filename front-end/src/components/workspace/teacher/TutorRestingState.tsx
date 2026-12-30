import { TriangleAlert, Mail } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cx } from "@/lib/uiClasses";
import { liveLesson } from "@/store/liveLesson";
import { useSessionStore } from "@/store/sessionStore";
import {
  alertIcon,
  cardBase,
  cardOverlay,
  cardPanel,
  contactLink,
  message,
  status,
  statusDot
} from "@/styles/components/workspace/teacher/tutorRestingState";

const SUPPORT_EMAIL = "info@nipporia.com";

interface TutorRestingStateProps {
  variant?: "overlay" | "panel";
  className?: string;
}

export function TutorRestingState({ variant = "panel", className }: TutorRestingStateProps) {
  const { t } = useTranslation();
  const liveOnly = useSessionStore((s) => s.liveOnly);
  const browserCannotRunLive = liveOnly && !liveLesson.isSupported();

  return (
    <div
      role="status"
      aria-live="polite"
      className={cx(cardBase, variant === "overlay" ? cardOverlay : cardPanel, className)}
    >
      {browserCannotRunLive ? null : (
        <span className={status}>
          <span className={statusDot} />
          {t("teacher.unavailable.status")}
        </span>
      )}

      <div className="flex flex-col items-center gap-1.5">
        <TriangleAlert className={alertIcon} aria-hidden="true" />
        <p className={message}>
          {t(browserCannotRunLive ? "dialogs.pages.liveUnsupported" : "teacher.unavailable.message")}
        </p>
      </div>

      <a
        href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Tutor unavailable")}`}
        className={contactLink}
      >
        <Mail className="h-4 w-4" aria-hidden="true" />
        {t("teacher.unavailable.contact")}
      </a>
    </div>
  );
}
