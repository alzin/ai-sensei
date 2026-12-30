import assert from "node:assert/strict";
import { test } from "node:test";
import {
  lastWords,
  lessonSoFar,
  pagesChangedPrompt,
  reconnectedPrompt,
  settingsChangedPrompt
} from "@/lib/liveRestartPrompt";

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

const TIDE_LESSON = [
  { role: "user", content: "START THE LESSON", hidden: true },
  { role: "assistant", content: "Tides rise twice a day." },
  { role: "user", content: "Why twice?" },
  { role: "assistant", content: "Because the sea bulges on both sides of the" }
];

test("a reconnecting teacher is told the last words on both sides", () => {
  assert.deepEqual(lessonSoFar(TIDE_LESSON), {
    teacherSaid: "Because the sea bulges on both sides of the",
    learnerSaid: "Why twice?"
  });
});

test("hidden prompts and old questions are not passed on as the learner's last words", () => {
  const afterMore = [...TIDE_LESSON, { role: "assistant", content: "And the moon pulls the water." }];
  assert.equal(lessonSoFar(afterMore).learnerSaid, "");
  assert.equal(lessonSoFar(TIDE_LESSON.slice(0, 2)).learnerSaid, "");
  assert.deepEqual(lessonSoFar([]), { teacherSaid: "", learnerSaid: "" });
});

test("only the end of a long explanation is kept", () => {
  assert.equal(lastWords("the river runs down to the wide sea", 3), "… the wide sea");
  assert.equal(lastWords("  the  river ", 3), "the river");
});

test("after a cut-off the teacher starts that explanation again in other words", () => {
  const prompt = reconnectedPrompt({
    ...lessonSoFar(TIDE_LESSON),
    pages: [3, 2],
    onBoard: ["", "How tides form", "High and low water"],
    stoppedMidAnswer: true
  });
  assert.match(prompt, /without a greeting/);
  assert.match(prompt, /covers pages 2, 3\./);
  assert.match(prompt, /do not draw these again: "How tides form", "High and low water"\./);
  assert.match(prompt, /My last words to you were: "Why twice\?"/);
  assert.match(prompt, /in different, simpler words\.$/);
});

test("after a plain drop the teacher carries on, and an empty board is not mentioned", () => {
  const prompt = reconnectedPrompt({
    teacherSaid: "Tides rise twice a day.",
    learnerSaid: "",
    pages: [2],
    onBoard: [],
    stoppedMidAnswer: false
  });
  assert.doesNotMatch(prompt, /board/);
  assert.doesNotMatch(prompt, /My last words/);
  assert.match(prompt, /then carry on from there\.$/);
});
