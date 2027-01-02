import assert from "node:assert/strict";
import { test } from "node:test";
import { coverDesign, coverTitleSize, isPlainPage } from "@/lib/coverDesign";

function pageOf(whiteShare: number): number[] {
  return Array.from({ length: 100 }, (_, index) => (index < whiteShare * 100 ? [255, 255, 255, 255] : [20, 40, 90, 255])).flat();
}

test("a title about a known topic gets a drawing about it", () => {
  assert.equal(coverDesign("Home network security", "1").motif, "shield");
  assert.equal(coverDesign("German grammar for travellers", "1").motif, "letters");
  assert.equal(coverDesign("日本の歴史", "1").motif, "columns");
});

test("the same book always gets the same cover", () => {
  assert.deepEqual(coverDesign("My notes", "abc"), coverDesign("My notes", "abc"));
});

test("books without a known topic do not all look alike", () => {
  const looks = new Set(
    Array.from({ length: 24 }, (_, index) => JSON.stringify(coverDesign("My notes", `book-${index}`)))
  );
  assert.ok(looks.size > 8);
});

test("long words make the title smaller so they fit on the cover", () => {
  assert.ok(coverTitleSize("Donaudampfschifffahrt") < coverTitleSize("Rivers"));
});

test("a page that is almost all white is not used as a cover", () => {
  assert.equal(isPlainPage(pageOf(0.95)), true);
  assert.equal(isPlainPage(pageOf(0.5)), false);
});
