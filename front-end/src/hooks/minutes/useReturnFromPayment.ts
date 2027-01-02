import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { confirmPurchase, refreshLessonAccount, type OfferId } from "@/services/billingApi";
import { useMinutesStore } from "@/store/minutesStore";

export type PaymentReturn =
  | { state: "none" | "checking" | "waiting" }
  | { state: "paid"; offer: OfferId };

export function useReturnFromPayment(): PaymentReturn {
  const [search, setSearch] = useSearchParams();
  const [result, setResult] = useState<PaymentReturn>({ state: "none" });
  const handled = useRef(false);
  const paid = search.get("paid");
  const managed = search.has("managed");

  useEffect(() => {
    if (handled.current || (!paid && !managed)) return;
    handled.current = true;
    const { setAccount, loadAccount } = useMinutesStore.getState();
    const settle = async () => {
      if (!paid) {
        setAccount(await refreshLessonAccount());
        setSearch({}, { replace: true });
        return;
      }
      setResult({ state: "checking" });
      const { paidOffer, ...account } = await confirmPurchase(paid);
      setAccount(account);
      setResult(paidOffer ? { state: "paid", offer: paidOffer } : { state: "waiting" });
      if (paidOffer) setSearch({}, { replace: true });
    };
    settle().catch(() => {
      if (paid) setResult({ state: "waiting" });
      void loadAccount();
    });
  }, [paid, managed, setSearch]);

  return result;
}
