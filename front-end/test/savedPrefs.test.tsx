import assert from "node:assert/strict";
import { test } from "node:test";
import { PREFS_VERSION, upgradedPrefs } from "@/store/session/savedPrefs";

test("a saved choice to switch the teacher's questions off is dropped", () => {
  const saved = { teacherAsks: false, lessonMode: "live", teacherOnVideo: false };
  assert.deepEqual(upgradedPrefs(saved, 1), { lessonMode: "live", teacherOnVideo: false });
});

test("the oldest saved prefs get the video teacher unless the classic look was chosen", () => {
  assert.deepEqual(upgradedPrefs({ teacherLook: "hiro", teacherAsks: true }, 0), {
    teacherLook: "hiro",
    teacherOnVideo: true
  });
  assert.deepEqual(upgradedPrefs({ teacherLook: "classic", teacherAsks: false }, 0), { teacherLook: "classic" });
});

test("prefs saved by this version are left as they are", () => {
  const saved = { lessonMode: "duplex", brainModel: "a-model" };
  assert.equal(upgradedPrefs(saved, PREFS_VERSION), saved);
  assert.equal(upgradedPrefs(null, 0), null);
});
