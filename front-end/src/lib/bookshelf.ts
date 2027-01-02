import { chapterIndexes, firstChapterToTeach, routeOfEntry } from "@/lib/lessonRoute";
import { currentEntryIndex, sectionPages, type OutlineEntry } from "@/lib/documentOutline";
import type { DocumentSummary, StarterCard } from "@/types";

export type BookStatus = "new" | "reading" | "finished";
export type ShelfFilter = "all" | BookStatus;
export type ShelfSort = "opened" | "title" | "added";
export type ShelfLayout = "shelf" | "list";

export const SHELF_FILTERS: readonly ShelfFilter[] = ["all", "reading", "new", "finished"];
export const SHELF_SORTS: readonly ShelfSort[] = ["opened", "title", "added"];

export interface BookDetails {
  id: string;
  cover: string | null;
  coverKnown: boolean;
  contents: OutlineEntry[];
  contentsKnown: boolean;
  lookedInside: boolean;
  openedAt: number;
}

export interface ReadingRecord {
  bookmarks: Readonly<Record<string, number>>;
  finished: ReadonlyArray<string>;
}

export interface Book {
  id: string;
  title: string;
  pageCount: number;
  status: BookStatus;
  page: number;
  progress: number;
  cover: string | null;
  contents: OutlineEntry[];
  contentsPending: boolean;
  addedAt: string;
  recency: number;
  starter: StarterCard | null;
}

export interface ChapterSpan {
  title: string;
  pages: number;
  read: number;
}

export interface ChapterHit {
  bookId: string;
  bookTitle: string;
  entry: number;
  title: string;
  page: number;
}

const OPEN_BOOK_SPAN = 2;
const CHAPTERS_DRAWN = 24;
const CHAPTER_HITS_SHOWN = 8;
const LEAST_PROGRESS_SHOWN = 0.02;

export function unknownDetails(id: string): BookDetails {
  return {
    id,
    cover: null,
    coverKnown: false,
    contents: [],
    contentsKnown: false,
    lookedInside: false,
    openedAt: 0
  };
}

export function toBook(
  doc: DocumentSummary,
  reading: ReadingRecord,
  details: BookDetails | undefined,
  untitled: string
): Book {
  const bookmark = reading.bookmarks[doc.id] ?? 0;
  const status = statusOf(doc.id, bookmark, reading);
  const page = Math.min(Math.max(bookmark, 1), Math.max(1, doc.pageCount));
  return {
    id: doc.id,
    title: doc.title || doc.fileName || untitled,
    pageCount: doc.pageCount,
    status,
    page,
    progress: progressOf(status, page, doc.pageCount),
    cover: doc.starter ? doc.starter.cover : (details?.cover ?? null),
    contents: details?.contents ?? [],
    contentsPending: !details?.contentsKnown && !details?.lookedInside,
    addedAt: doc.createdAt ?? doc.updatedAt ?? "",
    recency: details?.openedAt || Object.keys(reading.bookmarks).indexOf(doc.id) + 1,
    starter: doc.starter ?? null
  };
}

function statusOf(id: string, bookmark: number, reading: ReadingRecord): BookStatus {
  if (reading.finished.includes(id)) return "finished";
  return bookmark > 0 ? "reading" : "new";
}

function progressOf(status: BookStatus, page: number, pageCount: number): number {
  if (status === "finished") return 1;
  if (status === "new" || pageCount < 1) return 0;
  return Math.max(LEAST_PROGRESS_SHOWN, (page - 1) / pageCount);
}

const byNewest = (a: Book, b: Book) => b.addedAt.localeCompare(a.addedAt);

const ORDERS: Record<ShelfSort, (a: Book, b: Book) => number> = {
  opened: (a, b) => b.recency - a.recency || byNewest(a, b),
  title: (a, b) => a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: "base" }),
  added: byNewest
};

export function sortedBooks(books: ReadonlyArray<Book>, sort: ShelfSort): Book[] {
  return [...books].sort(ORDERS[sort]);
}

