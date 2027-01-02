import { Lightbulb, Star, TriangleAlert } from "lucide-react";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useBoardPieces } from "@/hooks/useBoardPieces";
import { useSpokenPiece } from "@/hooks/useSpokenPiece";
import { writingDirection, type NoteBlock } from "@/lib/board/blocks";
import { seedFrom, sketchLine, sketchRing } from "@/lib/board/handDrawn";
import { cx } from "@/lib/uiClasses";
import {
  badge,
  dash,
  handEdge,
  line as lineClass,
  lineBig,
  lines,
  markLabel,
  markTones,
  marked,
  piece,
  pieceSpoken
} from "@/styles/components/workspace/board";
import { BoardHeading, HEADING_MS } from "./BoardHeading";
import { Sketch, Written } from "./Sketch";

const LINE_MS = 950;
const BADGE = 32;

const MARKS = {
  important: { Icon: Star, label: "board.important" },
  warning: { Icon: TriangleAlert, label: "board.warning" },
  tip: { Icon: Lightbulb, label: "board.tip" }
} as const;

export function BoardNote({ block }: { block: NoteBlock }) {
  const { t } = useTranslation();
  const start = block.heading ? HEADING_MS : 0;
  const shown = useBoardPieces(block.id, block.lines.length, LINE_MS, start);
  const spoken = useSpokenPiece(block.id, shown);
  const marks = useMemo(
    () =>
      block.lines.map((text, index) =>
        block.numbered ? sketchRing(BADGE, seedFrom(text) + index) : sketchLine(2, 4, 18, 4, seedFrom(text), 3)
      ),
    [block.lines, block.numbered]
  );
  const direction = writingDirection([block.heading, ...block.lines]);
  const List = block.numbered ? "ol" : "ul";
  const body = (
    <>
      <BoardHeading text={block.heading} />
      <List className={lines} dir={direction}>
        {block.lines.slice(0, shown).map((text, index) => {
          const delay = index === 0 ? start : 0;
          return (
            <li key={index} className={cx(block.big ? lineBig : lineClass, piece, index === spoken && pieceSpoken)}>
              {block.numbered ? (
                <span className={badge} aria-hidden>
                  <Sketch strokes={marks[index]!} width={BADGE} height={BADGE} delayMs={delay} className="absolute inset-0" />
                  <Written text={String(index + 1)} delayMs={delay + 120} plain />
                </span>
              ) : (
                <Sketch strokes={marks[index]!} width={20} height={8} delayMs={delay} className={dash} />
              )}
              <Written text={text} delayMs={delay + 160} />
            </li>
          );
        })}
      </List>
    </>
  );
  if (block.mark === "none") return body;
  const { Icon, label } = MARKS[block.mark];
  const tone = markTones[block.mark];
  return (
    <div className={cx(marked, handEdge, tone.box)} dir={direction}>
      <p className={cx(markLabel, tone.label)}>
        <Icon size={15} strokeWidth={2.6} aria-hidden />
        {t(label)}
      </p>
      {body}
    </div>
  );
}
