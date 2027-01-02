import { useCallback, useState } from "react";
import { rememberLessonAfterPayment } from "@/lib/lessonAfterPayment";
import { shopCurrency } from "@/lib/lessonMinutes";
import { openCheckout, openPurchases, type OfferId } from "@/services/billingApi";
import { useMinutesStore } from "@/store/minutesStore";
import { useAppLanguage } from "./useAppLanguage";

export type PaymentStep = OfferId | "manage";

interface Payment {
  opening: PaymentStep | null;
  failed: boolean;
  buy: (offer: OfferId, lessonToContinue?: string) => Promise<void>;
  manage: () => Promise<void>;
}

export function usePayment(): Payment {
  const language = useAppLanguage();
  const [opening, setOpening] = useState<PaymentStep | null>(null);
  const [failed, setFailed] = useState(false);

  const leaveFor = useCallback(async (step: PaymentStep, pageOf: () => Promise<string>) => {
    setOpening(step);
    setFailed(false);
    try {
      window.location.assign(await pageOf());
    } catch {
      setFailed(true);
      setOpening(null);
    }
  }, []);

  return {
    opening,
    failed,
    buy: (offer, lessonToContinue) => {
      if (lessonToContinue) rememberLessonAfterPayment(lessonToContinue);
      const currency = shopCurrency(useMinutesStore.getState().account, language);
      return leaveFor(offer, () => openCheckout(offer, currency, language));
    },
    manage: () => leaveFor("manage", () => openPurchases(language))
  };
}
