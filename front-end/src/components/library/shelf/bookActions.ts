import type { Book } from "@/lib/bookshelf";
import { cx, ui } from "@/lib/uiClasses";

export interface BookActions {
  openId: string | null;
  deletingId: string | null;
  onToggle: (book: Book) => void;
  onStart: (book: Book, pages?: number[]) => void;
  onDelete: (book: Book) => void;
}

export const startButton = cx(
  "inline-flex flex-none items-center justify-center gap-2 border-2 border-accent-ink bg-accent font-display font-extrabold text-white transition-[filter,transform,box-shadow] duration-100 hover:brightness-110",
  ui.focusAccent
);

export const bookElementId = (id: string): string => `book-${id}`;
