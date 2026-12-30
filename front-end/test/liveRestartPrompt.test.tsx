import assert from "node:assert/strict";
import { test } from "node:test";
import { pagesChangedPrompt, settingsChangedPrompt } from "@/lib/liveRestartPrompt";

test("after a page change the teacher is told which pages and where to begin", () => {
  const prompt = pagesChangedPrompt([51, 49, 50]);
  assert.match(prompt, /covers pages 49, 50, 51\./);
  assert.match(prompt, /Begin with page 49\.$/);
});

test("after a page change the teacher is told she already has the text", () => {
  const prompt = pagesChangedPrompt([7]);
  assert.match(prompt, /covers page 7\./);
  assert.match(prompt, /LESSON MATERIAL in your instructions/);
  assert.match(prompt, /do not ask me for it/);
});

test("after a settings change the teacher carries on from the page on screen", () => {
  assert.match(settingsChangedPrompt([2, 3, 4], 3), /Carry on from page 3\.$/);
});

test("after a settings change with no page on screen the teacher starts at the first page", () => {
  assert.match(settingsChangedPrompt([4, 2], null), /Carry on from page 2\.$/);
});
