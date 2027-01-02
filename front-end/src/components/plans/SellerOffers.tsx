import { useTranslation } from "react-i18next";
import { useAppLanguage } from "@/hooks/minutes/useAppLanguage";
import { priceLabel } from "@/lib/lessonMinutes";
import { OFFERS_ON_SALE } from "@/lib/sellerFacts";
import type { Currency, OfferId } from "@/services/billingApi";

const LEFT_TO_RIGHT = "\u2066";
const END_OF_DIRECTION = "\u2069";
const PLAN_NAMES: Record<Exclude<OfferId, "pass">, string> = { plus: "Plus", pro: "Pro" };

export function SellerOffers() {
  const { t } = useTranslation();
  const language = useAppLanguage();
  const priceIn = (offer: (typeof OFFERS_ON_SALE)[number], currency: Currency) =>
    `${LEFT_TO_RIGHT}${priceLabel(offer, currency, language)}${END_OF_DIRECTION}`;
  const currencies: Currency[] = language.startsWith("ja") ? ["jpy", "usd"] : ["usd", "jpy"];

  return (
    <ul className="m-0 grid list-none gap-3 p-0">
      {OFFERS_ON_SALE.map((offer) => (
        <li key={offer.id}>
          <bdi className="font-bold text-night">
            {offer.id === "pass" ? t("plans.passName") : PLAN_NAMES[offer.id]}
          </bdi>{" "}
          <span className="tabular-nums">
            {t(offer.monthly ? "seller.priceMonthly" : "seller.priceOnce", {
              price: priceIn(offer, currencies[0]),
              otherPrice: priceIn(offer, currencies[1])
            })}
          </span>
          <span className="block text-[0.94rem] text-[oklch(0.42_0.02_277)]">
            {t("seller.offerMinutes", { video: offer.videoMinutes, drawn: offer.drawnMinutes })}
          </span>
        </li>
      ))}
    </ul>
  );
}
