import assert from "node:assert/strict";
import { test } from "node:test";
import type { OutlineEntry } from "@/lib/documentOutline";
import {
  chapterIndexes,
  firstChapterToTeach,
  pageSpan,
  partFrom,
  placeAfterPart,
  placeAfterRoute,
  placeAt,
  placeOfEntry,
  routeAround,
  routeOfEntry,
  withBookmark
} from "@/lib/lessonRoute";

const PAGES = 40;

const book: OutlineEntry[] = [
  { title: "Rivers", page: 3, level: 1 },
  { title: "Where rivers begin", page: 3, level: 2 },
  { title: "Meanders", page: 9, level: 2 },
  { title: "Oxbow lakes", page: 11, level: 3 },
  { title: "Tides", page: 20, level: 1 },
  { title: "Spring tides", page: 22, level: 2 },
  { title: "Bridges", page: 31, level: 1 }
];

const rivers = { title: "Rivers", firstPage: 3, lastPage: 19 };
const tides = { title: "Tides", firstPage: 20, lastPage: 30 };
const bridges = { title: "Bridges", firstPage: 31, lastPage: 40 };

test("the chapters are the top lines of the contents", () => {
  assert.deepEqual(chapterIndexes(book), [0, 4, 6]);
});

test("a book title above the chapters does not hide them", () => {
  const titled: OutlineEntry[] = [
    { title: "The River Book", page: 1, level: 1 },
    { title: "Rivers", page: 3, level: 2 },
    { title: "Tides", page: 20, level: 2 }
  ];
  assert.deepEqual(chapterIndexes(titled), [0, 1, 2]);
  assert.equal(routeAround(titled, 25, PAGES).title, "Tides");
});

test("the lesson is offered from the first real chapter, not the title page or the contents", () => {
  const withFrontMatter: OutlineEntry[] = [
    { title: "Cover", page: 1, level: 1 },
    { title: "Title Page", page: 2, level: 1 },
    { title: "Table of Contents", page: 4, level: 1 },
    { title: "Covering the ground", page: 9, level: 1 },
    { title: "Rivers", page: 20, level: 1 }
  ];
  assert.equal(firstChapterToTeach(withFrontMatter), 3);
  assert.equal(firstChapterToTeach(book), 0);
  assert.equal(firstChapterToTeach([{ title: "目次", page: 2, level: 1 }, { title: "川", page: 5, level: 1 }]), 1);
  assert.equal(firstChapterToTeach([{ title: "Contents", page: 2, level: 1 }]), 0);
  assert.equal(firstChapterToTeach([]), -1);
});

test("a chapter runs from its first page to the page before the next chapter", () => {
  assert.deepEqual(routeOfEntry(book, 0, PAGES), rivers);
  assert.deepEqual(routeOfEntry(book, 6, PAGES), bridges);
});

test("a page belongs to the chapter that holds it", () => {
  assert.deepEqual(routeAround(book, 25, PAGES), tides);
  assert.deepEqual(routeAround(book, 1, PAGES), { title: "", firstPage: 1, lastPage: 2 });
});

test("a book without contents is one long run", () => {
  assert.deepEqual(routeAround([], 7, PAGES), { title: "", firstPage: 1, lastPage: PAGES });
  assert.deepEqual(placeAt([], 50, PAGES), { route: { title: "", firstPage: 1, lastPage: PAGES }, page: PAGES });
});

test("a part is a few pages and never leaves the chapter", () => {
  assert.deepEqual(partFrom(rivers, 3), [3, 4, 5, 6, 7]);
  assert.deepEqual(partFrom(rivers, 18), [18, 19]);
  assert.deepEqual(partFrom(rivers, 50), [19]);
  assert.deepEqual(partFrom(rivers, 1), [3, 4, 5, 6, 7]);
});

test("after a part comes the next page of the same chapter, until it ends", () => {
  assert.deepEqual(placeAfterPart(rivers, [3, 4, 5, 6, 7]), { route: rivers, page: 8 });
  assert.equal(placeAfterPart(rivers, [18, 19]), null);
});

test("after a chapter comes the next one, and nothing after the last", () => {
  assert.deepEqual(placeAfterRoute(book, rivers, PAGES), { route: tides, page: 20 });
  assert.equal(placeAfterRoute(book, bridges, PAGES), null);
});

test("a page number lands inside the book", () => {
  assert.deepEqual(placeAt(book, 12, PAGES), { route: rivers, page: 12 });
  assert.equal(placeAt(book, 0, PAGES).page, 1);
  assert.deepEqual(placeAt(book, 99, PAGES), { route: bridges, page: PAGES });
});

test("a picked chapter starts at its first page, a picked section inside its chapter", () => {
  assert.deepEqual(placeOfEntry(book, 4, PAGES), { route: tides, page: 20 });
  assert.deepEqual(placeOfEntry(book, 2, PAGES), { route: rivers, page: 9 });
});

test("pages are named for the teacher", () => {
  assert.equal(pageSpan([3, 4, 5]), "pages 3 to 5");
  assert.equal(pageSpan([7]), "page 7");
});

test("a bookmark is kept per book and the oldest are dropped", () => {
  assert.deepEqual(withBookmark({ rivers: 3 }, "rivers", 8), { rivers: 8 });
  const many = Array.from({ length: 45 }, (_, index) => `book-${index}`).reduce(
    (bookmarks, id, index) => withBookmark(bookmarks, id, index + 1),
    {} as Record<string, number>
  );
  assert.equal(Object.keys(many).length, 40);
  assert.equal(many["book-44"], 45);
  assert.equal(many["book-0"], undefined);
});
