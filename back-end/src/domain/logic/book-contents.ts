import type { BookChapter, BookContentsEntry, BookPlace } from "@/domain/entities/book-overview";

export const BOOK_CONTENTS_MAX_ENTRIES = 400;
export const BOOK_CHAPTERS_MAX = 60;
export const BOOK_TITLE_MAX_CHARS = 120;
const DEEPEST_LEVEL = 12;

function wholeNumber(value: unknown): number {
  const number = Number(value);
  return Number.isInteger(number) ? number : 0;
}

export function tidyContents(entries: ReadonlyArray<unknown>, pageCount: number): BookContentsEntry[] {
  const tidy: BookContentsEntry[] = [];
  for (const entry of entries) {
    if (tidy.length >= BOOK_CONTENTS_MAX_ENTRIES) break;
    const given = (entry ?? {}) as { title?: unknown; page?: unknown; level?: unknown };
    const title = typeof given.title === "string" ? given.title.replace(/\s+/g, " ").trim() : "";
    const page = wholeNumber(given.page);
    if (!title || page < 1 || page > pageCount) continue;
    const level = Math.min(Math.max(wholeNumber(given.level), 1), DEEPEST_LEVEL);
    tidy.push({ title: title.slice(0, BOOK_TITLE_MAX_CHARS), page, level });
  }
  return tidy;
}

export function sectionLastPage(
  entries: ReadonlyArray<BookContentsEntry>,
  index: number,
  pageCount: number
): number {
  const entry = entries[index]!;
  const following = entries.slice(index + 1).find((other) => other.level <= entry.level);
  const last = following ? following.page - 1 : pageCount;
  return Math.max(entry.page, Math.min(last, pageCount));
}

function chapterLevel(entries: ReadonlyArray<BookContentsEntry>): number {
  const counts = new Map<number, number>();
  entries.forEach((entry) => counts.set(entry.level, (counts.get(entry.level) ?? 0) + 1));
  const levels = [...counts.keys()].sort((a, b) => a - b);
  return levels.find((level) => (counts.get(level) ?? 0) > 1) ?? levels[0] ?? 1;
}

export function chapterIndexes(entries: ReadonlyArray<BookContentsEntry>): number[] {
  const level = chapterLevel(entries);
  const indexes: number[] = [];
  entries.forEach((entry, index) => {
    if (entry.level <= level && indexes.length < BOOK_CHAPTERS_MAX) indexes.push(index);
  });
  return indexes;
}

export function sectionTitlesOf(
  entries: ReadonlyArray<BookContentsEntry>,
  index: number,
  limit: number
): string[] {
  const titles: string[] = [];
  const level = entries[index]!.level;
  for (let next = index + 1; next < entries.length && entries[next]!.level > level; next++) {
    if (titles.length < limit) titles.push(entries[next]!.title);
  }
  return titles;
}

export function placeOfEntry(
  entries: ReadonlyArray<BookContentsEntry>,
  index: number,
  pageCount: number
): BookPlace {
  const entry = entries[index]!;
  return {
    title: entry.title,
    firstPage: entry.page,
    lastPage: sectionLastPage(entries, index, pageCount),
    startPage: entry.page
  };
}

export function placeAround(
  entries: ReadonlyArray<BookContentsEntry>,
  page: number,
  pageCount: number
): BookPlace {
  const chapters = chapterIndexes(entries);
  const holding = chapters.filter((index) => entries[index]!.page <= page).at(-1);
  if (holding !== undefined) return { ...placeOfEntry(entries, holding, pageCount), startPage: page };
  const firstChapter = chapters[0] === undefined ? undefined : entries[chapters[0]];
  const lastPage = firstChapter ? Math.max(page, firstChapter.page - 1) : pageCount;
  return { title: "", firstPage: 1, lastPage, startPage: page };
}

export function chapterHolding(chapters: ReadonlyArray<BookChapter>, page: number): number {
  return chapters.findIndex((chapter) => chapter.firstPage <= page && page <= chapter.lastPage);
}
