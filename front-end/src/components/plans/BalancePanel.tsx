import { Play } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAppLanguage } from "@/hooks/minutes/useAppLanguage";
import { dayLabel, onFreeTrial, planName, wholeMinutes } from "@/lib/lessonMinutes";
import { ui } from "@/lib/uiClasses";
import type { LessonAccount, LessonBalance } from "@/services/billingApi";
import { balanceGrid, balanceNumber, balancePanel, balanceSide } from "@/styles/components/plans";
import { TeacherFaces, type TeacherKind } from "./TeacherFaces";

interface BalancePanelProps {
  account: LessonAccount & { balance: LessonBalance };
  onManage: () => void;
  managing: boolean;
  onChooseBook: () => void;
}

function KindMinutes({ kind, minutes }: { kind: TeacherKind; minutes: number }) {
  const { t } = useTranslation();
  return (
    <div className={balanceSide}>
      <TeacherFaces kind={kind} size="h-20 w-[4.5rem]" />
      <p className="m-0 min-w-0">
        <span className={balanceNumber}>{minutes}</span>{" "}
        <span className="font-display text-[1.1rem] font-extrabold">{t("plans.unit", { count: minutes })}</span>
        <span className="mt-1 block text-[0.95rem] leading-snug text-[oklch(0.86_0.02_277)]">
          {t(kind === "video" ? "plans.withVideo" : "plans.withDrawn")}
        </span>
      </p>
    </div>
  );
}

export function BalancePanel({ account, onManage, managing, onChooseBook }: BalancePanelProps) {
  const { t } = useTranslation();
  const language = useAppLanguage();
  const { balance, plan } = account;
  const trialsTaken = balance.trial === "none-left" && balance.drawnSeconds === 0;

  return (
    <section className={balancePanel} aria-labelledby="balance-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 id="balance-title" className="m-0 text-[1rem] font-bold text-sun">
          {t(onFreeTrial(account) ? "plans.trialReady" : "plans.youHave")}
        </h3>
        {plan && !plan.paymentFailed ? (
          <p className="m-0 text-[0.95rem] font-semibold">
            {t(plan.ending ? "plans.ends" : "plans.renews", { name: planName(account), date: dayLabel(plan.renewsAt, language) })}
          </p>
        ) : null}
      </div>
      <div className={balanceGrid}>
        <KindMinutes kind="video" minutes={wholeMinutes(balance.videoSeconds)} />
        <span className="text-[0.95rem] font-bold text-[oklch(0.78_0.02_277)] max-sm:ps-[5.5rem]">{t("plans.or")}</span>
        <KindMinutes kind="drawn" minutes={wholeMinutes(balance.drawnSeconds)} />
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-4">
        <p className="m-0 min-w-[min(100%,260px)] flex-1 text-[0.95rem] leading-relaxed text-[oklch(0.9_0.02_277)]">
          {t(trialsTaken ? "plans.trialsTaken" : "plans.oneBalance")}
        </p>
        <div className="flex flex-wrap gap-3">
          {plan ? (
            <button
              type="button"
              onClick={onManage}
              disabled={managing}
              className="min-h-12 rounded-2xl border-2 border-[oklch(0.5_0.05_277)] px-4 font-display text-[0.95rem] font-extrabold text-paper-strong transition-colors hover:border-paper-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sun"
            >
              {t("plans.manage")}
            </button>
          ) : null}
          {balance.drawnSeconds > 0 ? (
            <button type="button" onClick={onChooseBook} className={ui.gameSunOnDark}>
              <Play size={16} fill="currentColor" aria-hidden className="rtl:-scale-x-100" />
              {t("plans.chooseBook")}
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
}
