import assert from "node:assert/strict";
import { test } from "node:test";
import { NO_PIECE, spokenPiece } from "../src/lib/board/spokenPiece";

test("the newest line of the newest drawing is the one being said", () => {
  assert.equal(spokenPiece(true, true, 3), 2);
});

test("nothing is marked while the teacher is quiet", () => {
  assert.equal(spokenPiece(true, false, 3), NO_PIECE);
});

test("an older drawing is never marked", () => {
  assert.equal(spokenPiece(false, true, 3), NO_PIECE);
});

test("nothing is marked before the first line is written", () => {
  assert.equal(spokenPiece(true, true, 0), NO_PIECE);
});
