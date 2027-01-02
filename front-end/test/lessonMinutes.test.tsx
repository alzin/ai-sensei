import assert from "node:assert/strict";
import { test } from "node:test";
import {
  countsMinutes,
  dayLabel,
  nextBeatIn,
  onFreeTrial,
  outOfMinutes,
  priceLabel,
  secondsLeftAt,
  shopCurrency,
  timeLeft,
  wrapUpIn
} from "@/lib/lessonMinutes";
import type { LessonAccount, LessonBalance } from "@/services/billingApi";

const pass = { amounts: { usd: 999, jpy: 1480 } };

function account(changes: Partial<LessonAccount> = {}, balance: Partial<LessonBalance> = {}): LessonAccount {
  return {
    counted: true,
    free: false,
    balance: { videoSeconds: 300, drawnSeconds: 480, trial: "ready", ...balance },
    plan: null,
    offers: [],
    canBuy: true,
    trialMinutes: 5,
    passValidDays: 150,
    ...changes
  };
}

test("the time left runs down between two answers of the server and stops at zero", () => {
  const running = { secondsLeft: 30, asOf: 10_000 };
  assert.equal(secondsLeftAt(running, 10_000), 30);
  assert.equal(secondsLeftAt(running, 22_500), 17.5);
  assert.equal(secondsLeftAt(running, 99_000), 0);
  assert.equal(secondsLeftAt(running, 9_000), 30);
});

test("the time left reads as minutes, and as a clock in the last minute", () => {
  assert.deepEqual(timeLeft(2700), { unit: "minutes", count: 45 });
  assert.deepEqual(timeLeft(60), { unit: "minutes", count: 1 });
  assert.deepEqual(timeLeft(59.4), { unit: "seconds", clock: "0:59" });
  assert.deepEqual(timeLeft(8.2), { unit: "seconds", clock: "0:09" });
  assert.deepEqual(timeLeft(0), { unit: "seconds", clock: "0:00" });
});

test("the lesson reports every twenty seconds, and right after its last second", () => {
  assert.equal(nextBeatIn(900), 20);
  assert.equal(nextBeatIn(12), 12.5);
  assert.equal(nextBeatIn(0), 1);
});

test("the teacher is told to close 45 seconds before the end, unless there was never that much", () => {
  assert.equal(wrapUpIn(300), 255);
  assert.equal(wrapUpIn(45), null);
  assert.equal(wrapUpIn(20), null);
});

test("minutes only show for learners who are counted", () => {
  assert.equal(countsMinutes(null), false);
  assert.equal(countsMinutes(account()), true);
  assert.equal(countsMinutes(account({ free: true })), false);
  assert.equal(countsMinutes(account({ counted: false, balance: null })), false);
});

test("a learner is out of minutes when not even a short lesson fits", () => {
  assert.equal(outOfMinutes(account()), false);
  assert.equal(outOfMinutes(account({}, { videoSeconds: 9, drawnSeconds: 14.4 })), true);
  assert.equal(outOfMinutes(account({ free: true }, { videoSeconds: 0, drawnSeconds: 0 })), false);
  assert.equal(outOfMinutes(null), false);
});

test("only the untouched free minutes are called a free trial", () => {
  assert.equal(onFreeTrial(account()), true);
  assert.equal(onFreeTrial(account({}, { videoSeconds: 3000, drawnSeconds: 4800 })), false);
  assert.equal(onFreeTrial(account({}, { videoSeconds: 120, drawnSeconds: 192, trial: "used" })), false);
  assert.equal(onFreeTrial(null), false);
});

test("a running plan keeps its currency, otherwise the language decides", () => {
  const plan = { plan: "plus", currency: "usd", renewsAt: "2027-02-01T00:00:00.000Z", ending: false, paymentFailed: false } as const;
  assert.equal(shopCurrency(account(), "ja"), "jpy");
  assert.equal(shopCurrency(account(), "de"), "usd");
  assert.equal(shopCurrency(account({ plan }), "ja"), "usd");
});

test("prices read naturally in every language", () => {
  assert.equal(priceLabel(pass, "usd", "en"), "$9.99");
  assert.equal(priceLabel(pass, "jpy", "ja"), "¥1,480");
  assert.match(priceLabel(pass, "usd", "de"), /^9,99\s\$$/);
  assert.equal(priceLabel(pass, "usd", "ar"), "$9.99");
});

test("dates read naturally, with the same digits in Arabic", () => {
  assert.equal(dayLabel("2027-02-01T12:00:00.000Z", "en"), "February 1, 2027");
  assert.equal(dayLabel("2027-02-01T12:00:00.000Z", "ja"), "2027年2月1日");
  assert.match(dayLabel("2027-02-01T12:00:00.000Z", "ar"), /2027/);
});
