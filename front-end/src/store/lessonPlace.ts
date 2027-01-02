import type { OutlineEntry } from "@/lib/documentOutline";
import {
  partFrom,
  placeAfterPart,
  placeAfterRoute,
  routeAround,
  type LessonPlace,
  type LessonRoute
} from "@/lib/lessonRoute";
import { describeBook, findBookPlace } from "@/services/bookApi";
import { prepareLessonPages } from "@/services/documentsApi";
import type { LessonPlanRequest } from "@/services/lessonPlanApi";
import { lessonPlans } from "@/services/live/lessonPlans";
import { useDocumentStore } from "./documentStore";
import { lessonBrain } from "./lessonCall";
import { useOutlineStore } from "./outlineStore";
import { useSessionStore } from "./sessionStore";

export type LessonRestart = "pages" | "settings" | "onward" | "jump";

interface OpenBook {
  documentId: string;
  pageCount: number;
  entries: OutlineEntry[];
}

const pagesBeingPrepared = new Map<string, Promise<void>>();
let describedBook = "";
let plannedAhead = "";

function openBook(): OpenBook | null {
  const loaded = useDocumentStore.getState().loadedDocument;
  if (!loaded) return null;
  return {
    documentId: loaded.document.id,
    pageCount: loaded.document.pageCount,
    entries: useOutlineStore.getState().entries
  };
}

export function routeOfLesson(): LessonRoute | null {
  const book = openBook();
  if (!book) return null;
  const session = useSessionStore.getState();
  return session.lessonRoute ?? routeAround(book.entries, Math.min(...session.selectedPages), book.pageCount);
}

export function nextPartPlace(): LessonPlace | null {
  const route = routeOfLesson();
  return route ? placeAfterPart(route, useSessionStore.getState().selectedPages) : null;
}

export function nextChapterPlace(): LessonPlace | null {
  const book = openBook();
  const route = routeOfLesson();
  return book && route ? placeAfterRoute(book.entries, route, book.pageCount) : null;
}

export function describeOpenBook(): void {
  const book = openBook();
  const contentsLookedFor = useOutlineStore.getState().source !== null;
  if (!book || !contentsLookedFor) return;
  const key = `${book.documentId}:${book.entries.length}`;
  if (key === describedBook) return;
  describedBook = key;
  void describeBook(book.documentId, book.entries, lessonBrain());
}

function pagesReady(documentId: string, pages: number[]): Promise<void> {
  const key = JSON.stringify([documentId, pages]);
  const underWay = pagesBeingPrepared.get(key);
  if (underWay) return underWay;
  const ready = prepareLessonPages(documentId, pages)
    .then(() => undefined)
    .finally(() => pagesBeingPrepared.delete(key));
  pagesBeingPrepared.set(key, ready);
  return ready;
}

function planRequestFor(documentId: string, pages: number[]): LessonPlanRequest {
  const session = useSessionStore.getState();
  return {
    documentId,
    selectedPages: pages,
    language: session.speechLanguage,
    teacherAsks: session.teacherAsks,
    brain: lessonBrain()
  };
}

export function planNextPartAhead(): void {
  const book = openBook();
  const place = nextPartPlace();
  if (!book || !place) return;
  const pages = partFrom(place.route, place.page);
  const key = JSON.stringify([book.documentId, pages]);
  if (key === plannedAhead) return;
  plannedAhead = key;
  const request = planRequestFor(book.documentId, pages);
  void pagesReady(book.documentId, pages)
    .then(() => lessonPlans.outline(request))
    .then((outline) => (outline ? lessonPlans.step({ ...request, outline, step: 1 }) : null))
    .catch(() => {
      if (plannedAhead === key) plannedAhead = "";
    });
}

export function getLessonPlaceReady(place: LessonPlace): void {
  const book = openBook();
  if (book) void pagesReady(book.documentId, partFrom(place.route, place.page)).catch(() => undefined);
}

export async function openLessonPlace(place: LessonPlace): Promise<boolean> {
  const book = openBook();
  if (!book) return false;
  const pages = partFrom(place.route, place.page);
  try {
    await pagesReady(book.documentId, pages);
  } catch {
    return false;
  }
  if (openBook()?.documentId !== book.documentId) return false;
  useSessionStore.getState().showLessonPart(pages, place.route);
  useDocumentStore.getState().jumpToPage(pages[0]!);
  describeOpenBook();
  return true;
}

export async function findLessonPlace(wanted: string): Promise<LessonPlace | null> {
  const book = openBook();
  if (!book || !wanted.trim()) return null;
  const found = await findBookPlace({
    documentId: book.documentId,
    wanted,
    selectedPages: useSessionStore.getState().selectedPages,
    contents: book.entries,
    brain: lessonBrain()
  });
  if (!found || openBook()?.documentId !== book.documentId) return null;
  const { startPage, ...route } = found;
  return { route, page: startPage };
}
