import { Loader2, MoreHorizontal, RotateCcw, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { Book } from "@/lib/bookshelf";
import { cx, ui } from "@/lib/uiClasses";

interface BookMenuProps {
  book: Book;
  deleting: boolean;
  onFromBeginning: () => void;
  onDelete: () => void;
}

const item = cx(
  "flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 text-start text-[0.9rem] font-semibold text-night hover:bg-panel",
  ui.focusAccent
);

export function BookMenu({ book, deleting, onFromBeginning, onDelete }: BookMenuProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      setOpen(false);
      root.current?.querySelector("button")?.focus();
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape, true);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape, true);
    };
  }, [open]);

  const choose = (action: () => void) => () => {
    setOpen(false);
    action();
  };

  return (
    <div ref={root} className="relative flex-none">
      <button
        type="button"
        disabled={deleting}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t("shelf.more", { title: book.title })}
        title={t("shelf.more", { title: book.title })}
        onClick={() => setOpen((value) => !value)}
        className={cx(ui.iconButton, "!min-h-11 w-11")}
      >
        {deleting ? <Loader2 size={18} className={ui.spin} aria-hidden /> : <MoreHorizontal size={20} aria-hidden />}
      </button>
      {open ? (
        <div
          ref={(menu) => menu?.scrollIntoView({ block: "nearest" })}
          role="menu"
          className="absolute bottom-[calc(100%+8px)] end-0 z-30 w-max min-w-[230px] rounded-2xl border-2 border-night bg-paper-strong p-1.5 shadow-[0_4px_0_var(--color-night)]"
        >
          {book.status === "new" ? null : (
            <button type="button" role="menuitem" className={item} onClick={choose(onFromBeginning)}>
              <RotateCcw size={17} aria-hidden /> {t("shelf.fromBeginning")}
            </button>
          )}
          <button
            type="button"
            role="menuitem"
            className={cx(item, "text-danger hover:bg-[oklch(0.96_0.04_28)]")}
            onClick={choose(onDelete)}
          >
            <Trash2 size={17} aria-hidden /> {t(book.starter ? "shelf.removeBook" : "shelf.deleteBook")}
          </button>
        </div>
      ) : null}
    </div>
  );
}
