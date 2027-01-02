import { api, extractErrorMessage } from "@/services/apiBase";

export type OfferId = "pass" | "plus" | "pro";
export type Currency = "usd" | "jpy";
export type TrialState = "ready" | "used" | "none-left";

export interface LessonBalance {
  videoSeconds: number;
  drawnSeconds: number;
  trial: TrialState;
}

export interface RunningPlan {
  plan: Exclude<OfferId, "pass">;
  currency: Currency;
  renewsAt: string;
  ending: boolean;
  paymentFailed: boolean;
}

export interface LessonOffer {
  id: OfferId;
  name: string;
  videoMinutes: number;
  drawnMinutes: number;
  monthly: boolean;
  amounts: Record<Currency, number>;
}

export interface LessonAccount {
  counted: boolean;
  free: boolean;
  balance: LessonBalance | null;
  plan: RunningPlan | null;
  offers: LessonOffer[];
  canBuy: boolean;
  trialMinutes: number;
  passValidDays: number;
}

export interface ConfirmedPurchase extends LessonAccount {
  paidOffer: OfferId | null;
}

async function asked<T>(request: Promise<{ data: T }>, fallback: string): Promise<T> {
  try {
    return (await request).data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, fallback), { cause: error });
  }
}

export function fetchLessonAccount(): Promise<LessonAccount> {
  return asked(api.get<LessonAccount>("/api/billing/account"), "Your minutes could not be loaded.");
}

export function refreshLessonAccount(): Promise<LessonAccount> {
  return asked(api.post<LessonAccount>("/api/billing/refresh"), "Your plan could not be loaded.");
}

export function confirmPurchase(checkoutId: string): Promise<ConfirmedPurchase> {
  return asked(
    api.post<ConfirmedPurchase>("/api/billing/confirm", { checkoutId }),
    "Your payment could not be checked yet."
  );
}

export async function openCheckout(offer: OfferId, currency: Currency, language: string): Promise<string> {
  const { url } = await asked(
    api.post<{ url: string }>("/api/billing/checkout", { offer, currency, language }),
    "The payment page could not be opened."
  );
  return url;
}

export async function openPurchases(language: string): Promise<string> {
  const { url } = await asked(
    api.post<{ url: string }>("/api/billing/manage", { language }),
    "Your purchases could not be opened."
  );
  return url;
}
