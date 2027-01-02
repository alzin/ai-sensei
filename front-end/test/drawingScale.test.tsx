import assert from "node:assert/strict";
import { test } from "node:test";
import { drawingScale } from "../src/lib/board/drawingScale";

test("a drawing keeps its size when the board is no wider than it", () => {
  assert.equal(drawingScale(680, 680), 1);
  assert.equal(drawingScale(680, 420), 1);
});

test("a drawing grows with a wider board", () => {
  assert.equal(drawingScale(680, 850), 1.25);
});

test("a drawing stops growing at one and a half times its size", () => {
  assert.equal(drawingScale(680, 1400), 1.5);
});

test("a drawing with no width is left alone", () => {
  assert.equal(drawingScale(0, 900), 1);
});
