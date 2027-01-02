import type { BookFile, BookOverview } from "@/domain/entities/book-overview";
import { chapterHolding, chapterIndexes, sectionLastPage, sectionTitlesOf } from "@/domain/logic/book-contents";
import type { BookOverviewRequest, BookPlaceRequest } from "@/domain/services/book-guide";

export const BOOK_OVERVIEW_MAX_OUTPUT_TOKENS = 2600;
export const BOOK_OVERVIEW_TIMEOUT_MS = 20000;
export const BOOK_OVERVIEW_SECOND_TRY_AFTER_MS = 9000;
export const BOOK_OVERVIEW_REASONING_EFFORT = "low";
export const BOOK_PLACE_MAX_OUTPUT_TOKENS = 300;
export const BOOK_PLACE_TIMEOUT_MS = 8000;
export const BOOK_PLACE_SECOND_TRY_AFTER_MS = 3500;
export const BOOK_FIRST_PAGES_MAX_CHARS = 7000;
export const BOOK_WAIT_FOR_A_PLAN_MS = 1500;
export const BOOK_WAIT_FOR_A_CALL_MS = 1500;
export const BOOK_WANTED_MAX_CHARS = 300;

const SECTIONS_NAMED_PER_CHAPTER = 6;
const SENTENCE_MAX_CHARS = 320;
const CHAPTER_LINE_MAX_CHARS = 200;
const CHAPTERS_NAMED_TO_THE_VOICE = 40;

export const BOOK_OVERVIEW_INSTRUCTIONS = `
You are a teacher getting to know a book before teaching it one-to-one. You are given the book's file name, how many pages it has, its table of contents when it has one, and the text of its first pages. Say what the book is, so that every later lesson can be pitched right.

- title: the book's own title, as its first pages give it. When they give none, a short plain title of your own.
- about: two sentences on what the book teaches and how it goes about it.
- audience: one sentence on who it is written for and what they are expected to know already.
- chapters: one entry for every numbered chapter under CONTENTS, in the same order. "number" is the chapter's number there. "line" is one plain sentence of at most fourteen words on what that chapter teaches, written from its title and the sections under it. When there is no CONTENTS, give an empty list.

Say only what the contents and the first pages support. Write in the language the book is written in.
`.trim();

export const BOOK_OVERVIEW_SCHEMA: Record<string, unknown> = Object.freeze({
  type: "object",
  properties: {
    title: { type: "string" },
    about: { type: "string" },
    audience: { type: "string" },
    chapters: {
      type: "array",
      items: {
        type: "object",
        properties: {
          number: { type: "integer" },
          line: { type: "string" }
        },
        required: ["number", "line"]
      }
    }
  },
  required: ["title", "about", "audience", "chapters"]
});

function pageSpan(first: number, last: number): string {
  return first === last ? `page ${first}` : `pages ${first}-${last}`;
}

export function bookOverviewInput(request: BookOverviewRequest): string {
  const chapters = chapterIndexes(request.contents).map((index, position) => {
    const entry = request.contents[index]!;
    const last = sectionLastPage(request.contents, index, request.pageCount);
    const sections = sectionTitlesOf(request.contents, index, SECTIONS_NAMED_PER_CHAPTER);
    return [`${position + 1}. ${entry.title} (${pageSpan(entry.page, last)})`, ...sections.map((title) => `   - ${title}`)];
  });
  return [
    `FILE NAME: ${request.name}`,
    `PAGES: ${request.pageCount}`,
    "CONTENTS",
    chapters.length > 0 ? chapters.flat().join("\n") : "(this book has no table of contents)",
    "FIRST PAGES",
    request.firstPages.slice(0, BOOK_FIRST_PAGES_MAX_CHARS) || "(no text could be read from the first pages)"
  ].join("\n");
}

export function sentence(text: unknown): string {
  return typeof text === "string" ? text.replace(/\s+/g, " ").trim().slice(0, SENTENCE_MAX_CHARS) : "";
}

