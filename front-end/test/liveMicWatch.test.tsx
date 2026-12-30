import assert from "node:assert/strict";
import { test } from "node:test";
import {
  LiveMicWatch,
  MIC_SILENT_AFTER_MS,
  MIC_UNHEARD_AFTER_MS,
  type MicFinding
} from "../src/services/live/LiveMicWatch";

const STEP_MS = 250;
const SPEECH_LEVEL = 0.05;
const ROOM_NOISE_LEVEL = 0.0005;

function watchWithFindings() {
  const findings: MicFinding[] = [];
  const watch = new LiveMicWatch((finding) => findings.push(finding));
  const feed = (level: number, totalMs: number, listening = true) => {
    for (let elapsed = 0; elapsed < totalMs; elapsed += STEP_MS) {
      watch.read({ level, durationMs: STEP_MS }, listening);
    }
  };
  return { watch, findings, feed };
}

test("speech the teacher never reacts to is flagged once as unheard", () => {
  const { watch, findings, feed } = watchWithFindings();
  feed(SPEECH_LEVEL, MIC_UNHEARD_AFTER_MS + 2000);
  assert.deepEqual(findings, ["unheard"]);
  assert.equal(watch.summary().unheard, 1);
});

test("speech the teacher picks up is never flagged", () => {
  const { watch, findings, feed } = watchWithFindings();
  feed(SPEECH_LEVEL, 500);
  watch.serverSpeech(true);
  feed(SPEECH_LEVEL, 4000);
  watch.serverSpeech(false);
  watch.turnHeard();
  feed(ROOM_NOISE_LEVEL, 3000);
  assert.deepEqual(findings, []);
  assert.equal(watch.summary().heardTurns, 1);
  assert.equal(watch.summary().audibleSeconds, 5);
});

test("a short noise and a quiet room are not mistaken for unheard speech", () => {
  const { findings, feed } = watchWithFindings();
  feed(SPEECH_LEVEL, 500);
  feed(ROOM_NOISE_LEVEL, 6000);
  feed(SPEECH_LEVEL, 500);
  feed(ROOM_NOISE_LEVEL, 6000);
  assert.deepEqual(findings, []);
});

test("sound while the teacher talks or the mic is muted is ignored", () => {
  const { watch, findings, feed } = watchWithFindings();
  feed(SPEECH_LEVEL, 10000, false);
  assert.deepEqual(findings, []);
  assert.equal(watch.summary().listenedSeconds, 0);
});

test("a second unheard answer after a pause is flagged again", () => {
  const { watch, findings, feed } = watchWithFindings();
  feed(SPEECH_LEVEL, MIC_UNHEARD_AFTER_MS + 500);
  feed(ROOM_NOISE_LEVEL, 4000);
  feed(SPEECH_LEVEL, MIC_UNHEARD_AFTER_MS + 500);
  assert.deepEqual(findings, ["unheard", "unheard"]);
  assert.equal(watch.summary().unheard, 2);
});

test("a microphone that sends pure silence is flagged once", () => {
  const { watch, findings, feed } = watchWithFindings();
  feed(0, MIC_SILENT_AFTER_MS + 4000);
  assert.deepEqual(findings, ["silent"]);
  assert.equal(watch.summary().silentSeconds, 12);
});

test("the summary reports how loud the learner's speech was", () => {
  const { watch, feed } = watchWithFindings();
  feed(ROOM_NOISE_LEVEL, 2000);
  feed(0.02, 1000);
  const summary = watch.summary();
  assert.equal(summary.listenedSeconds, 3);
  assert.equal(summary.audibleSeconds, 1);
  assert.equal(summary.speechLevel, 0.02);
  assert.equal(summary.peakLevel, 0.02);
});
