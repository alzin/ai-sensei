import { useEffect, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import { pagesFromEntry, shortChapterTitle, type Book } from "@/lib/bookshelf";
import { currentEntryIndex } from "@/lib/documentOutline";
import { chapterIndexes } from "@/lib/lessonRoute";
import { cx } from "@/lib/uiClasses";

interface ChapterListProps {
  book: Book;
  onPick: (pages: number[]) => void;
}

export function ChapterList({ book, onPick }: ChapterListProps) {
  const { t } = useTranslation();
  const scroller = useRef<HTMLUListElement | null>(null);
  const here = useRef<HTMLLIElement | null>(null);
  const chapters = useMemo(() => chapterIndexes(book.contents), [book.contents]);
  const current =
    book.status === "reading" ? currentEntryIndex(chapters.map((index) => book.contents[index]!), book.page) : -1;

  useEffect(() => {
    if (!scroller.current || !here.current) return;
    scroller.current.scrollTop = here.current.offsetTop - here.current.clientHeight;
  }, [chapters]);

  if (chapters.length === 0) {
    return (
      <p className="m-0 px-2.5 py-1 text-[0.86rem] leading-snug text-muted" role="status">
        {t(book.contentsPending ? "shelf.findingChapters" : "shelf.noChapters")}
      </p>
    );
  }

  return (
    <ul ref={scroller} className="scrollbar-doc relative m-0 min-h-0 flex-1 list-none overflow-y-auto p-0 pb-2">
      {chapters.map((entry, position) => {
        const { title, page } = book.contents[entry]!;
        const isHere = position === current;
        return (
          <li key={entry} ref={isHere ? here : undefined}>
            <button
              type="button"
              title={title}
              aria-current={isHere ? "true" : undefined}
              onClick={() => onPick(pagesFromEntry(book, entry))}
              className={cx(
                "flex min-h-9 w-full items-center gap-3 rounded-[10px] px-2.5 py-1.5 text-start text-[0.88rem]",
                "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent",
                isHere ? "bg-sun font-bold text-night" : "font-medium text-ink hover:bg-panel"
              )}
            >
              <span dir="auto" className="min-w-0 flex-1 truncate [text-align:match-parent]">
                {shortChapterTitle(title)}
              </span>
              <span className={cx("flex-none tabular-nums", isHere ? "text-night" : "text-muted")}>{page}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
