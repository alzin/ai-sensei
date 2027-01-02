import { useTranslation } from "react-i18next";
import { chapterNow, shortChapterTitle, type Book } from "@/lib/bookshelf";
import { cx } from "@/lib/uiClasses";
import { placeWords } from "./bookWords";

interface PlaceLineProps {
  book: Book;
  className?: string;
}

export function PlaceLine({ book, className }: PlaceLineProps) {
  const { t } = useTranslation();
  const chapter = book.status === "reading" ? shortChapterTitle(chapterNow(book)) : "";
  return (
    <span className={cx("flex min-w-0 gap-x-3", className)}>
      <span className="flex-none font-semibold">{placeWords(book, t)}</span>
      {chapter ? (
        <span dir="auto" className="[text-align:match-parent] min-w-0 max-w-full truncate opacity-85">
          {chapter}
        </span>
      ) : null}
    </span>
  );
}
