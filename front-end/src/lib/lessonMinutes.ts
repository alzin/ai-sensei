import type { Currency, LessonAccount, LessonOffer } from "@/services/billingApi";

const SECONDS_PER_MINUTE = 60;
const LESSON_NEEDS_SECONDS = 15;
const WRAP_UP_SECONDS = 45;
const BEAT_SECONDS = 20;
const SOONEST_BEAT_SECONDS = 1;
const AFTER_THE_END_SECONDS = 0.5;
const CENTS = 100;
const WIDE_YEN = "￥";

export interface RunningMinutes {
  secondsLeft: number;
  asOf: number;
}

export type TimeLeft = { unit: "minutes"; count: number } | { unit: "seconds"; clock: string };

export function secondsLeftAt({ secondsLeft, asOf }: RunningMinutes, now: number): number {
  return Math.max(0, secondsLeft - Math.max(0, now - asOf) / 1000);
}

export function wholeMinutes(seconds: number): number {
  return Math.round(seconds / SECONDS_PER_MINUTE);
}

export function timeLeft(seconds: number): TimeLeft {
  if (seconds >= SECONDS_PER_MINUTE) return { unit: "minutes", count: wholeMinutes(seconds) };
  const shown = Math.min(SECONDS_PER_MINUTE - 1, Math.ceil(seconds));
  return { unit: "seconds", clock: `0:${String(shown).padStart(2, "0")}` };
}

export function nextBeatIn(secondsLeft: number): number {
  return Math.min(BEAT_SECONDS, Math.max(SOONEST_BEAT_SECONDS, secondsLeft + AFTER_THE_END_SECONDS));
}

export function wrapUpIn(secondsLeft: number): number | null {
  const wait = secondsLeft - WRAP_UP_SECONDS;
  return wait > 0 ? wait : null;
}

export function countsMinutes(account: LessonAccount | null): account is LessonAccount & { balance: object } {
  return account !== null && account.counted && !account.free && account.balance !== null;
}

export function outOfMinutes(account: LessonAccount | null): boolean {
  return countsMinutes(account) && account.balance.drawnSeconds < LESSON_NEEDS_SECONDS;
}

export function planName({ plan, offers }: Pick<LessonAccount, "plan" | "offers">): string {
  return offers.find(({ id }) => id === plan?.plan)?.name ?? "";
}

export function onFreeTrial(account: LessonAccount | null): boolean {
  if (!countsMinutes(account) || account.balance.trial !== "ready") return false;
  return account.balance.videoSeconds <= account.trialMinutes * SECONDS_PER_MINUTE;
}

export function shopCurrency(account: LessonAccount | null, language: string): Currency {
  return account?.plan?.currency ?? (language.startsWith("ja") ? "jpy" : "usd");
}

export function priceLabel(offer: Pick<LessonOffer, "amounts">, currency: Currency, language: string): string {
  const amount = currency === "jpy" ? offer.amounts.jpy : offer.amounts[currency] / CENTS;
  const style = language.startsWith("ar") ? "en" : language;
  return new Intl.NumberFormat(style, {
    style: "currency",
    currency: currency.toUpperCase(),
    currencyDisplay: "narrowSymbol"
  })
    .format(amount)
    .replace(WIDE_YEN, "¥");
}

export function dayLabel(date: string, language: string): string {
  return new Intl.DateTimeFormat(`${language}-u-nu-latn`, { dateStyle: "long" }).format(new Date(date));
}