export function countsByFilter(books: ReadonlyArray<Book>): Record<ShelfFilter, number> {
  const counts: Record<ShelfFilter, number> = { all: books.length, reading: 0, new: 0, finished: 0 };
  books.forEach((book) => (counts[book.status] += 1));
  return counts;
}

export function bookToContinue(books: ReadonlyArray<Book>): Book | null {
  const latest = sortedBooks(books, "opened");
  return (
    latest.find((book) => book.status === "reading") ??
    latest.find((book) => book.status === "new") ??
    latest[0] ??
    null
  );
}

export function hasBeenHere(books: ReadonlyArray<Book>): boolean {
  return books.some((book) => !book.starter || book.status !== "new");
}

export function chapterNow(book: Book): string {
  const chapters = chapterIndexes(book.contents).map((index) => book.contents[index]!);
  return chapters[currentEntryIndex(chapters, book.page)]?.title ?? "";
}

export function chapterSpans(book: Book): ChapterSpan[] {
  const chapters = chapterIndexes(book.contents);
  if (chapters.length < 2 || chapters.length > CHAPTERS_DRAWN) return [];
  return chapters.map((index) => {
    const { title, firstPage, lastPage } = routeOfEntry(book.contents, index, book.pageCount);
    const pages = lastPage - firstPage + 1;
    return { title, pages, read: readShare(book, firstPage, pages) };
  });
}

function readShare(book: Book, firstPage: number, pages: number): number {
  if (book.status === "finished") return 1;
  if (book.status === "new") return 0;
  return Math.min(1, Math.max(0, (book.page - firstPage) / pages));
}

export function pagesFromEntry(book: Book, entry: number): number[] {
  return sectionPages(book.contents, entry, book.pageCount);
}

export function pagesFromBeginning(book: Book): number[] {
  const first = firstChapterToTeach(book.contents);
  return first < 0 ? [1] : pagesFromEntry(book, first);
}

function searchWords(query: string): string[] {
  return query.trim().toLocaleLowerCase().split(/\s+/u).filter(Boolean);
}

function holdsAll(text: string, words: string[]): boolean {
  const lowered = text.toLocaleLowerCase();
  return words.every((word) => lowered.includes(word));
}

export function findInBooks(
  books: ReadonlyArray<Book>,
  query: string
): { books: Book[]; chapters: ChapterHit[] } {
  const words = searchWords(query);
  if (words.length === 0) return { books: [...books], chapters: [] };
  const hitsIn = (book: Book): ChapterHit[] =>
    book.contents.flatMap(({ title, page }, entry) =>
      holdsAll(title, words) ? [{ bookId: book.id, bookTitle: book.title, entry, title, page }] : []
    );
  const found = books.map((book) => ({ book, hits: hitsIn(book) }));
  return {
    books: found.filter(({ book, hits }) => hits.length > 0 || holdsAll(book.title, words)).map(({ book }) => book),
    chapters: inTurns(found.map(({ hits }) => hits)).slice(0, CHAPTER_HITS_SHOWN)
  };
}

function inTurns<T>(groups: T[][]): T[] {
  const longest = Math.max(0, ...groups.map((group) => group.length));
  return Array.from({ length: longest }, (_, turn) => groups.flatMap((group) => group.slice(turn, turn + 1))).flat();
}

export function shelvesOf(ids: ReadonlyArray<string>, columns: number, openId: string | null): string[][] {
  const shelves: string[][] = [];
  let waiting = [...ids];
  while (waiting.length > 0) {
    const row = waiting.slice(0, columns);
    const later = waiting.slice(columns);
    const overflow = openId && row.includes(openId) ? row.length - 1 + OPEN_BOOK_SPAN - columns : 0;
    const pushedOn = overflow > 0 ? row.filter((id) => id !== openId).slice(-overflow) : [];
    shelves.push(row.filter((id) => !pushedOn.includes(id)));
    waiting = [...pushedOn, ...later];
  }
  return shelves;
}

const CHAPTER_PREFIX = /^(?:chapter|kapitel|chapitre|capítulo|الفصل|فصل)\s+(\d+)\s*[.:\-–—]?\s+(?=\S)/iu;

export const shortChapterTitle = (title: string): string => title.replace(CHAPTER_PREFIX, "$1. ");
