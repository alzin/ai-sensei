import type { TFunction } from "i18next";
import type { Book } from "@/lib/bookshelf";

export function placeWords(book: Book, t: TFunction): string {
  if (book.status === "finished") return t("shelf.finished");
  if (book.status === "new") return t("shelf.newBook", { pages: t("library.page", { count: book.pageCount }) });
  return t("shelf.place", { page: book.page, count: book.pageCount });
}

const LESSON_BUTTON = {
  reading: "shelf.continueLesson",
  new: "shelf.startLesson",
  finished: "shelf.lessonAgain"
} as const;

const SHORT_BUTTON = {
  reading: "shelf.continue",
  new: "shelf.start",
  finished: "shelf.again"
} as const;

export const lessonButtonWords = (book: Book, t: TFunction): string => t(LESSON_BUTTON[book.status]);

export const shortButtonWords = (book: Book, t: TFunction): string => t(SHORT_BUTTON[book.status]);

export const startAria = (book: Book, t: TFunction): string =>
  t(book.status === "reading" ? "shelf.continueAria" : "shelf.startAria", { title: book.title });
