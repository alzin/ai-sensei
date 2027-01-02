import assert from "node:assert/strict";
import { test } from "node:test";
import {
  bookToContinue,
  chapterNow,
  chapterSpans,
  countsByFilter,
  findInBooks,
  hasBeenHere,
  pagesFromBeginning,
  pagesFromEntry,
  shelvesOf,
  shortChapterTitle,
  sortedBooks,
  toBook,
  unknownDetails,
  type Book,
  type BookDetails,
  type ReadingRecord
} from "@/lib/bookshelf";
import type { OutlineEntry } from "@/lib/documentOutline";
import type { DocumentSummary, StarterCard } from "@/types";

const rivers: OutlineEntry[] = [
  { title: "Chapter 1. Springs", page: 1, level: 1 },
  { title: "Where water starts", page: 2, level: 2 },
  { title: "Chapter 2. Meanders", page: 11, level: 1 },
  { title: "Chapter 3. Deltas", page: 21, level: 1 }
];

const nothingRead: ReadingRecord = { bookmarks: {}, finished: [] };

function doc(id: string, title: string, pageCount = 40, day = 1): DocumentSummary {
  return { id, title, pageCount, createdAt: `2026-03-0${day}T10:00:00.000Z` } as DocumentSummary;
}

function shelfBook(id: string, title: string, reading = nothingRead, details: Partial<BookDetails> = {}, day = 1): Book {
  return toBook(doc(id, title, 40, day), reading, { ...unknownDetails(id), ...details }, "Untitled");
}

test("a book nobody started is new, with nothing read", () => {
  const book = shelfBook("a", "Rivers");
  assert.equal(book.status, "new");
  assert.equal(book.progress, 0);
});

test("a bookmark makes a book one you are reading, at that page", () => {
  const book = shelfBook("a", "Rivers", { bookmarks: { a: 11 }, finished: [] });
  assert.equal(book.status, "reading");
  assert.equal(book.page, 11);
  assert.equal(book.progress, 0.25);
});

test("a started book always shows a little progress", () => {
  assert.ok(shelfBook("a", "Rivers", { bookmarks: { a: 1 }, finished: [] }).progress > 0);
});

const card: StarterCard = {
  slug: "rivers",
  cover: "/starter/rivers.webp",
  author: "R. Brook",
  license: "CC BY 4.0",
  licenseUrl: "https://example.org/license",
  sourceUrl: "https://example.org/book"
};

test("a starter book wears its prepared cover, whatever was remembered before", () => {
  const remembered = { ...unknownDetails("a"), cover: "data:old", coverKnown: true };
  const shelved = toBook({ ...doc("a", "Rivers"), starter: card }, nothingRead, remembered, "Untitled");
  assert.equal(shelved.cover, "/starter/rivers.webp");
  assert.equal(shelved.starter?.author, "R. Brook");
  assert.equal(shelfBook("b", "Notes").starter, null);
});

test("starter books alone do not make someone a returning learner", () => {
  const starter = (reading: ReadingRecord) => toBook({ ...doc("a", "Rivers"), starter: card }, reading, undefined, "Untitled");
  assert.equal(hasBeenHere([]), false);
  assert.equal(hasBeenHere([starter(nothingRead)]), false);
  assert.equal(hasBeenHere([starter({ bookmarks: { a: 3 }, finished: [] })]), true);
  assert.equal(hasBeenHere([starter(nothingRead), shelfBook("b", "Notes")]), true);
});

test("a finished book is full, whatever its last bookmark", () => {
  const book = shelfBook("a", "Rivers", { bookmarks: { a: 11 }, finished: ["a"] });
  assert.equal(book.status, "finished");
  assert.equal(book.progress, 1);
});

test("a bookmark past the last page stays inside the book", () => {
  assert.equal(shelfBook("a", "Rivers", { bookmarks: { a: 900 }, finished: [] }).page, 40);
});

test("a book without a title still gets a name", () => {
  assert.equal(toBook(doc("a", ""), nothingRead, undefined, "Untitled").title, "Untitled");
});

test("the book to continue is the one you are reading and opened last", () => {
  const reading = { bookmarks: { a: 5, b: 5 }, finished: [] };
  const books = [
    shelfBook("a", "Rivers", reading, { openedAt: 100 }),
    shelfBook("b", "Bridges", reading, { openedAt: 300 }),
    shelfBook("c", "Clouds", reading, { openedAt: 900 })
  ];
  assert.equal(bookToContinue(books)?.id, "b");
  assert.equal(bookToContinue(books.slice(2))?.id, "c");
  assert.equal(bookToContinue([]), null);
});

test("books can be put in order of opening, title or arrival", () => {
  const books = [
    shelfBook("a", "Volume 10", nothingRead, { openedAt: 100 }, 1),
    shelfBook("b", "Volume 2", nothingRead, { openedAt: 300 }, 2),
    shelfBook("c", "Atlas", nothingRead, {}, 3)
  ];
  const ids = (sort: "opened" | "title" | "added") => sortedBooks(books, sort).map((book) => book.id);
  assert.deepEqual(ids("opened"), ["b", "a", "c"]);
  assert.deepEqual(ids("title"), ["c", "b", "a"]);
  assert.deepEqual(ids("added"), ["c", "b", "a"]);
});

