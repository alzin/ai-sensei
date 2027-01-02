import type { CSSProperties } from "react";
import { useElementWidth } from "@/hooks/useElementWidth";
import { shelvesOf, type Book } from "@/lib/bookshelf";
import type { BookUpload } from "@/types";
import type { BookActions } from "./bookActions";
import { Plank } from "./Plank";
import { ShelfBook } from "./ShelfBook";
import { ShelfPlant } from "./ShelfPlant";
import { WaitingBook } from "./WaitingBook";

const SLOT_WIDTH_PX = 206;
const FEWEST_COLUMNS = 2;
const WIDEST_BOOK_PX = 160;
const BOOK_MARGIN_PX = 28;
const BOOK_HEIGHT_TO_WIDTH = 1.375;
const WAITING_ID = "waiting";

interface ShelvesProps {
  books: Book[];
  upload: BookUpload | null;
  loading: boolean;
  actions: BookActions;
}

export function Shelves({ books, upload, loading, actions }: ShelvesProps) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const columns = Math.max(FEWEST_COLUMNS, Math.floor(width / SLOT_WIDTH_PX));
  const slotWidth = width / columns;
  const bookWidth = Math.min(WIDEST_BOOK_PX, Math.round(slotWidth - BOOK_MARGIN_PX));
  const sizes = {
    "--slot-width": `${slotWidth}px`,
    "--book-width": `${bookWidth}px`,
    "--book-height": `${Math.round(bookWidth * BOOK_HEIGHT_TO_WIDTH)}px`
  } as CSSProperties;

  const byId = new Map(books.map((book) => [book.id, book]));
  const ids = [...(upload ? [WAITING_ID] : []), ...books.map((book) => book.id)];
  const rows = ids.length > 0 ? shelvesOf(ids, columns, actions.openId) : [[]];

  const slotsTaken = (row: string[]) => row.length + (actions.openId && row.includes(actions.openId) ? 1 : 0);

  return (
    <div ref={ref} style={sizes}>
      {width === 0
        ? null
        : loading
          ? <BlankShelf columns={columns} />
          : rows.map((row, index) => (
              <Plank key={index} columns={columns}>
                {row.map((id) =>
                  id === WAITING_ID && upload ? (
                    <WaitingBook key={id} upload={upload} />
                  ) : (
                    <ShelfBook key={id} book={byId.get(id)!} actions={actions} />
                  )
                )}
                {index === rows.length - 1 && slotsTaken(row) < columns ? <ShelfPlant column={columns} /> : null}
              </Plank>
            ))}
    </div>
  );
}

function BlankShelf({ columns }: { columns: number }) {
  return (
    <Plank columns={columns}>
      {Array.from({ length: Math.min(columns, 4) }, (_, index) => (
        <li key={index} className="grid grid-rows-[calc(var(--book-height)+16px)_auto] justify-items-center" aria-hidden>
          <span className="h-(--book-height) w-(--book-width) animate-pulse self-end rounded-e-[11px] rounded-s-[5px] border-2 border-line bg-panel" />
          <span className="relative mt-[11px] h-[86px] w-[min(216px,calc(100%-12px))] rounded-[13px] border-2 border-line bg-paper-strong" />
        </li>
      ))}
    </Plank>
  );
}
