import assert from "node:assert/strict";
import { test } from "node:test";
import type { LessonAllowance, LessonGrant } from "@/domain/entities/lesson-allowance";
import {
  charged,
  secondsLeft,
  secondsWorth,
  spend,
  unitsForVideoMinutes,
  unitsLeft,
  wentSilent
} from "@/domain/logic/lesson-allowance";

const now = new Date("2027-01-10T10:00:00Z");
const later = (seconds: number) => new Date(now.getTime() + seconds * 1000);

function grant(id: string, unitsLeftNow: number, expiresAt: Date | null = null): LessonGrant {
  return { id, source: "pass", unitsGiven: 9999, unitsLeft: unitsLeftNow, expiresAt, createdAt: now };
}

function lesson(units: number, videoRoom: string | null = null): LessonAllowance {
  return {
    grants: [grant("only", units)],
    videoRoom,
    clock: { lessonId: "a", line: "live", sessionId: "s", chargedUntil: now, seenAt: now }
  };
}

test("the same balance lasts 1.6 times longer with a drawn teacher", () => {
  const pass = unitsForVideoMinutes(45);
  assert.equal(secondsWorth(pass, "video") / 60, 45);
  assert.equal(secondsWorth(pass, "drawn") / 60, 72);
  assert.equal(secondsWorth(unitsForVideoMinutes(100), "drawn") / 60, 160);
  assert.equal(secondsWorth(unitsForVideoMinutes(220), "drawn") / 60, 352);
});

test("minutes that end soonest are spent first and minutes without an end last", () => {
  const spent = spend([grant("forever", 100), grant("late", 100, later(5000)), grant("soon", 100, later(50))], 150, now);
  assert.deepEqual(Object.fromEntries(spent.map(({ id, unitsLeft: left }) => [id, left])), {
    forever: 100,
    late: 50,
    soon: 0
  });
});

test("ended minutes neither count nor get spent", () => {
  const grants = [grant("ended", 100, later(-1)), grant("open", 40)];
  assert.equal(unitsLeft(grants, now), 40);
  assert.deepEqual(spend(grants, 60, now).map(({ unitsLeft: left }) => left), [100, 0]);
});

test("a lesson is charged by the clock at the rate of the teacher on screen", () => {
  assert.equal(charged(lesson(1000), later(20)).grants[0]!.unitsLeft, 900);
  assert.equal(charged(lesson(1000, "room"), later(20)).grants[0]!.unitsLeft, 840);
  assert.equal(secondsLeft(charged(lesson(1000, "room"), later(20)), later(20)), 105);
});

test("a browser that went silent is charged for the silence limit and no more", () => {
  const silent = lesson(10_000);
  assert.equal(wentSilent(silent, later(70)), false);
  assert.equal(wentSilent(silent, later(80)), true);
  assert.equal(charged(silent, later(3600)).grants[0]!.unitsLeft, 10_000 - 75 * 5);
});

test("nothing is charged while no lesson is running", () => {
  const idle = { ...lesson(500, "room"), clock: null };
  assert.equal(charged(idle, later(600)), idle);
});
