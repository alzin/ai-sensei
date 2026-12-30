import assert from "node:assert/strict";
import { test } from "node:test";
import { calibrateWordSeconds, takeSentences } from "@/services/live/LiveCaptionPacer";

test("finished sentences are taken and the unfinished tail is kept", () => {
  const { sentences, rest } = takeSentences("Water rises as vapour. It cools! And then it");
  assert.deepEqual(sentences, ["Water rises as vapour.", "It cools!"]);
  assert.equal(rest, "And then it");
});

test("text with no sentence end yet stays in the buffer", () => {
  const { sentences, rest } = takeSentences("Heat from the sun");
  assert.deepEqual(sentences, []);
  assert.equal(rest, "Heat from the sun");
});

test("Japanese and Arabic sentence ends are recognised", () => {
  assert.deepEqual(takeSentences("水は蒸発します。次に").sentences, ["水は蒸発します。"]);
  assert.deepEqual(takeSentences("هل فهمت؟ نعم").sentences, ["هل فهمت؟"]);
});

test("a closing quote stays with its sentence", () => {
  const { sentences, rest } = takeSentences('She said "stop." Then');
  assert.deepEqual(sentences, ['She said "stop."']);
  assert.equal(rest, "Then");
});

test("caption pace moves toward the measured speaking pace", () => {
  const next = calibrateWordSeconds(0.34, 10_000, 20);
  assert.ok(next > 0.34 && next < 0.5);
});

test("caption pace ignores short turns and implausible measurements", () => {
  assert.equal(calibrateWordSeconds(0.34, 900, 3), 0.34);
  assert.equal(calibrateWordSeconds(0.34, 60_000, 10), 0.34);
  assert.equal(calibrateWordSeconds(0.34, 100, 40), 0.34);
});