export function chapterLine(text: unknown): string {
  return sentence(text).slice(0, CHAPTER_LINE_MAX_CHARS);
}

export const BOOK_PLACE_INSTRUCTIONS = `
A learner is in a one-to-one lesson on a book and has asked to study another part of it. You are given the book's table of contents, the pages the lesson is on now, and what the learner wants. Pick where the lesson should go.

- entry: the number of the ONE line under CONTENTS that best matches what the learner wants. "The next chapter" or "go on" means the first chapter that starts after the pages the lesson is on now, and "the previous chapter" means the one before them. Give 0 when no line matches, or when there is no CONTENTS.
- page: when the learner names a page number instead of a topic, that number. Otherwise 0.
`.trim();

export const BOOK_PLACE_SCHEMA: Record<string, unknown> = Object.freeze({
  type: "object",
  properties: {
    entry: { type: "integer" },
    page: { type: "integer" }
  },
  required: ["entry", "page"]
});

export function bookPlaceInput(request: BookPlaceRequest): string {
  const lines = request.contents.map(
    (entry, index) => `${index + 1}. ${"  ".repeat(entry.level - 1)}${entry.title} (page ${entry.page})`
  );
  const pages = [...request.lessonPages].sort((a, b) => a - b);
  const now = pages.length > 0 ? pageSpan(pages[0]!, pages.at(-1)!) : "no pages yet";
  return [
    `PAGES IN THE BOOK: ${request.pageCount}`,
    `THE LESSON IS ON: ${now}`,
    "CONTENTS",
    lines.length > 0 ? lines.join("\n") : "(this book has no table of contents)",
    `THE LEARNER WANTS: "${request.wanted.slice(0, BOOK_WANTED_MAX_CHARS)}"`
  ].join("\n");
}

const BRIEF_HEADING =
  "ABOUT THE BOOK: background only. It says what this book is and where today's pages sit in it. Teach only what is on the pages of the LESSON MATERIAL.";

function whereTodaySits(overview: BookOverview, lessonPages: ReadonlyArray<number>): string[] {
  if (lessonPages.length === 0) return [];
  const first = Math.min(...lessonPages);
  const last = Math.max(...lessonPages);
  const holding = chapterHolding(overview.chapters, first);
  const chapter = overview.chapters[holding];
  const inChapter = chapter ? `, in chapter ${holding + 1}, "${chapter.title}"` : "";
  return [`Today's lesson is on ${pageSpan(first, last)}${inChapter}.`];
}

function bookFacts(overview: BookOverview): string[] {
  return [
    overview.title && `Title: ${overview.title}`,
    overview.about && `What it teaches: ${overview.about}`,
    overview.audience && `Written for: ${overview.audience}`
  ].filter((line): line is string => Boolean(line));
}

export function bookBrief(file: BookFile | null, lessonPages: ReadonlyArray<number>): string {
  if (!file) return "";
  const { overview } = file;
  const chapters = overview.chapters.map((chapter, index) => {
    const line = chapter.line ? `: ${chapter.line}` : "";
    return `${index + 1}. ${chapter.title} (${pageSpan(chapter.firstPage, chapter.lastPage)})${line}`;
  });
  return [
    BRIEF_HEADING,
    ...bookFacts(overview),
    ...(chapters.length > 0 ? ["Chapters:", ...chapters] : []),
    ...whereTodaySits(overview, lessonPages)
  ].join("\n");
}

export function bookBriefForVoice(file: BookFile | null, lessonPages: ReadonlyArray<number>): string {
  if (!file) return "";
  const { overview } = file;
  const chapters = overview.chapters
    .slice(0, CHAPTERS_NAMED_TO_THE_VOICE)
    .map((chapter, index) => `${index + 1}. ${chapter.title} (from page ${chapter.firstPage})`);
  return [
    BRIEF_HEADING,
    ...bookFacts(overview),
    ...(chapters.length > 0 ? ["Chapters:", ...chapters] : []),
    ...whereTodaySits(overview, lessonPages),
    "When the learner asks where something is taught, answer from this list."
  ].join("\n");
}
