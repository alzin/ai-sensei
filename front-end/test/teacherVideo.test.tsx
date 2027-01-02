import assert from "node:assert/strict";
import { test } from "node:test";
import {
  lessonTeacher,
  standsBeside,
  videoTeacherChosen,
  videoTeacherOffered,
  videoTeacherStage,
  videoTeacherWelcomes
} from "@/lib/teacherVideo";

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

const emiPicked = {
  ...liveOnlySite,
  teacherLook: "human",
  teacherOnVideo: true,
  teacherVideo: "off",
  callMode: false
} as const;

test("the video teacher goes to the lesson under her own name", () => {
  assert.equal(lessonTeacher(emiPicked), "video");
  assert.equal(lessonTeacher({ ...emiPicked, teacherOnVideo: false }), "human");
  assert.equal(lessonTeacher({ ...emiPicked, videoTeacherAvailable: false }), "human");
  assert.equal(lessonTeacher({ ...emiPicked, teacherLook: "classic" }), "classic");
});

test("the picked video teacher stays on screen between calls", () => {
  assert.equal(videoTeacherStage(emiPicked, true), "resting");
  assert.equal(videoTeacherStage({ ...emiPicked, teacherVideo: "starting" }, true), "joining");
  assert.equal(videoTeacherStage({ ...emiPicked, teacherVideo: "on", callMode: true }, true), "live");
});

test("a call whose video dropped shows the drawn teacher", () => {
  assert.equal(videoTeacherStage({ ...emiPicked, callMode: true }, true), "hidden");
});

test("another teacher, or a site without video, never shows the video teacher", () => {
  assert.equal(videoTeacherStage({ ...emiPicked, teacherOnVideo: false }, true), "hidden");
  assert.equal(videoTeacherStage({ ...emiPicked, videoTeacherAvailable: false }, true), "hidden");
  assert.equal(videoTeacherStage(emiPicked, false), "hidden");
});

test("the video teacher welcomes visitors only where she can teach", () => {
  assert.equal(videoTeacherWelcomes(liveOnlySite, true), true);
  assert.equal(videoTeacherWelcomes({ ...liveOnlySite, videoTeacherAvailable: false }, true), false);
  assert.equal(videoTeacherWelcomes({ ...liveOnlySite, liveAvailable: false }, true), false);
});

test("the portrait teacher stands beside the lesson only where there is room", () => {
  assert.equal(standsBeside("higgs", "live", true), true);
  assert.equal(standsBeside("higgs", "resting", true), true);
  assert.equal(standsBeside("higgs", "live", false), false);
  assert.equal(standsBeside("higgs", "hidden", true), false);
  assert.equal(standsBeside("simli", "live", true), false);
});
