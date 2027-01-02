import { MAX_LESSON_PAGES } from "@/lib/constants";
import { sectionLastPage, type OutlineEntry } from "@/lib/documentOutline";

export interface LessonRoute {
  title: string;
  firstPage: number;
  lastPage: number;
}

export interface LessonPlace {
  route: LessonRoute;
  page: number;
}

const BOOKMARKS_KEPT = 40;

const FRONT_MATTER_IN_LATIN =
  /^(?:cover|(?:half )?title(?: page)?|copyright|dedication|(?:table of |brief )?contents|list of (?:figures|tables|illustrations)|acknowledge?ments|about the authors?|praise for|also by|colophon|epigraph|titel(?:seite)?|impressum|inhalt(?:sverzeichnis)?|widmung|danksagung)(?![\p{L}])/iu;
const FRONT_MATTER_ELSEWHERE = ["表紙", "目次", "奥付", "扉", "著作権", "謝辞", "الغلاف", "الفهرس", "فهرس", "المحتويات", "حقوق", "إهداء", "شكر"];

function isFrontMatter(title: string): boolean {
  const cleaned = title.trim();
  return FRONT_MATTER_IN_LATIN.test(cleaned) || FRONT_MATTER_ELSEWHERE.some((word) => cleaned.startsWith(word));
}

function chapterLevel(entries: ReadonlyArray<OutlineEntry>): number {
  const counts = new Map<number, number>();
  entries.forEach((entry) => counts.set(entry.level, (counts.get(entry.level) ?? 0) + 1));
  const levels = [...counts.keys()].sort((a, b) => a - b);
  return levels.find((level) => (counts.get(level) ?? 0) > 1) ?? levels[0] ?? 1;
}

export function chapterIndexes(entries: ReadonlyArray<OutlineEntry>): number[] {
  const level = chapterLevel(entries);
  return entries.flatMap((entry, index) => (entry.level <= level ? [index] : []));
}

export function firstChapterToTeach(entries: ReadonlyArray<OutlineEntry>): number {
  const chapters = chapterIndexes(entries);
  return chapters.find((index) => !isFrontMatter(entries[index]!.title)) ?? chapters[0] ?? -1;
}

export function routeOfEntry(entries: OutlineEntry[], index: number, pageCount: number): LessonRoute {
  const entry = entries[index]!;
  return {
    title: entry.title,
    firstPage: entry.page,
    lastPage: sectionLastPage(entries, index, pageCount)
  };
}

export function routeAround(entries: OutlineEntry[], page: number, pageCount: number): LessonRoute {
  const chapters = chapterIndexes(entries);
  const holding = chapters.filter((index) => entries[index]!.page <= page).at(-1);
  if (holding !== undefined) return routeOfEntry(entries, holding, pageCount);
  const firstChapter = chapters[0] === undefined ? undefined : entries[chapters[0]];
  const lastPage = firstChapter ? Math.max(page, firstChapter.page - 1) : pageCount;
  return { title: "", firstPage: 1, lastPage: Math.max(1, lastPage) };
}

export function partFrom(route: LessonRoute, page: number, size = MAX_LESSON_PAGES): number[] {
  const first = Math.min(Math.max(page, route.firstPage), route.lastPage);
  const last = Math.min(first + size - 1, route.lastPage);
  return Array.from({ length: last - first + 1 }, (_, index) => first + index);
}

export function placeAfterPart(route: LessonRoute, pages: ReadonlyArray<number>): LessonPlace | null {
  const next = Math.max(...pages, route.firstPage - 1) + 1;
  return next <= route.lastPage ? { route, page: next } : null;
}

export function placeAfterRoute(
  entries: OutlineEntry[],
  route: LessonRoute,
  pageCount: number
): LessonPlace | null {
  const page = route.lastPage + 1;
  return page <= pageCount ? { route: routeAround(entries, page, pageCount), page } : null;
}

export function placeAt(entries: OutlineEntry[], page: number, pageCount: number): LessonPlace {
  const within = Math.min(Math.max(Math.floor(page) || 1, 1), Math.max(1, pageCount));
  return { route: routeAround(entries, within, pageCount), page: within };
}

export function placeOfEntry(entries: OutlineEntry[], index: number, pageCount: number): LessonPlace {
  const entry = entries[index]!;
  if (!chapterIndexes(entries).includes(index)) return placeAt(entries, entry.page, pageCount);
  return { route: routeOfEntry(entries, index, pageCount), page: entry.page };
}

export function pageSpan(pages: ReadonlyArray<number>): string {
  const first = Math.min(...pages);
  const last = Math.max(...pages);
  return first === last ? `page ${first}` : `pages ${first} to ${last}`;
}

export function withBookmark(
  bookmarks: Readonly<Record<string, number>>,
  documentId: string,
  page: number
): Record<string, number> {
  const others = Object.entries(bookmarks).filter(([id]) => id !== documentId);
  return Object.fromEntries([...others.slice(-(BOOKMARKS_KEPT - 1)), [documentId, page]]);
}
