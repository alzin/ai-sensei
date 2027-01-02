import { ChevronDown, Play } from "lucide-react";
import type { CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import { pagesFromBeginning, type Book } from "@/lib/bookshelf";
import { cx, ui } from "@/lib/uiClasses";
import type { BookUpload } from "@/types";
import { shortButtonWords, startAria } from "../bookWords";
import { BookCover } from "../cover/BookCover";
import { PlaceLine } from "../PlaceLine";
import { ReadingBar } from "../ReadingBar";
import { bookElementId, startButton, type BookActions } from "./bookActions";
import { BookMenu } from "./BookMenu";
import { ChapterList } from "./ChapterList";
import { StarterCredit } from "./StarterCredit";

const SMALL_BOOK = { "--book-width": "44px", "--book-height": "60px" } as CSSProperties;

interface BookListProps {
  books: Book[];
  upload: BookUpload | null;
  actions: BookActions;
}

export function BookList({ books, upload, actions }: BookListProps) {
  return (
    <ul className="m-0 mb-8 grid list-none gap-2.5 p-0" style={SMALL_BOOK}>
      {upload ? <WaitingRow upload={upload} /> : null}
      {books.map((book) => (
        <BookRow key={book.id} book={book} actions={actions} />
      ))}
    </ul>
  );
}

const rowCard = "rounded-2xl border-2 border-night bg-paper-strong";

function WaitingRow({ upload }: { upload: BookUpload }) {
  const { t } = useTranslation();
  return (
    <li className={cx(rowCard, "grid gap-1.5 border-dashed px-4 py-3.5")} role="status">
      <b dir="auto" className="truncate [text-align:match-parent] font-display text-[1.02rem] font-extrabold text-night">
        {upload.title}
      </b>
      <span className="text-[0.84rem] text-muted">{t(upload.percent >= 100 ? "shelf.preparing" : "shelf.sending")}</span>
      <ReadingBar progress={upload.percent / 100} />
    </li>
  );
}

function BookRow({ book, actions }: { book: Book; actions: BookActions }) {
  const { t } = useTranslation();
  const open = actions.openId === book.id;
  const deleting = actions.deletingId === book.id;
  const chaptersId = `${bookElementId(book.id)}-chapters`;
  return (
    <li id={bookElementId(book.id)} className={cx(rowCard, deleting && "pointer-events-none opacity-55")}>
      <div className="flex items-center gap-2.5 p-2.5 sm:gap-3.5">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={open ? chaptersId : undefined}
          aria-label={t(open ? "shelf.closeBook" : "shelf.openBook", { title: book.title })}
          onClick={() => actions.onToggle(book)}
          className={cx("flex min-w-0 flex-1 items-center gap-3.5 rounded-xl text-start", ui.focusAccent)}
        >
          <BookCover id={book.id} title={book.title} cover={book.cover} />
          <span className="grid min-w-0 flex-1 gap-0.5">
            <b dir="auto" className="truncate [text-align:match-parent] font-display text-[1.02rem] font-extrabold text-night">
              {book.title}
            </b>
            <PlaceLine book={book} className="text-[0.84rem] text-muted" />
            <ReadingBar progress={book.progress} className="mt-1 max-w-[420px]" />
          </span>
          <ChevronDown
            size={18}
            aria-hidden
            className={cx("flex-none text-muted transition-transform duration-150 max-sm:hidden", open && "rotate-180")}
          />
        </button>
        <button
          type="button"
          aria-label={startAria(book, t)}
          onClick={() => actions.onStart(book)}
          className={cx(startButton, "h-11 min-w-11 rounded-xl px-3.5 text-[0.94rem] max-sm:px-0")}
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
      {open ? (
        <section
          id={chaptersId}
          aria-label={t("shelf.jump")}
          className="flex max-h-[280px] flex-col border-t-2 border-line px-3 pb-1 pt-2.5"
        >
          <ChapterList book={book} onPick={(pages) => actions.onStart(book, pages)} />
          {book.starter ? <StarterCredit card={book.starter} className="flex-none" /> : null}
        </section>
      ) : null}
    </li>
  );
}
