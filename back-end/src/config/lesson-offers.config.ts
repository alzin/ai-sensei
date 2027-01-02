export const TRIAL_VIDEO_MINUTES = 5;
export const PASS_VALID_DAYS = 150;
export const PLAN_RENEWAL_GRACE_HOURS = 24;
export const LESSON_START_NEEDS_SECONDS = 15;
export const LESSON_WATCH_SECONDS = 60;
export const LESSON_WATCH_SOONEST_SECONDS = 5;
export const SESSION_CLOSE_TIMEOUT_MS = 5000;
export const VIDEO_ROOM_SPARE_SECONDS = 120;

export const OFFER_IDS = ["pass", "plus", "pro"] as const;
export const CURRENCIES = ["usd", "jpy"] as const;

export type OfferId = (typeof OFFER_IDS)[number];
export type PlanId = Exclude<OfferId, "pass">;
export type Currency = (typeof CURRENCIES)[number];

export interface Offer {
  readonly id: OfferId;
  readonly name: string;
  readonly videoMinutes: number;
  readonly monthly: boolean;
  readonly amounts: Readonly<Record<Currency, number>>;
}

export const OFFERS: Readonly<Record<OfferId, Offer>> = Object.freeze({
  pass: { id: "pass", name: "Study pass", videoMinutes: 45, monthly: false, amounts: { usd: 999, jpy: 1480 } },
  plus: { id: "plus", name: "Plus", videoMinutes: 100, monthly: true, amounts: { usd: 1999, jpy: 2980 } },
  pro: { id: "pro", name: "Pro", videoMinutes: 220, monthly: true, amounts: { usd: 3999, jpy: 5980 } }
});
