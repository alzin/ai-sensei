import assert from "node:assert/strict";
import { test } from "node:test";
import { videoTeacherChosen, videoTeacherOffered } from "@/lib/teacherVideo";

const liveOnlySite = {
  videoTeacherAvailable: true,
  liveAvailable: true,
  liveOnly: true,
  lessonMode: "classic"
} as const;

test("the video teacher is offered when the lesson will run live", () => {
  assert.equal(videoTeacherOffered(liveOnlySite, true), true);
  assert.equal(
    videoTeacherOffered({ ...liveOnlySite, liveOnly: false, lessonMode: "live" }, true),
    true
  );
});

test("the video teacher is not offered for a turn-by-turn lesson", () => {
  assert.equal(videoTeacherOffered({ ...liveOnlySite, liveOnly: false }, true), false);
});

test("the video teacher is not offered when the site or the browser cannot run it", () => {
  assert.equal(videoTeacherOffered({ ...liveOnlySite, videoTeacherAvailable: false }, true), false);
  assert.equal(videoTeacherOffered({ ...liveOnlySite, liveAvailable: false }, true), false);
  assert.equal(videoTeacherOffered(liveOnlySite, false), false);
});

test("a saved video choice is ignored once the site switches the video teacher off", () => {
  const saved = { teacherLook: "human", teacherOnVideo: true } as const;
  assert.equal(videoTeacherChosen({ ...saved, videoTeacherAvailable: true }), true);
  assert.equal(videoTeacherChosen({ ...saved, videoTeacherAvailable: false }), false);
});

test("the cartoon teacher never runs on video", () => {
  assert.equal(
    videoTeacherChosen({ teacherLook: "classic", teacherOnVideo: true, videoTeacherAvailable: true }),
    false
  );
});
