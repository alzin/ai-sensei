import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { toBook, type Book } from "@/lib/bookshelf";
import { useBookshelfStore } from "@/store/bookshelfStore";
import { useDocumentStore } from "@/store/documentStore";
import { useSessionStore } from "@/store/sessionStore";
import { useLooksInside } from "./useLooksInside";
import { useStarterContents } from "./useStarterContents";

export function useBooks(): Book[] {
  const { t } = useTranslation();
  const library = useDocumentStore((s) => s.library);
  const details = useBookshelfStore((s) => s.details);
  const bookmarks = useSessionStore((s) => s.lessonBookmarks);
  const finished = useSessionStore((s) => s.finishedBooks);
  const untitled = t("library.untitled");
  useLooksInside(library);
  useStarterContents(library);

  return useMemo(
    () => library.map((doc) => toBook(doc, { bookmarks, finished }, details[doc.id], untitled)),
    [library, details, bookmarks, finished, untitled]
  );
}
