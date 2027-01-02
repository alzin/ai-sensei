import { List, Play } from "lucide-react";
import type { CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import type { Book } from "@/lib/bookshelf";
import { cx, ui } from "@/lib/uiClasses";
import { lessonButtonWords, shortButtonWords } from "../bookWords";
import { BookCover } from "../cover/BookCover";
import { PlaceLine } from "../PlaceLine";
import { ChapterProgress } from "./ChapterProgress";
import { TeacherGreeting } from "./TeacherGreeting";

const HEADLINE = { reading: "shelf.pickUp", new: "shelf.ready", finished: "shelf.wellDone" } as const;
const GREETING = { reading: "shelf.greetReading", new: "shelf.greetNew", finished: "shelf.greetFinished" } as const;

const COVER_SIZE = {
  "--book-width": "clamp(84px, 24vw, 138px)",
  "--book-height": "calc(var(--book-width) * 1.375)"
} as CSSProperties;

const card = "@container min-w-0 overflow-hidden rounded-[28px] bg-night text-paper-strong";
const grid =
  "grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-4 p-5 @3xl:min-h-[240px] @3xl:grid-cols-[auto_minmax(0,1fr)_180px] @3xl:grid-rows-[1fr_auto] @3xl:gap-x-9 @3xl:gap-y-0 @3xl:p-6 @3xl:ps-9";
const title =
  "m-0 mt-1.5 line-clamp-2 text-balance pb-0.5 font-display text-[clamp(1.35rem,5.4vw,1.9rem)] font-black leading-[1.16] tracking-[-0.01em] @3xl:text-[2.1rem]";

interface ContinueCardProps {
  book: Book;
  onStart: () => void;
  onShowChapters: () => void;
}

export function ContinueCard({ book, onStart, onShowChapters }: ContinueCardProps) {
  const { t } = useTranslation();
  return (
    <section className={card} aria-label={t(HEADLINE[book.status])}>
      <div className={grid}>
        <TeacherGreeting words={t(GREETING[book.status], { page: book.page })} />

        <div className="self-center @3xl:row-span-2" style={COVER_SIZE}>
          <BookCover
            id={book.id}
            title={book.title}
            cover={book.cover}
            className="-rotate-4 shadow-[5px_0_0_-1px_#fff,0_18px_40px_rgb(0_0_0/0.45)] rtl:rotate-4 rtl:shadow-[-5px_0_0_-1px_#fff,0_18px_40px_rgb(0_0_0/0.45)]"
          />
        </div>

        <div className="min-w-0 self-center @3xl:self-end">
          <p className="m-0 text-[0.9rem] font-bold text-sun">{t(HEADLINE[book.status])}</p>
          <h2 className={cx(title, "[text-align:match-parent]")} dir="auto" title={book.title}>
            {book.title}
          </h2>
          <PlaceLine
            book={book}
            className="mb-3 mt-1 flex-wrap text-[0.98rem] text-[oklch(0.9_0.02_277)] @3xl:flex-nowrap @[56rem]:pe-[172px]"
          />
          <div className="max-w-[520px] @[56rem]:pe-[172px]">
            <ChapterProgress book={book} />
          </div>
        </div>

        <div className="col-span-full flex flex-wrap gap-3 @3xl:col-span-1 @3xl:col-start-2 @3xl:pt-4 @[56rem]:pe-[160px]">
          <button type="button" onClick={onStart} className={cx(ui.gameSunOnDark, "max-sm:flex-1")}>
            <Play size={16} fill="currentColor" aria-hidden className="rtl:-scale-x-100" />
            <span className="max-sm:hidden">{lessonButtonWords(book, t)}</span>
            <span className="sm:hidden">{shortButtonWords(book, t)}</span>
          </button>
          <button
            type="button"
            onClick={onShowChapters}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border-2 border-[oklch(0.5_0.06_277)] px-4 font-display text-[1rem] font-extrabold text-paper-strong transition-colors duration-150 hover:bg-night-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sun"
          >
            <List size={19} aria-hidden />
            {t("shelf.chapters")}
          </button>
        </div>
      </div>
    </section>
  );
}

export function FirstBookCard() {
  const { t } = useTranslation();
  return (
    <section className={card}>
      <div className={cx(grid, "grid-cols-1! @3xl:grid-cols-[0_minmax(0,1fr)_180px]!")}>
        <TeacherGreeting words={t("shelf.greetEmpty")} />
        <div className="min-w-0 self-center @3xl:-ms-9 @3xl:col-start-2 @3xl:row-span-2 @3xl:max-w-[30ch] @5xl:max-w-[42ch]">
          <h2 className={cx(title, "line-clamp-none!")}>{t("shelf.emptyTitle")}</h2>
          <p className="m-0 mt-3 text-[1rem] leading-relaxed text-[oklch(0.86_0.02_277)]">{t("shelf.emptyBody")}</p>
        </div>
      </div>
    </section>
  );
}
