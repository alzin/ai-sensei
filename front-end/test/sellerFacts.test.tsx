import assert from "node:assert/strict";
import { test } from "node:test";
import { OFFERS, PASS_VALID_DAYS as soldDays, TRIAL_VIDEO_MINUTES as givenMinutes } from "../../back-end/src/config/lesson-offers.config";
import { secondsWorth, unitsForVideoMinutes } from "../../back-end/src/domain/logic/lesson-allowance";
import { OFFERS_ON_SALE, PASS_VALID_DAYS, TRIAL_VIDEO_MINUTES } from "@/lib/sellerFacts";

test("the seller page shows the prices and minutes the shop really sells", () => {
  const sold = Object.values(OFFERS).map(({ id, videoMinutes, monthly, amounts }) => ({
    id,
    videoMinutes,
    drawnMinutes: secondsWorth(unitsForVideoMinutes(videoMinutes), "drawn") / 60,
    monthly,
    amounts: { ...amounts }
  }));
  assert.deepEqual(OFFERS_ON_SALE, sold);
});

test("the seller page states the real trial and pass length", () => {
  assert.equal(TRIAL_VIDEO_MINUTES, givenMinutes);
  assert.equal(PASS_VALID_DAYS, soldDays);
});
