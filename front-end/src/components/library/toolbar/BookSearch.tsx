import { Search, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { cx, ui } from "@/lib/uiClasses";

interface BookSearchProps {
  query: string;
  onQuery: (query: string) => void;
}

const TYPING_PLACES = "input, textarea, select, [contenteditable]";

export function BookSearch({ query, onQuery }: BookSearchProps) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const focusOnSlash = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) return;
      if ((event.target as HTMLElement | null)?.closest?.(TYPING_PLACES)) return;
      event.preventDefault();
      input.current?.focus();
    };
    document.addEventListener("keydown", focusOnSlash);
    return () => document.removeEventListener("keydown", focusOnSlash);
  }, []);

  const clear = () => {
    onQuery("");
    input.current?.focus();
  };

  return (
    <label className="flex h-12 w-full cursor-text items-center gap-2.5 rounded-2xl border-2 border-night bg-white pe-1.5 ps-4 text-muted focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-accent/60">
      <Search size={19} strokeWidth={2.3} aria-hidden className="flex-none" />
      <input
        ref={input}
        type="text"
        inputMode="search"
        enterKeyHint="search"
        value={query}
        placeholder={t("shelf.search")}
        aria-label={t("shelf.search")}
        onChange={(event) => onQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") onQuery("");
        }}
        className="min-w-0 flex-1 bg-transparent text-[1rem] text-ink outline-none placeholder:text-muted"
      />
      {query ? (
        <button
          type="button"
          onClick={clear}
          aria-label={t("shelf.clearSearch")}
          title={t("shelf.clearSearch")}
          className={cx("grid h-9 w-9 flex-none place-items-center rounded-[10px] text-night hover:bg-panel", ui.focusAccent)}
        >
          <X size={18} aria-hidden />
        </button>
      ) : (
        <kbd
          aria-hidden
          className="hidden h-8 w-8 flex-none place-items-center rounded-[9px] bg-panel font-sans text-[0.92rem] font-bold text-ink any-pointer-fine:grid"
        >
          /
        </kbd>
      )}
    </label>
  );
}