test("each filter knows how many books it holds", () => {
  const reading = { bookmarks: { a: 5 }, finished: ["b"] };
  const books = ["a", "b", "c", "d"].map((id) => shelfBook(id, id, reading));
  assert.deepEqual(countsByFilter(books), { all: 4, reading: 1, new: 2, finished: 1 });
});

test("the chapter you are in is known from the page", () => {
  const reading = { bookmarks: { a: 15 }, finished: [] };
  assert.equal(chapterNow(shelfBook("a", "Rivers", reading, { contents: rivers })), "Chapter 2. Meanders");
});

test("the chapter bar fills the chapters already read and part of the current one", () => {
  const reading = { bookmarks: { a: 16 }, finished: [] };
  const spans = chapterSpans(shelfBook("a", "Rivers", reading, { contents: rivers }));
  assert.deepEqual(
    spans.map(({ pages, read }) => [pages, read]),
    [
      [10, 1],
      [10, 0.5],
      [20, 0]
    ]
  );
});

test("a book without chapters has no chapter bar", () => {
  assert.deepEqual(chapterSpans(shelfBook("a", "Rivers")), []);
});

test("picking a chapter starts on its first page, and a whole book starts at its beginning", () => {
  const book = shelfBook("a", "Rivers", nothingRead, { contents: rivers });
  assert.equal(pagesFromEntry(book, 2)[0], 11);
  assert.equal(pagesFromBeginning(book)[0], 1);
  assert.deepEqual(pagesFromBeginning(shelfBook("b", "Bridges")), [1]);
});

test("searching finds books by title and chapters by topic", () => {
  const books = [
    shelfBook("a", "Rivers", nothingRead, { contents: rivers }),
    shelfBook("b", "Water bridges"),
    shelfBook("c", "Clouds")
  ];
  const found = findInBooks(books, " WATER ");
  assert.deepEqual(found.books.map((book) => book.id), ["a", "b"]);
  assert.deepEqual(found.chapters.map(({ bookId, entry, page }) => [bookId, entry, page]), [["a", 1, 2]]);
});

test("an empty search shows every book and no chapters", () => {
  const books = [shelfBook("a", "Rivers"), shelfBook("b", "Bridges")];
  assert.equal(findInBooks(books, "  ").books.length, 2);
  assert.deepEqual(findInBooks(books, "  ").chapters, []);
});

test("one big book cannot crowd the others out of the found chapters", () => {
  const many = Array.from({ length: 20 }, (_, index) => ({ title: `Lake ${index}`, page: index + 1, level: 1 }));
  const books = [
    shelfBook("a", "Maps", nothingRead, { contents: many }),
    shelfBook("b", "Walks", nothingRead, { contents: [{ title: "Lake walk", page: 4, level: 1 }] })
  ];
  const { chapters } = findInBooks(books, "lake");
  assert.equal(chapters.length, 8);
  assert.equal(chapters[1]?.bookId, "b");
});

test("books fill the shelves from left to right", () => {
  assert.deepEqual(shelvesOf(["a", "b", "c", "d", "e"], 3, null), [["a", "b", "c"], ["d", "e"]]);
});

test("an open book takes two places and the last book of its shelf moves on", () => {
  assert.deepEqual(shelvesOf(["a", "b", "c", "d"], 3, "a"), [["a", "b"], ["c", "d"]]);
  assert.deepEqual(shelvesOf(["a", "b", "c", "d"], 3, "c"), [["a", "c"], ["b", "d"]]);
  assert.deepEqual(shelvesOf(["a", "b"], 3, "a"), [["a", "b"]]);
});

test("on two columns an open book has the shelf to itself", () => {
  assert.deepEqual(shelvesOf(["a", "b", "c"], 2, "a"), [["a"], ["b", "c"]]);
  assert.deepEqual(shelvesOf(["a", "b", "c"], 2, "b"), [["b"], ["a", "c"]]);
});

test("no book is lost or shown twice, whichever one is open", () => {
  const ids = Array.from({ length: 11 }, (_, index) => `book-${index}`);
  for (const columns of [2, 3, 4, 6]) {
    for (const open of ids) {
      assert.deepEqual(shelvesOf(ids, columns, open).flat().sort(), [...ids].sort());
    }
  }
});

test("chapter names lose the word chapter but keep their number", () => {
  assert.equal(shortChapterTitle("Chapter 2. Meanders"), "2. Meanders");
  assert.equal(shortChapterTitle("Kapitel 4: Brücken"), "4. Brücken");
  assert.equal(shortChapterTitle("Chapter 7"), "Chapter 7");
  assert.equal(shortChapterTitle("Chapters of a life"), "Chapters of a life");
});
