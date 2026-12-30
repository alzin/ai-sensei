import type { OutlineEntry } from "@/lib/documentOutline";

export interface PageLine {
  text: string;
  size: number;
}

interface Heading {
  title: string;
  page: number;
  size: number;
}

const HEADING_SIZE_RATIO = 1.15;
const HEADING_MAX_LENGTH = 140;
const HEADING_MIN_LETTERS = 2;
const RUNNING_HEADER_PAGE_SHARE = 0.3;
const RUNNING_HEADER_MIN_PAGES = 3;
const LEVELS_KEPT = 3;
const ENTRIES_KEPT = 400;
const ENTRIES_NEEDED = 2;
const LETTERS = /\p{L}/gu;

export function headingsFromLines(pages: PageLine[][]): OutlineEntry[] {
  const bodySize = commonestSize(pages);
  if (bodySize === 0) return [];
  const headings = withoutRunningHeaders(
    pages.flatMap((lines, index) => pageHeadings(lines, index + 1, bodySize)),
    pages.length
  );
  if (headings.length < ENTRIES_NEEDED) return [];
  const levelOf = levelsBySize(headings);
  return headings
    .slice(0, ENTRIES_KEPT)
    .map((heading) => ({ title: heading.title, page: heading.page, level: levelOf(heading.size) }));
}

function roundedSize(size: number): number {
  return Math.round(size * 2) / 2;
}

function commonestSize(pages: PageLine[][]): number {
  const characters = new Map<number, number>();
  for (const line of pages.flat()) {
    const size = roundedSize(line.size);
    characters.set(size, (characters.get(size) ?? 0) + line.text.length);
  }
  let commonest = 0;
  let most = 0;
  for (const [size, count] of characters) {
    if (count > most) {
      commonest = size;
      most = count;
    }
  }
  return commonest;
}

function looksLikeHeading(line: PageLine, bodySize: number): boolean {
  if (roundedSize(line.size) < bodySize * HEADING_SIZE_RATIO) return false;
  if (line.text.length > HEADING_MAX_LENGTH) return false;
  return (line.text.match(LETTERS) ?? []).length >= HEADING_MIN_LETTERS;
}

function pageHeadings(lines: PageLine[], page: number, bodySize: number): Heading[] {
  const headings: Heading[] = [];
  let previousWasHeading = false;
  for (const line of lines) {
    const isHeading = looksLikeHeading(line, bodySize);
    const last = headings[headings.length - 1];
    const size = roundedSize(line.size);
    if (isHeading && previousWasHeading && last && last.size === size) {
      last.title = `${last.title} ${line.text}`;
    } else if (isHeading) {
      headings.push({ title: line.text, page, size });
    }
    previousWasHeading = isHeading;
  }
  return headings.filter((heading) => heading.title.length <= HEADING_MAX_LENGTH);
}

function withoutRunningHeaders(headings: Heading[], pageCount: number): Heading[] {
  const pagesWith = new Map<string, Set<number>>();
  for (const heading of headings) {
    const pages = pagesWith.get(heading.title) ?? new Set<number>();
    pages.add(heading.page);
    pagesWith.set(heading.title, pages);
  }
  const limit = Math.max(RUNNING_HEADER_MIN_PAGES, pageCount * RUNNING_HEADER_PAGE_SHARE);
  return headings.filter((heading) => pagesWith.get(heading.title)!.size < limit);
}

function levelsBySize(headings: Heading[]): (size: number) => number {
  const uses = new Map<number, number>();
  for (const heading of headings) uses.set(heading.size, (uses.get(heading.size) ?? 0) + 1);
  const repeated = [...uses].filter(([, count]) => count > 1).map(([size]) => size);
  const ranked = (repeated.length > 0 ? repeated : [...uses.keys()]).sort((a, b) => b - a);
  return (size) => {
    const rank = ranked.findIndex((rankedSize) => size >= rankedSize);
    return Math.min(LEVELS_KEPT, (rank === -1 ? ranked.length - 1 : rank) + 1);
  };
}
