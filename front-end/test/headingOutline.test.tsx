import assert from "node:assert/strict";
import { test } from "node:test";
import { headingsFromLines, type PageLine } from "@/lib/headingOutline";

const body = (text: string): PageLine => ({ text, size: 11 });
const filler = body("Water wears the bank away on the outside of each bend and drops silt on the inside.");

test("larger lines become the contents, ranked by size", () => {
  const pages: PageLine[][] = [
    [{ text: "Chapter 1: Rivers", size: 22 }, filler, { text: "Where rivers begin", size: 15 }, filler],
    [filler, { text: "Meanders", size: 15 }, filler],
    [{ text: "Chapter 2: Tides", size: 22 }, filler, { text: "Spring tides", size: 15 }, filler]
  ];
  assert.deepEqual(headingsFromLines(pages), [
    { title: "Chapter 1: Rivers", page: 1, level: 1 },
    { title: "Where rivers begin", page: 1, level: 2 },
    { title: "Meanders", page: 2, level: 2 },
    { title: "Chapter 2: Tides", page: 3, level: 1 },
    { title: "Spring tides", page: 3, level: 2 }
  ]);
});

test("a heading split over two lines is joined", () => {
  const pages: PageLine[][] = [
    [{ text: "Chapter 3 How Bridges", size: 20 }, { text: "Carry Their Load", size: 20 }, filler],
    [{ text: "Chapter 4 Erosion", size: 20 }, filler]
  ];
  assert.deepEqual(headingsFromLines(pages).map((entry) => entry.title), [
    "Chapter 3 How Bridges Carry Their Load",
    "Chapter 4 Erosion"
  ]);
});

test("a large title repeated on most pages is treated as a running header", () => {
  const pages: PageLine[][] = Array.from({ length: 6 }, (_, index) => [
    { text: "A Field Guide to Rivers", size: 14 },
    { text: `Part ${index + 1} of the journey`, size: 18 },
    filler,
    filler
  ]);
  const titles = headingsFromLines(pages).map((entry) => entry.title);
  assert.equal(titles.includes("A Field Guide to Rivers"), false);
  assert.equal(titles.length, 6);
});

test("a one-off cover title does not push every chapter down a level", () => {
  const pages: PageLine[][] = [
    [{ text: "The Book of Tides", size: 40 }],
    [{ text: "Chapter 1", size: 20 }, filler, filler],
    [{ text: "Chapter 2", size: 20 }, filler, filler]
  ];
  assert.deepEqual(headingsFromLines(pages).map((entry) => entry.level), [1, 1, 1]);
});

test("large numbers and pages with no text give no contents", () => {
  assert.deepEqual(headingsFromLines([[{ text: "42", size: 30 }, filler], [filler]]), []);
  assert.deepEqual(headingsFromLines([[], [], []]), []);
});
