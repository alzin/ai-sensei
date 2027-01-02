import { Clock } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { countsMinutes, outOfMinutes } from "@/lib/lessonMinutes";
import { videoTeacherChosen } from "@/lib/teacherVideo";
import { cx, ui } from "@/lib/uiClasses";
import { paths } from "@/routes/paths";
import { useMinutesStore } from "@/store/minutesStore";
import { useSessionStore } from "@/store/sessionStore";
import { headerChip } from "@/styles/components/plans";
import { TimeLeftWords } from "./TimeLeftWords";

export function MinutesChip() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const onPlansPage = useLocation().pathname === paths.plans;
  const account = useMinutesStore((s) => s.account);
  const withVideo = useSessionStore(videoTeacherChosen);

  if (onPlansPage || !countsMinutes(account)) return null;

  const empty = outOfMinutes(account);
  const seconds = withVideo ? account.balance.videoSeconds : account.balance.drawnSeconds;
  return (
    <button
      type="button"
      data-minutes
      className={cx(empty ? ui.gameSun : ui.gameGhost, headerChip)}
      title={t("minutes.chipHint")}
      onClick={() => navigate(paths.plans)}
    >
      <Clock size={16} aria-hidden />
      <span>{empty ? t("minutes.getMore") : <TimeLeftWords seconds={seconds} />}</span>
    </button>
  );
}
