import assert from "node:assert/strict";
import { test } from "node:test";
import { LESSON_REPLIES, QUESTION_REPLIES, asksForHelp } from "../src/lib/quickReplies";

test("asking to explain again or for an example counts as asking for help", () => {
  assert.equal(asksForHelp("quickReplies.again"), true);
  assert.equal(asksForHelp("quickReplies.example"), true);
});

test("continuing or not knowing is a plain reply", () => {
  assert.equal(asksForHelp("quickReplies.continue"), false);
  assert.equal(asksForHelp("quickReplies.unsure"), false);
  assert.equal(asksForHelp("quickReplies.dontKnow"), false);
});

test("a lesson offers four replies and a question three", () => {
  assert.equal(LESSON_REPLIES.length, 4);
  assert.equal(QUESTION_REPLIES.length, 3);
});
