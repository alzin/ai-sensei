import { ChevronDown, ChevronRight, Search } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  ancestorIndexes,
  hasSubsections,
  matchingIndexes,
  visibleIndexes,
  type OutlineEntry
} from "@/lib/documentOutline";
import { cx } from "@/lib/uiClasses";
import {
  chevron,
  chevronSpacer,
  emptyNote,
  list,
  pageNumber,
  row,
  rowCurrent,
  rowTitle,
  searchBox,
  searchInput
} from "@/styles/components/workspace/contents";

const SEARCH_FROM_ENTRIES = 9;
const ALL_OPEN_UP_TO_ENTRIES = 24;
const INDENT_PX = 14;

interface ContentsListProps {
  entries: OutlineEntry[];
  currentIndex: number;
  onPick: (index: number) => void;
  renderAction?: (index: number) => ReactNode;
}

function openAtStart(entries: OutlineEntry[], currentIndex: number): Set<number> {
  if (entries.length <= ALL_OPEN_UP_TO_ENTRIES) return new Set(entries.keys());
  return new Set(currentIndex >= 0 ? ancestorIndexes(entries, currentIndex) : []);
}

export function ContentsList({ entries, currentIndex, onPick, renderAction }: ContentsListProps) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(() => openAtStart(entries, currentIndex));
  const listRef = useRef<HTMLDivElement | null>(null);
  const currentRef = useRef<HTMLDivElement | null>(null);

  const searching = query.trim().length > 0;
  const shown = useMemo(
    () => (searching ? matchingIndexes(entries, query) : visibleIndexes(entries, open)),
    [entries, query, searching, open]
  );

  useEffect(() => {
    const scroller = listRef.current;
    const current = currentRef.current;
    if (!scroller || !current) return;
    scroller.scrollTop = current.offsetTop - scroller.clientHeight / 2 + current.clientHeight / 2;
  }, []);

  const toggle = (index: number) => {
    setOpen((previous) => {
      const next = new Set(previous);
      if (!next.delete(index)) next.add(index);
      return next;
    });
  };

  return (
    <>
      {entries.length >= SEARCH_FROM_ENTRIES ? (
        <label className={searchBox}>
          <Search size={15} aria-hidden />
          <input
            type="search"
            className={searchInput}
            value={query}
            placeholder={t("contents.search")}
            aria-label={t("contents.search")}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
      ) : null}

      <div ref={listRef} className={list}>
        {shown.length === 0 ? <p className={emptyNote}>{t("contents.noMatch", { query: query.trim() })}</p> : null}
        {shown.map((index) => {
          const entry = entries[index]!;
          const isCurrent = index === currentIndex;
          const expandable = !searching && hasSubsections(entries, index);
          const isOpen = open.has(index);
          return (
            <div
              key={index}
              ref={isCurrent ? currentRef : undefined}
              className={cx(row, isCurrent && rowCurrent)}
              style={{ paddingInlineStart: searching ? 0 : (entry.level - 1) * INDENT_PX }}
            >
              {expandable ? (
                <button
                  type="button"
                  className={chevron}
                  aria-expanded={isOpen}
                  aria-label={t(isOpen ? "contents.collapse" : "contents.expand", { title: entry.title })}
                  onClick={() => toggle(index)}
                >
                  {isOpen ? <ChevronDown size={15} aria-hidden /> : <ChevronRight size={15} aria-hidden />}
                </button>
              ) : (
                <span className={chevronSpacer} aria-hidden />
              )}
              <button
                type="button"
                className={cx(rowTitle, entry.level === 1 && "font-bold", isCurrent && "font-extrabold")}
                aria-current={isCurrent ? "true" : undefined}
                onClick={() => onPick(index)}
              >
                <span dir="auto" className="min-w-0 flex-1 text-start [overflow-wrap:anywhere]">
                  {entry.title}
                </span>
                <span className={pageNumber}>{entry.page}</span>
              </button>
              {renderAction?.(index)}
            </div>
          );
        })}
      </div>
    </>
  );
}
