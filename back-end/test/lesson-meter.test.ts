import assert from "node:assert/strict";
import { after, test } from "node:test";
import { LessonMeter, type LessonMeterParts } from "@/application/services/lesson-meter";
import { freeLearners } from "@/application/services/free-learners";
import type { LessonSession } from "@/domain/entities/lesson-allowance";
import { ConflictError, MinutesFinishedError } from "@/domain/errors/app-error";
import { unitsForVideoMinutes } from "@/domain/logic/lesson-allowance";
import type { LessonWatch } from "@/domain/services/lesson-watch-queue";
import { PostgresLessonAllowanceRepository } from "@/infrastructure/database/repositories/postgres-lesson-allowance.repository";
import { pgliteDatabase } from "./support/database";

const database = pgliteDatabase();
after(() => database.close());
const allowances = new PostgresLessonAllowanceRepository(database);
const logger = { scope: () => logger, info: () => undefined, warn: () => undefined, error: () => undefined } as never;
const TRIAL_VIDEO_SECONDS = 300;
const TRIAL_DRAWN_SECONDS = 480;

let learners = 0;

function world(changes: Partial<LessonMeterParts> = {}) {
  const closed: LessonSession[] = [];
  const endedRooms: string[] = [];
  const watches: { watch: LessonWatch; delay: number }[] = [];
  const longest: (number | undefined)[] = [];
  let clock = Date.now();
  let calls = 0;
  const meter = new LessonMeter({
    allowances,
    closer: { close: async (session) => void closed.push({ line: session.line, sessionId: session.sessionId }) },
    rooms: {
      enabled: true,
      createSession: async () => ({ sessionToken: "" }),
      endSession: async (room) => void endedRooms.push(room)
    },
    watches: { enqueue: async (watch, delay) => void watches.push({ watch, delay }) },
    logger,
    trialsPerMonth: 1000,
    isFree: async () => false,
    now: () => new Date(clock),
    ...changes
  });
  learners += 1;
  const learner = `learner-${learners}`;
  return {
    meter,
    learner,
    closed,
    endedRooms,
    watches,
    longest,
    wait: (seconds: number) => {
      clock += seconds * 1000;
    },
    begin: (wantsVideo = false, continues?: string) =>
      meter.start(learner, { line: "live", wantsVideo, continues }, async () => ({ sessionId: `session-${(calls += 1)}` })),
    room: (name: string) =>
      meter.openRoom(learner, async (seconds) => {
        longest.push(seconds);
        return { room: { sessionId: name, url: "", token: "", avatarIdentity: "" } };
      })
  };
}

test("a new learner gets the trial once, counted for both kinds of teacher", async () => {
  const { meter, learner, begin, wait } = world();
  assert.deepEqual(await meter.balance(learner), {
    videoSeconds: TRIAL_VIDEO_SECONDS,
    drawnSeconds: TRIAL_DRAWN_SECONDS,
    trial: "ready"
  });
  const { counted } = await begin();
  assert.equal(counted!.secondsLeft, TRIAL_DRAWN_SECONDS);
  wait(20);
  assert.deepEqual(await meter.beat(learner, counted!.lessonId), { state: "running", secondsLeft: 460 });
  await meter.finish(learner, counted!.lessonId);
  assert.equal((await meter.balance(learner)).trial, "used");
  assert.equal((await begin()).counted!.secondsLeft, 460);
});

test("the server ends the lesson and the video when the minutes are finished", async () => {
  const { meter, learner, begin, room, wait, closed, endedRooms, longest } = world();
  await room("room-1");
  const { counted } = await begin(true);
  assert.equal(counted!.secondsLeft, TRIAL_VIDEO_SECONDS);
  assert.deepEqual(longest, [TRIAL_VIDEO_SECONDS + 120]);
  let beat = { state: "running", secondsLeft: 0 };
  for (let sent = 0; sent < 15; sent += 1) {
    wait(20);
    beat = await meter.beat(learner, counted!.lessonId);
  }
  assert.deepEqual(beat, { state: "finished", secondsLeft: 0 });
  assert.deepEqual(closed, [{ line: "live", sessionId: "session-1" }]);
  assert.deepEqual(endedRooms, ["room-1"]);
  await assert.rejects(begin(), MinutesFinishedError);
  await assert.rejects(room("room-2"), MinutesFinishedError);
  await assert.rejects(meter.needMinutes(learner), MinutesFinishedError);
});

test("a browser that stops answering is closed by the watch and charged only a little", async () => {
  const { meter, learner, begin, wait, watches, closed } = world();
  const { counted } = await begin();
  const { lessonId } = counted!;
  assert.deepEqual(watches, [{ watch: { userId: learner, lessonId }, delay: 60 }]);
  wait(60);
  await meter.watch({ userId: learner, lessonId });
  assert.equal(watches.length, 2);
  assert.equal(closed.length, 0);
  wait(60);
  await meter.watch({ userId: learner, lessonId });
  assert.equal(watches.length, 2);
  assert.equal(closed.length, 1);
  assert.equal((await meter.balance(learner)).drawnSeconds, TRIAL_DRAWN_SECONDS - 75);
  assert.deepEqual(await meter.beat(learner, lessonId), { state: "over", secondsLeft: 0 });
});

