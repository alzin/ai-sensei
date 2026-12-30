import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ancestorIndexes,
  currentEntryIndex,
  matchingIndexes,
  sectionIndexForPages,
  sectionLastPage,
  sectionPages,
  visibleIndexes,
  type OutlineEntry
} from "@/lib/documentOutline";

const book: OutlineEntry[] = [
  { title: "Rivers", page: 3, level: 1 },
  { title: "Where rivers begin", page: 3, level: 2 },
  { title: "Meanders", page: 9, level: 2 },
  { title: "Oxbow lakes", page: 11, level: 3 },
  { title: "Tides", page: 20, level: 1 },
  { title: "Spring tides", page: 22, level: 2 },
  { title: "Bridges", page: 31, level: 1 }
];

test("a section's lesson pages start at its first page and stop at the lesson limit", () => {
  assert.deepEqual(sectionPages(book, 0, 40), [3, 4, 5, 6, 7]);
});

test("a short section gives only its own pages", () => {
  assert.deepEqual(sectionPages(book, 3, 40), [11, 12, 13, 14, 15]);
  assert.deepEqual(sectionPages(book, 5, 40), [22, 23, 24, 25, 26]);
  assert.deepEqual(sectionPages(book, 2, 40, 20), [9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19]);
});

test("a section that shares its page with the next one keeps that single page", () => {
  const shared: OutlineEntry[] = [
    { title: "Erosion", page: 5, level: 1 },
    { title: "Deposition", page: 5, level: 1 },
    { title: "Deltas", page: 8, level: 1 }
  ];
  assert.deepEqual(sectionPages(shared, 0, 12), [5]);
  assert.equal(sectionLastPage(shared, 1, 12), 7);
});

test("picked pages are traced back to the section they came from, not a subsection on the same page", () => {
  assert.equal(sectionIndexForPages(book, [3, 4, 5, 6, 7], 40), 0);
  assert.equal(sectionIndexForPages(book, [20, 21, 22, 23, 24], 40), 4);
  assert.equal(sectionIndexForPages(book, [4, 5], 40), -1);
  assert.equal(sectionIndexForPages(book, [], 40), -1);
});

test("the last section runs to the end of the document", () => {
  assert.equal(sectionLastPage(book, 6, 40), 40);
  assert.deepEqual(sectionPages(book, 6, 33), [31, 32, 33]);
});

test("the current section is the deepest one that has started by the page on screen", () => {
  assert.equal(currentEntryIndex(book, 1), -1);
  assert.equal(currentEntryIndex(book, 3), 1);
  assert.equal(currentEntryIndex(book, 12), 3);
  assert.equal(currentEntryIndex(book, 21), 4);
  assert.equal(currentEntryIndex(book, 40), 6);
});

test("closed chapters hide their sections and open ones show them", () => {
  assert.deepEqual(visibleIndexes(book, new Set()), [0, 4, 6]);
  assert.deepEqual(visibleIndexes(book, new Set([0])), [0, 1, 2, 4, 6]);
  assert.deepEqual(visibleIndexes(book, new Set([0, 2, 4])), [0, 1, 2, 3, 4, 5, 6]);
});

test("the chapters above a section are found so it can be shown open", () => {
  assert.deepEqual(ancestorIndexes(book, 3), [2, 0]);
  assert.deepEqual(ancestorIndexes(book, 4), []);
});

test("search finds titles whatever the letter case", () => {
  assert.deepEqual(matchingIndexes(book, "TIDES"), [4, 5]);
  assert.deepEqual(matchingIndexes(book, "   "), []);
  assert.deepEqual(matchingIndexes(book, "volcano"), []);
});
