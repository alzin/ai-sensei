import { chapterSpans, type Book } from "@/lib/bookshelf";
import { ReadingBar } from "../ReadingBar";

export function ChapterProgress({ book }: { book: Book }) {
  const spans = chapterSpans(book);
  if (spans.length === 0) {
    return <ReadingBar progress={book.progress} className="h-[10px]! rounded-[4px]!" track="bg-night-soft" fill="bg-sun" />;
  }
  return (
    <div className="flex gap-1" aria-hidden>
      {spans.map(({ title, pages, read }, index) => (
        <span
          key={index}
          title={title}
          className="h-[10px] min-w-1 overflow-hidden rounded-[4px] bg-night-soft"
          style={{ flexGrow: pages, flexBasis: 0 }}
        >
          <span className="block h-full bg-sun" style={{ width: `${read * 100}%` }} />
        </span>
      ))}
    </div>
  );
}