test("a tampered browser that never beats still cannot pass its minutes", async () => {
  const { meter, learner, begin, wait, closed, watches } = world();
  const { counted } = await begin();
  for (let minute = 0; minute < 12 && closed.length === 0; minute += 1) {
    wait(60);
    await meter.watch(watches.at(-1)!.watch);
  }
  assert.equal(closed.length, 1);
  assert.equal((await meter.beat(learner, counted!.lessonId)).state, "over");
});

test("a lesson in a second window takes over and the first may not take it back", async () => {
  const { meter, learner, begin, closed } = world();
  const first = (await begin()).counted!;
  const second = (await begin()).counted!;
  assert.deepEqual(closed, [{ line: "live", sessionId: "session-1" }]);
  assert.equal((await meter.beat(learner, first.lessonId)).state, "elsewhere");
  assert.equal((await meter.beat(learner, second.lessonId)).state, "running");
  await assert.rejects(begin(false, first.lessonId), ConflictError);
  assert.ok((await begin(false, second.lessonId)).counted);
});

test("changing to a drawn teacher during the lesson makes the minutes last longer", async () => {
  const { meter, learner, begin, room, wait } = world();
  await room("room-a");
  const { lessonId } = (await begin(true)).counted!;
  wait(60);
  await meter.roomEnded(learner, "another-room");
  assert.equal((await meter.beat(learner, lessonId)).secondsLeft, 240);
  await meter.roomEnded(learner, "room-a");
  assert.equal((await meter.beat(learner, lessonId)).secondsLeft, 384);
});

test("a lesson with a drawn teacher releases a video room left open", async () => {
  const { begin, room, endedRooms } = world();
  await room("left-open");
  assert.equal((await begin(false)).counted!.secondsLeft, TRIAL_DRAWN_SECONDS);
  assert.deepEqual(endedRooms, ["left-open"]);
});

test("trials stop for the month once the limit is reached", async () => {
  const { meter, learner, begin } = world({ trialsPerMonth: 0 });
  assert.deepEqual(await meter.balance(learner), { videoSeconds: 0, drawnSeconds: 0, trial: "none-left" });
  await assert.rejects(begin(), MinutesFinishedError);
});

test("bought minutes are added once per payment", async () => {
  const { meter, learner, begin } = world({ trialsPerMonth: 0 });
  const pass = {
    userId: learner,
    source: "pass" as const,
    units: unitsForVideoMinutes(45),
    expiresAt: new Date(Date.now() + 86_400_000),
    reference: `checkout:${learner}`
  };
  assert.equal(await allowances.give(pass), true);
  assert.equal(await allowances.give(pass), false);
  assert.equal((await meter.balance(learner)).videoSeconds, 45 * 60);
  assert.equal((await begin()).counted!.secondsLeft, 72 * 60);
});

test("many beats at the same moment charge the time only once", async () => {
  const { meter, learner, begin, wait } = world();
  const { lessonId } = (await begin()).counted!;
  wait(30);
  await Promise.all(Array.from({ length: 8 }, () => meter.beat(learner, lessonId)));
  assert.equal((await meter.balance(learner)).drawnSeconds, TRIAL_DRAWN_SECONDS - 30);
});

test("with limits off nobody is counted and the database is not touched", async () => {
  const untouched = new Proxy({}, { get: () => assert.fail("the database was used") }) as never;
  const users = { findById: async () => assert.fail("the learner was looked up") } as never;
  const { meter, begin, room, watches } = world({ allowances: untouched, isFree: freeLearners(false, ["a@b.c"], users) });
  assert.equal((await begin(true)).counted, null);
  await room("free-room");
  await meter.needMinutes("anyone");
  await meter.roomEnded("anyone", "free-room");
  assert.equal(watches.length, 0);
});

test("chosen accounts are never counted", async () => {
  const users = { findById: async (id: string) => ({ email: id === "owner" ? "Owner@Example.com" : "x@y.z" }) } as never;
  const isFree = freeLearners(true, ["owner@example.com"], users);
  assert.equal(await isFree("owner"), true);
  assert.equal(await isFree("somebody"), false);
});

test("saying the lesson is over really hangs it up", async () => {
  const { meter, learner, begin, closed, wait } = world();
  const { counted, answer } = await begin();
  wait(30);
  await meter.finish(learner, "another-lesson");
  assert.equal(closed.length, 0);
  await meter.finish(learner, counted!.lessonId);
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(closed, [{ line: "live", sessionId: answer.sessionId }]);
  assert.equal((await meter.balance(learner)).drawnSeconds, TRIAL_DRAWN_SECONDS - 30);
});
