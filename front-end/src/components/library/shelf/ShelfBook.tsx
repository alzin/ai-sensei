import { Play } from "lucide-react";
import { useTranslation } from "react-i18next";
import { pagesFromBeginning, type Book } from "@/lib/bookshelf";
import { cx } from "@/lib/uiClasses";
import { placeWords, shortButtonWords, startAria } from "../bookWords";
import { BookCover } from "../cover/BookCover";
import { PlaceLine } from "../PlaceLine";
import { ReadingBar } from "../ReadingBar";
import { bookElementId, startButton, type BookActions } from "./bookActions";
import { BookMenu } from "./BookMenu";
import { ChapterList } from "./ChapterList";
import { StarterCredit } from "./StarterCredit";

interface ShelfBookProps {
  book: Book;
  actions: BookActions;
}

const pageEdges =
  "shadow-[5px_0_0_-1px_#fff,6px_0_0_0_var(--color-night)] rtl:shadow-[-5px_0_0_-1px_#fff,-6px_0_0_0_var(--color-night)]";

export function ShelfBook({ book, actions }: ShelfBookProps) {
  const { t } = useTranslation();
  const open = actions.openId === book.id;
  const deleting = actions.deletingId === book.id;
  const chaptersId = `${bookElementId(book.id)}-chapters`;

  return (
    <li
      id={bookElementId(book.id)}
      className={cx(
        "group relative grid min-w-0 grid-rows-[calc(var(--book-height)+16px)_auto] justify-items-center",
        open && "col-span-2",
        deleting && "pointer-events-none opacity-55"
      )}
    >
      <div className={cx("flex max-w-full self-end", open && "drop-shadow-[0_10px_14px_oklch(0.2_0.03_60/0.22)]")}>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={open ? chaptersId : undefined}
          aria-label={t(open ? "shelf.closeBook" : "shelf.openBook", { title: book.title })}
          onClick={() => actions.onToggle(book)}
          className={cx(
            "rounded-e-[11px] rounded-s-[5px] focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-accent",
            !open && "after:absolute after:inset-0 after:content-['']"
          )}
        >
          <BookCover
            id={book.id}
            title={book.title}
            cover={book.cover}
            className={
              open
                ? "rounded-e-none border-e"
                : cx(pageEdges, "transition-transform duration-200 ease-out group-hover:-translate-y-2")
            }
          />
        </button>
        {open ? (
          <section
            id={chaptersId}
            aria-label={t("shelf.jump")}
            className="flex h-(--book-height) w-[min(280px,calc(var(--slot-width)*2-var(--book-width)-12px))] min-w-0 animate-leaf-open flex-col rounded-e-[11px] border-2 border-s border-night bg-[linear-gradient(90deg,oklch(0.91_0.02_86),var(--color-paper-strong)_20px)] pb-0 pe-1.5 ps-3.5 pt-3 ltr:origin-left rtl:origin-right rtl:bg-[linear-gradient(270deg,oklch(0.91_0.02_86),var(--color-paper-strong)_20px)]"
          >
            <h3 className="m-0 flex-none px-2.5 pb-1.5 font-display text-[1rem] font-extrabold text-night">
              {t("shelf.jump")}
            </h3>
            <ChapterList book={book} onPick={(pages) => actions.onStart(book, pages)} />
            {book.starter ? <StarterCredit card={book.starter} className="flex-none" /> : null}
          </section>
        ) : null}
      </div>

      {open ? (
        <div className="relative z-10 mt-[11px] flex w-[min(440px,calc(100%-12px))] animate-board-appear items-center gap-2.5 rounded-[13px] border-2 border-night bg-sun p-3 ps-4">
          <span className="grid min-w-0 flex-1 gap-0.5">
            <b dir="auto" className="truncate [text-align:match-parent] font-display text-[1.06rem] font-extrabold text-night" title={book.title}>
              {book.title}
            </b>
            <PlaceLine book={book} className="text-[0.84rem] text-night" />
            <ReadingBar progress={book.progress} className="mt-1" track="bg-[oklch(0.79_0.13_92)]" fill="bg-night" />
          </span>
          <button
            type="button"
            aria-label={startAria(book, t)}
            onClick={() => actions.onStart(book)}
            className={cx(startButton, "min-h-11 rounded-xl px-3.5 text-[0.96rem] shadow-[0_3px_0_var(--color-accent-ink)] active:translate-y-[3px] active:shadow-none max-sm:px-3")}
          >
            <Play size={15} fill="currentColor" aria-hidden className="rtl:-scale-x-100" />
            <span className="max-sm:sr-only">{shortButtonWords(book, t)}</span>
          </button>
          <BookMenu
            book={book}
            deleting={deleting}
            onFromBeginning={() => actions.onStart(book, pagesFromBeginning(book))}
            onDelete={() => actions.onDelete(book)}
          />
        </div>
      ) : (
        <div className="relative mt-[11px] grid w-[min(216px,calc(100%-12px))] grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2.5 rounded-[13px] border-2 border-night bg-paper-strong p-3 ps-3.5">
          <b dir="auto" className="col-span-2 truncate [text-align:match-parent] font-display text-[1rem] font-extrabold text-night" title={book.title}>
            {book.title}
          </b>
          <span className="grid min-w-0">
            <span className="truncate text-[0.82rem] text-muted">{placeWords(book, t)}</span>
            <ReadingBar progress={book.progress} className="mt-1.5" />
          </span>
          <button
            type="button"
            aria-label={startAria(book, t)}
            title={startAria(book, t)}
            onClick={() => actions.onStart(book)}
            className={cx(startButton, "relative z-10 mt-1 h-11 w-11 rounded-[13px]")}
          >
            <Play size={17} fill="currentColor" aria-hidden className="rtl:-scale-x-100" />
          </button>
        </div>
      )}
    </li>
  );
}
