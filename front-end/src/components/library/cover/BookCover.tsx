import { coverDesign, coverTitleSize } from "@/lib/coverDesign";
import { cx } from "@/lib/uiClasses";
import { CoverArt } from "./CoverArt";

interface BookCoverProps {
  id: string;
  title: string;
  cover: string | null;
  className?: string;
}

const frame =
  "relative block h-(--book-height) w-(--book-width) flex-none select-none overflow-hidden rounded-s-[5px] rounded-e-[11px] border-2 border-night text-start";

export function BookCover({ id, title, cover, className }: BookCoverProps) {
  const { motif, colors } = coverDesign(title, id);
  return (
    <span className={cx(frame, className)} style={{ background: colors.paper, color: colors.ink }} aria-hidden>
      {cover ? (
        <img src={cover} alt="" draggable={false} className="h-full w-full object-cover object-top" />
      ) : (
        <>
          <CoverArt motif={motif} colors={colors} />
          <span
            dir="auto"
            className="absolute end-[6%] start-[15%] top-[7%] line-clamp-5 font-display font-black leading-[1.1] [overflow-wrap:anywhere]"
            style={{ fontSize: `calc(var(--book-width) * ${coverTitleSize(title)})` }}
          >
            {title}
          </span>
        </>
      )}
      <span className="absolute inset-y-0 start-0 w-[8%] border-e border-black/15 bg-black/15" />
    </span>
  );
}
