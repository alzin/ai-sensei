import assert from "node:assert/strict";
import { test } from "node:test";
import { runsNaturalConversation } from "../src/lib/lessonStyle";

test("a site without a style choice teaches in Natural conversation when it has it", () => {
  for (const lessonMode of ["live", "classic", "duplex"] as const) {
    assert.equal(runsNaturalConversation({ liveOnly: true, duplexAvailable: true, lessonMode }), true);
  }
});

test("a site without a style choice falls back to Live conversation when Natural is switched off", () => {
  assert.equal(runsNaturalConversation({ liveOnly: true, duplexAvailable: false, lessonMode: "duplex" }), false);
});

test("where learners choose, only the chosen style counts", () => {
  const site = { liveOnly: false, duplexAvailable: true };
  assert.equal(runsNaturalConversation({ ...site, lessonMode: "duplex" }), true);
  assert.equal(runsNaturalConversation({ ...site, lessonMode: "live" }), false);
  assert.equal(runsNaturalConversation({ ...site, lessonMode: "classic" }), false);
});
