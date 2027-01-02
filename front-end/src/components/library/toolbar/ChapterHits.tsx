import { BookOpen } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ChapterHit } from "@/lib/bookshelf";
import { cx, ui } from "@/lib/uiClasses";

interface ChapterHitsProps {
  hits: ChapterHit[];
  onPick: (hit: ChapterHit) => void;
}

export function ChapterHits({ hits, onPick }: ChapterHitsProps) {
  const { t } = useTranslation();
  if (hits.length === 0) return null;
  return (
    <section aria-label={t("shelf.hits")} className="mt-1">
      <h2 className="m-0 mb-3 font-display text-[1.7rem] font-black leading-none text-night">{t("shelf.hits")}</h2>
      <ul className="m-0 grid list-none gap-2 p-0 sm:grid-cols-2 xl:grid-cols-4">
        {hits.map((hit) => (
          <li key={`${hit.bookId}-${hit.entry}`}>
            <button
              type="button"
              onClick={() => onPick(hit)}
              className={cx(
                "flex h-full min-h-[62px] w-full items-center gap-3 rounded-2xl border-2 border-line bg-paper-strong px-3.5 py-2.5 text-start transition-colors duration-150 hover:border-night",
                ui.focusAccent
              )}
            >
              <BookOpen size={19} className="flex-none text-accent" aria-hidden />
              <span className="grid min-w-0">
                <b dir="auto" className="truncate [text-align:match-parent] text-[0.94rem] font-bold text-night">
                  {hit.title}
                </b>
                <span className="truncate text-[0.82rem] text-muted">
                  {t("shelf.hitPlace", { book: hit.bookTitle, page: hit.page })}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
