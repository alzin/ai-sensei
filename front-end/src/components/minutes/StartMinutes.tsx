import { Clock } from "lucide-react";
import { useTranslation } from "react-i18next";
import { countsMinutes, onFreeTrial, wholeMinutes } from "@/lib/lessonMinutes";
import { useMinutesStore } from "@/store/minutesStore";
import { startNote } from "@/styles/components/plans";

export function StartMinutes() {
  const { t } = useTranslation();
  const account = useMinutesStore((s) => s.account);
  if (!countsMinutes(account)) return null;
  const { videoSeconds, drawnSeconds } = account.balance;
  const minutes = { video: wholeMinutes(videoSeconds), drawn: wholeMinutes(drawnSeconds) };
  return (
    <p className={startNote}>
      <Clock size={16} className="mt-px shrink-0" aria-hidden />
      <span>{t(onFreeTrial(account) ? "minutes.startTrial" : "minutes.startLeft", minutes)}</span>
    </p>
  );
}
