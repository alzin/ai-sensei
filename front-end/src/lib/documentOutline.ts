import { MAX_LESSON_PAGES } from "@/lib/constants";

export interface OutlineEntry {
  title: string;
  page: number;
  level: number;
}

export type OutlineSource = "pdf" | "headings";

const MATCHES_SHOWN = 200;

export function hasSubsections(entries: OutlineEntry[], index: number): boolean {
  const next = entries[index + 1];
  return next !== undefined && next.level > entries[index]!.level;
}

export function sectionLastPage(entries: OutlineEntry[], index: number, pageCount: number): number {
  const entry = entries[index]!;
  const following = entries.slice(index + 1).find((other) => other.level <= entry.level);
  const last = following ? following.page - 1 : pageCount;
  return Math.max(entry.page, Math.min(last, pageCount));
}

export function sectionPages(
  entries: OutlineEntry[],
  index: number,
  pageCount: number,
  limit = MAX_LESSON_PAGES
): number[] {
  const first = entries[index]!.page;
  const last = Math.min(sectionLastPage(entries, index, pageCount), first + limit - 1);
  return Array.from({ length: last - first + 1 }, (_, offset) => first + offset);
}

export function sectionIndexForPages(
  entries: OutlineEntry[],
  pages: number[],
  pageCount: number,
  limit = MAX_LESSON_PAGES
): number {
  if (pages.length === 0) return -1;
  return entries.findIndex(
    (entry, index) =>
      entry.page === pages[0] && sectionPages(entries, index, pageCount, limit).join() === pages.join()
  );
}

export function currentEntryIndex(entries: OutlineEntry[], page: number): number {
  let current = -1;
  entries.forEach((entry, index) => {
    if (entry.page > page) return;
    if (current === -1 || entry.page >= entries[current]!.page) current = index;
  });
  return current;
}

export function ancestorIndexes(entries: OutlineEntry[], index: number): number[] {
  const ancestors: number[] = [];
  let level = entries[index]?.level ?? 1;
  for (let i = index - 1; i >= 0 && level > 1; i--) {
    if (entries[i]!.level < level) {
      ancestors.push(i);
      level = entries[i]!.level;
    }
  }
  return ancestors;
}

export function visibleIndexes(entries: OutlineEntry[], expanded: ReadonlySet<number>): number[] {
  const visible: number[] = [];
  let collapsedLevel: number | null = null;
  entries.forEach((entry, index) => {
    if (collapsedLevel !== null && entry.level > collapsedLevel) return;
    collapsedLevel = null;
    visible.push(index);
    if (hasSubsections(entries, index) && !expanded.has(index)) collapsedLevel = entry.level;
  });
  return visible;
}

export function matchingIndexes(entries: OutlineEntry[], query: string): number[] {
  const wanted = query.trim().toLocaleLowerCase();
  if (!wanted) return [];
  const matches: number[] = [];
  for (let index = 0; index < entries.length && matches.length < MATCHES_SHOWN; index++) {
    if (entries[index]!.title.toLocaleLowerCase().includes(wanted)) matches.push(index);
  }
  return matches;
}
