import type { LessonOffer } from "@/services/billingApi";

export const SELLER = {
  name: "Nipporia（ニッポリア）",
  representative: "アルジンムハンマドガイス",
  phone: "070-8905-8857",
  phoneFromAbroad: "+81 70-8905-8857",
  email: "info@nipporia.com",
  updatedOn: "2027-01-02T12:00:00Z"
} as const;

export const TRIAL_VIDEO_MINUTES = 5;
export const PASS_VALID_DAYS = 150;

export const OFFERS_ON_SALE: readonly Omit<LessonOffer, "name">[] = [
  { id: "pass", videoMinutes: 45, drawnMinutes: 72, monthly: false, amounts: { usd: 999, jpy: 1480 } },
  { id: "plus", videoMinutes: 100, drawnMinutes: 160, monthly: true, amounts: { usd: 1999, jpy: 2980 } },
  { id: "pro", videoMinutes: 220, drawnMinutes: 352, monthly: true, amounts: { usd: 3999, jpy: 5980 } }
];
