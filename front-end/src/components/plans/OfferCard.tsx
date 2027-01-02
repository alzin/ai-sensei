import { Check, Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAppLanguage } from "@/hooks/minutes/useAppLanguage";
import type { PaymentStep } from "@/hooks/minutes/usePayment";
import { priceLabel } from "@/lib/lessonMinutes";
import { cx, ui } from "@/lib/uiClasses";
import type { Currency, LessonOffer, OfferId, RunningPlan } from "@/services/billingApi";
import { offerCard, offerCardCurrent, offerMinutes, offerPoint, offerPrice } from "@/styles/components/plans";
import { TeacherFaces, type TeacherKind } from "./TeacherFaces";

const DAYS_PER_MONTH = 30;
const FOR_WHOM = { pass: "plans.passFor", plus: "plans.plusFor", pro: "plans.proFor" } as const;
const POINTS = {
  pass: ["plans.passValid", "plans.passOnce", "plans.passAgain"],
  plus: ["plans.planMonthly", "plans.planEnds", "plans.planCancel"],
  pro: ["plans.planMonthly", "plans.planEnds", "plans.planCancel", "plans.planCheapest"]
} as const;

interface OfferCardProps {
  offer: LessonOffer;
  currency: Currency;
  plan: RunningPlan | null;
  validDays: number;
  canBuy: boolean;
  opening: PaymentStep | null;
  onBuy: (offer: OfferId) => void;
  onKeep: () => void;
}

function MinutesLine({ kind, minutes }: { kind: TeacherKind; minutes: number }) {
  const { t } = useTranslation();
  return (
    <div className="flex items-center gap-3">
      <TeacherFaces kind={kind} size="h-11 w-10" />
      <p className="m-0 min-w-0 text-[0.92rem] leading-snug text-[oklch(0.42_0.02_277)]">
        <span className="font-display text-[1.15rem] font-black tabular-nums text-night">
          {kind === "drawn" ? `${t("plans.or")} ` : null}
          {minutes} {t("plans.unit", { count: minutes })}
        </span>{" "}
        <span className="block">{t(kind === "video" ? "plans.withVideo" : "plans.withDrawn")}</span>
      </p>
    </div>
  );
}

export function OfferCard({ offer, currency, plan, validDays, canBuy, opening, onBuy, onKeep }: OfferCardProps) {
  const { t } = useTranslation();
  const language = useAppLanguage();
  const name = offer.id === "pass" ? t("plans.passName") : offer.name;
  const isCurrent = plan?.plan === offer.id;
  const changesPlan = plan !== null && offer.monthly && !isCurrent;
  const busy = opening === offer.id || (isCurrent && opening === "manage");

  const buttonWords = () => {
    if (isCurrent) return t(plan.ending ? "plans.keep" : "plans.current");
    return offer.id === "pass" ? t("plans.getPass") : t("plans.choose", { name });
  };

  return (
    <article className={cx(offerCard, isCurrent && offerCardCurrent)} aria-label={name}>
      <h4 className="m-0 font-display text-[1.3rem] font-black text-night">{name}</h4>
      <p className="m-0 mt-0.5 text-[0.92rem] text-[oklch(0.42_0.02_277)]">{t(FOR_WHOM[offer.id])}</p>
      <p className="m-0 mt-4 flex flex-wrap items-baseline gap-x-2">
        <span className={offerPrice}>{priceLabel(offer, currency, language)}</span>
        <span className="text-[0.95rem] font-semibold text-[oklch(0.42_0.02_277)]">
          {t(offer.monthly ? "plans.monthly" : "plans.once")}
        </span>
      </p>
      <div className={offerMinutes}>
        <MinutesLine kind="video" minutes={offer.videoMinutes} />
        <MinutesLine kind="drawn" minutes={offer.drawnMinutes} />
      </div>
      <ul className="m-0 mb-5 grid list-none gap-2 p-0">
        {POINTS[offer.id].map((point) => (
          <li key={point} className={offerPoint}>
            <Check size={17} className="mt-0.5 shrink-0 text-accent" aria-hidden />
            {t(point, { months: Math.round(validDays / DAYS_PER_MONTH) })}
          </li>
        ))}
      </ul>
      <div className="mt-auto">
        {changesPlan ? (
          <p className="m-0 mb-3 text-[0.84rem] leading-snug text-[oklch(0.42_0.02_277)]">{t("plans.switchNote")}</p>
        ) : null}
        <button
          type="button"
          className={cx(isCurrent && !plan.ending ? ui.gameGhost : ui.gameSun, "w-full disabled:cursor-default")}
          disabled={!canBuy || opening !== null || (isCurrent && !plan.ending)}
          onClick={() => (isCurrent ? onKeep() : onBuy(offer.id))}
        >
          {busy ? <Loader2 size={17} className={ui.spin} aria-hidden /> : null}
          {busy ? t("plans.opening") : buttonWords()}
        </button>
      </div>
    </article>
  );
}
