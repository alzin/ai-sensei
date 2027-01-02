import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { LessonClock } from "@/lib/lessonClock";
import type { RunningMinutes } from "@/lib/lessonMinutes";
import type { LessonBeat } from "@/services/liveApi";

const LESSON = "11111111-2222-4333-8444-555555555555";
const LOST = null;
let asked: string[] = [];
let beats: (LessonBeat | null)[] = [];
let heard: string[] = [];
let shown: RunningMinutes | null = null;
let clock: LessonClock;
const leaving = new Set<() => void>();

Object.assign(globalThis, {
  window: {
    addEventListener: (_name: string, listener: () => void) => leaving.add(listener),
    removeEventListener: (_name: string, listener: () => void) => leaving.delete(listener)
  }
});

const handlers = {
  onRunningOut: () => heard.push("running out"),
  onFinished: () => heard.push("finished"),
  onElsewhere: () => heard.push("elsewhere")
};
const running = (secondsLeft: number): LessonBeat => ({ state: "running", secondsLeft });
const settle = async () => {
  for (let turn = 0; turn < 10; turn++) await Promise.resolve();
};
const pass = async (seconds: number) => {
  mock.timers.tick(seconds * 1000);
  await settle();
};

beforeEach(() => {
  mock.timers.enable({ apis: ["setTimeout", "Date"] });
  asked = [];
  beats = [];
  heard = [];
  shown = null;
  clock = new LessonClock({
    beat: async () => {
      asked.push("beat");
      return beats.shift() ?? null;
    },
    finish: async () => void asked.push("finish"),
    finishOnLeave: () => asked.push("finish on leave"),
    show: (minutes) => (shown = minutes),
    refreshAccount: () => asked.push("account")
  });
});
afterEach(() => {
  clock.finish();
  mock.timers.reset();
});

test("a lesson that is not counted keeps quiet", async () => {
  clock.begin(null, handlers);
  await pass(120);
  assert.equal(clock.lesson(), null);
  assert.deepEqual(asked, []);
  assert.equal(shown, null);
});

test("a counted lesson reports soon after the start and then every twenty seconds", async () => {
  beats = [running(297), running(277)];
  clock.begin({ lessonId: LESSON, secondsLeft: 300 }, handlers);
  assert.equal(shown!.secondsLeft, 300);
  await pass(3);
  assert.deepEqual(asked, ["beat"]);
  assert.equal(shown!.secondsLeft, 297);
  await pass(19);
  assert.deepEqual(asked, ["beat"]);
  await pass(1);
  assert.deepEqual(asked, ["beat", "beat"]);
});

test("a lost report is tried again after five seconds and the lesson goes on", async () => {
  beats = [LOST, running(290)];
  clock.begin({ lessonId: LESSON, secondsLeft: 300 }, handlers);
  await pass(3);
  assert.equal(clock.lesson(), LESSON);
  await pass(5);
  assert.deepEqual(asked, ["beat", "beat"]);
  assert.equal(shown!.secondsLeft, 290);
});

test("the teacher hears once that the minutes run out, and the lesson ends at zero", async () => {
  beats = [running(47), running(27), running(7), { state: "finished", secondsLeft: 0 }];
  clock.begin({ lessonId: LESSON, secondsLeft: 50 }, handlers);
  await pass(3);
  assert.deepEqual(heard, []);
  await pass(2);
  assert.deepEqual(heard, ["running out"]);
  await pass(18);
  await pass(20);
  await pass(7.5);
  assert.deepEqual(heard, ["running out", "finished"]);
  assert.equal(clock.lesson(), null);
  assert.equal(shown, null);
  await pass(60);
  assert.deepEqual(asked, ["beat", "beat", "beat", "beat", "account"]);
});

test("a lesson taken over by another window stops here", async () => {
  beats = [{ state: "elsewhere", secondsLeft: 100 }];
  clock.begin({ lessonId: LESSON, secondsLeft: 120 }, handlers);
  await pass(3);
  assert.deepEqual(heard, ["elsewhere"]);
  assert.equal(clock.lesson(), null);
});

test("an answer for a lesson that has ended meanwhile is ignored", async () => {
  beats = [{ state: "elsewhere", secondsLeft: 100 }];
  clock.begin({ lessonId: LESSON, secondsLeft: 120 }, handlers);
  mock.timers.tick(3000);
  clock.begin({ lessonId: LESSON.replace("1", "2"), secondsLeft: 110 }, handlers);
  await settle();
  assert.deepEqual(heard, []);
  assert.equal(shown!.secondsLeft, 110);
});

test("ending the lesson tells the server and refreshes the minutes", async () => {
  clock.begin({ lessonId: LESSON, secondsLeft: 300 }, handlers);
  clock.finish();
  await settle();
  await pass(60);
  assert.deepEqual(asked, ["finish", "account"]);
  assert.equal(shown, null);
});

test("closing the page tells the server too, and only during a lesson", () => {
  clock.begin({ lessonId: LESSON, secondsLeft: 300 }, handlers);
  for (const leave of leaving) leave();
  assert.deepEqual(asked, ["finish on leave"]);
  clock.finish();
  assert.equal(leaving.size, 0);
});
