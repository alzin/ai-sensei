import { ArrowDownWideNarrow, ChevronDown, LayoutList, LibraryBig, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { SHELF_FILTERS, SHELF_SORTS, type ShelfFilter, type ShelfLayout, type ShelfSort } from "@/lib/bookshelf";
import { cx, ui } from "@/lib/uiClasses";
import { useBookshelfStore } from "@/store/bookshelfStore";

const LAYOUTS: ReadonlyArray<{ layout: ShelfLayout; Icon: LucideIcon; label: "shelf.asShelves" | "shelf.asList" }> = [
  { layout: "shelf", Icon: LibraryBig, label: "shelf.asShelves" },
  { layout: "list", Icon: LayoutList, label: "shelf.asList" }
];

interface ShelfToolbarProps {
  counts: Record<ShelfFilter, number>;
  filter: ShelfFilter;
  onFilter: (filter: ShelfFilter) => void;
}

export function ShelfToolbar({ counts, filter, onFilter }: ShelfToolbarProps) {
  const { t } = useTranslation();
  const layout = useBookshelfStore((s) => s.layout);
  const sort = useBookshelfStore((s) => s.sort);
  const { setLayout, setSort } = useBookshelfStore.getState();

  return (
    <div className="mb-3 mt-5 flex flex-wrap items-center gap-x-4 gap-y-3">
      <h2 className="m-0 font-display text-[1.7rem] font-black leading-none text-night">{t("shelf.title")}</h2>

      <div
        role="group"
        aria-label={t("shelf.filterAria")}
        className="flex max-w-full gap-1 overflow-x-auto [scrollbar-width:none] max-md:order-last max-md:w-full"
      >
        {SHELF_FILTERS.map((each) => (
          <button
            key={each}
            type="button"
            aria-pressed={filter === each}
            onClick={() => onFilter(each)}
            className={cx(
              "inline-flex min-h-11 flex-none items-center gap-2 rounded-[13px] px-2.5 text-[0.94rem] font-bold transition-colors duration-150 lg:px-3.5",
              "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent",
              filter === each ? "bg-night text-paper-strong" : "text-muted hover:bg-panel hover:text-night"
            )}
          >
            {t(`shelf.filter.${each}`)}
            <span className="font-semibold tabular-nums opacity-75">{counts[each]}</span>
          </button>
        ))}
      </div>

      <div className="ms-auto flex items-center gap-3">
        <label className="relative flex items-center">
          <span className="sr-only">{t("shelf.sortAria")}</span>
          <select
            value={sort}
            onChange={(event) => setSort(event.target.value as ShelfSort)}
            className={cx(
              "min-h-11 cursor-pointer appearance-none rounded-xl bg-transparent pe-8 ps-3 text-[0.94rem] font-semibold text-night hover:bg-panel max-sm:w-11 max-sm:px-0 max-sm:text-transparent",
              ui.focusAccent
            )}
          >
            {SHELF_SORTS.map((each) => (
              <option key={each} value={each} className="text-night">
                {t(`shelf.sort.${each}`)}
              </option>
            ))}
          </select>
          <ChevronDown size={18} className="pointer-events-none absolute end-2 max-sm:hidden" aria-hidden />
          <ArrowDownWideNarrow size={20} className="pointer-events-none absolute start-3 sm:hidden" aria-hidden />
        </label>

        <div role="group" aria-label={t("shelf.layoutAria")} className="flex overflow-hidden rounded-[14px] border-2 border-night bg-paper-strong">
          {LAYOUTS.map(({ layout: each, Icon, label }) => (
            <button
              key={each}
              type="button"
              aria-pressed={layout === each}
              aria-label={t(label)}
              title={t(label)}
              onClick={() => setLayout(each)}
              className={cx(
                "grid h-10 w-11 place-items-center text-night focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent",
                layout === each ? "bg-sun" : "hover:bg-panel"
              )}
            >
              <Icon size={20} aria-hidden />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
