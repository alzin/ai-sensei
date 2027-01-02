import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { COUNTED_LESSON_REST_AFTER_PAUSE_MS, LESSON_REST_AFTER_PAUSE_MS } from "@/lib/constants";
import { cancelLessonRest, restLessonIfPauseLasts } from "@/store/lessonRest";

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));

afterEach(() => {
  cancelLessonRest();
  mock.timers.reset();
});

test("a lesson left paused is put to rest once, after the wait", () => {
  let rested = 0;
  restLessonIfPauseLasts(() => (rested += 1));
  mock.timers.tick(LESSON_REST_AFTER_PAUSE_MS - 1);
  assert.equal(rested, 0);
  mock.timers.tick(1);
  assert.equal(rested, 1);
  mock.timers.tick(LESSON_REST_AFTER_PAUSE_MS * 3);
  assert.equal(rested, 1);
});

test("a lesson that uses minutes is put to rest sooner", () => {
  let rested = 0;
  restLessonIfPauseLasts(() => (rested += 1), true);
  mock.timers.tick(COUNTED_LESSON_REST_AFTER_PAUSE_MS - 1);
  assert.equal(rested, 0);
  mock.timers.tick(1);
  assert.equal(rested, 1);
});

test("a lesson resumed in time is never put to rest", () => {
  let rested = 0;
  restLessonIfPauseLasts(() => (rested += 1));
  mock.timers.tick(LESSON_REST_AFTER_PAUSE_MS - 1);
  cancelLessonRest();
  mock.timers.tick(LESSON_REST_AFTER_PAUSE_MS);
  assert.equal(rested, 0);
});

test("pausing again starts the wait afresh", () => {
  let rested = 0;
  restLessonIfPauseLasts(() => (rested += 1));
  mock.timers.tick(LESSON_REST_AFTER_PAUSE_MS - 1);
  restLessonIfPauseLasts(() => (rested += 1));
  mock.timers.tick(LESSON_REST_AFTER_PAUSE_MS - 1);
  assert.equal(rested, 0);
  mock.timers.tick(1);
  assert.equal(rested, 1);
});
