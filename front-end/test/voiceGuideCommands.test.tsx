import assert from "node:assert/strict";
import { test } from "node:test";
import {
  parseLibraryCommand,
  parsePageDialogCommand,
  parsePages
} from "../src/voice-guide/commands";

test("pages are read from ranges, lists and number words", () => {
  assert.deepEqual(parsePages("pages 1 to 3", "en", 20), [1, 2, 3]);
  assert.deepEqual(parsePages("Pages one through three please", "en", 20), [1, 2, 3]);
  assert.deepEqual(parsePages("page five", "en", 20), [5]);
  assert.deepEqual(parsePages("2 and 4", "en", 20), [2, 4]);
  assert.deepEqual(parsePages("just the first page", "en", 20), [1]);
  assert.deepEqual(parsePages("the first three pages", "en", 20), [1, 2, 3]);
  assert.deepEqual(parsePages("pages 12-14", "en", 20), [12, 13, 14]);
});

test("pages never go past the document or the lesson limit", () => {
  assert.deepEqual(parsePages("pages 1 to 9", "en", 20), [1, 2, 3, 4, 5]);
  assert.deepEqual(parsePages("page 40", "en", 20), []);
  assert.deepEqual(parsePages("all of it", "en", 3), [1, 2, 3]);
  assert.deepEqual(parsePages("hello there", "en", 20), []);
});

test("pages are understood in Japanese, German and Arabic", () => {
  assert.deepEqual(parsePages("1ページから3ページ", "ja", 20), [1, 2, 3]);
  assert.deepEqual(parsePages("三ページ", "ja", 20), [3]);
  assert.deepEqual(parsePages("十二ページ", "ja", 20), [12]);
  assert.deepEqual(parsePages("Seiten eins bis drei", "de", 20), [1, 2, 3]);
  assert.deepEqual(parsePages("die ersten zwei Seiten", "de", 20), [1, 2]);
  assert.deepEqual(parsePages("الصفحات من واحد إلى ثلاثة", "ar", 20), [1, 2, 3]);
  assert.deepEqual(parsePages("الصفحة ٤", "ar", 20), [4]);
});

test("the library understands continue, upload and a document's name", () => {
  const documents = [
    { id: "a", title: "Biology chapter 3" },
    { id: "b", title: "World history" }
  ];
  assert.deepEqual(parseLibraryCommand(["continue"], "en", documents), { kind: "continue" });
  assert.deepEqual(parseLibraryCommand(["yes please"], "en", documents), { kind: "continue" });
  assert.deepEqual(parseLibraryCommand(["upload a new one"], "en", documents), { kind: "upload" });
  assert.deepEqual(parseLibraryCommand(["open world history"], "en", documents), {
    kind: "open",
    documentId: "b"
  });
  assert.deepEqual(parseLibraryCommand(["続けて"], "ja", documents), { kind: "continue" });
  assert.deepEqual(parseLibraryCommand(["hochladen"], "de", documents), { kind: "upload" });
  assert.deepEqual(parseLibraryCommand(["تابع"], "ar", documents), { kind: "continue" });
  assert.equal(parseLibraryCommand(["what is the weather"], "en", documents), null);
});

test("the lesson start understands a chapter by its number, its title, or continue", () => {
  const chapters = ["Rivers", "Spring tides", "Bridges"];
  assert.deepEqual(parsePageDialogCommand(["chapter two"], "en", 40, chapters), { kind: "chapter", index: 1 });
  assert.deepEqual(parsePageDialogCommand(["the one about bridges"], "en", 40, chapters), {
    kind: "chapter",
    index: 2
  });
  assert.deepEqual(parsePageDialogCommand(["page 12"], "en", 40, chapters), { kind: "pages", pages: [12] });
  assert.deepEqual(parsePageDialogCommand(["continue"], "en", 40, chapters), { kind: "continue" });
  assert.deepEqual(parsePageDialogCommand(["第二章"], "ja", 40, ["川", "潮", "橋"]), { kind: "chapter", index: 1 });
});

test("a spoken chapter number follows the numbers printed in the contents", () => {
  const chapters = ["Introduction", "1. Rivers", "2. Tides"];
  assert.deepEqual(parsePageDialogCommand(["chapter 2"], "en", 40, chapters), { kind: "chapter", index: 2 });
  assert.deepEqual(parsePageDialogCommand(["chapter 3"], "en", 40), { kind: "pages", pages: [3] });
});

test("the page picker understands pages, start and cancel", () => {
  assert.deepEqual(parsePageDialogCommand(["pages 2 to 3"], "en", 10), {
    kind: "pages",
    pages: [2, 3]
  });
  assert.deepEqual(parsePageDialogCommand(["start"], "en", 10), { kind: "start" });
  assert.deepEqual(parsePageDialogCommand(["cancel"], "en", 10), { kind: "cancel" });
  assert.equal(parsePageDialogCommand(["banana"], "en", 10), null);
  assert.deepEqual(parsePageDialogCommand(["paid just one", "page 1"], "en", 10), {
    kind: "pages",
    pages: [1]
  });
});
