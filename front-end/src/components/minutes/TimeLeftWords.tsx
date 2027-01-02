import { useTranslation } from "react-i18next";
import { timeLeft } from "@/lib/lessonMinutes";

export function TimeLeftWords({ seconds }: { seconds: number }) {
  const { t } = useTranslation();
  const left = timeLeft(seconds);
  return (
    <>{left.unit === "minutes" ? t("minutes.left", { minutes: left.count }) : t("minutes.clockLeft", { clock: left.clock })}</>
  );
}
