import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { firstChapterToTeach } from "@/lib/lessonRoute";

interface ListedBook {
  slug: string;
  title: string;
  hasCover: boolean;
  author: string;
  license: string;
  licenseUrl: string;
  sourceUrl: string;
  overview: { chapterLines: string[] };
}

const shared = path.resolve(import.meta.dirname, "../public/starter");
const readJson = <T,>(file: string) => JSON.parse(readFileSync(file, "utf8")) as T;
const books = readJson<ListedBook[]>(path.resolve(import.meta.dirname, "../../starter-books/books.json"));
const contents = readJson<Record<string, [string, number, number][]>>(path.join(shared, "contents.json"));

test("every starter book has its chapters, its cover and its credit", () => {
  assert.deepEqual(Object.keys(contents).sort(), books.map((book) => book.slug).sort());
  for (const book of books) {
    assert.equal(existsSync(path.join(shared, `${book.slug}.webp`)), book.hasCover, book.slug);
    assert.ok(book.author && /^CC BY(-SA)? [34]\.0$/.test(book.license), book.slug);
    assert.match(book.licenseUrl, /^https:\/\/creativecommons\.org\/licenses\/by(-sa)?\/[34]\.0\/$/);
    assert.match(book.sourceUrl, /^https:\/\//);
  }
});

test("every chapter of a starter book has a line for the teacher, and the pages run forward", () => {
  for (const book of books) {
    const entries = contents[book.slug]!;
    assert.equal(entries.filter(([, , level]) => level === 1).length, book.overview.chapterLines.length, book.slug);
    entries.forEach(([title, page], index) => {
      assert.ok(title.trim().length > 0 && page >= (entries[index - 1]?.[1] ?? 1), `${book.slug}: ${title}`);
    });
  }
});

test("a new learner starts a starter book after its opening pages", () => {
  for (const book of books) {
    const entries = contents[book.slug]!.map(([title, page, level]) => ({ title, page, level }));
    const first = entries[firstChapterToTeach(entries)]!;
    assert.ok(first.page > 1 && first.level === 1, `${book.slug} starts at ${first.title}`);
  }
});
