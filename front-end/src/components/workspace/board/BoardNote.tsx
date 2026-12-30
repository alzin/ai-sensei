import { useMemo } from "react";
import type { NoteBlock } from "@/lib/board/blocks";
import { seedFrom, sketchLine, sketchRing } from "@/lib/board/handDrawn";
import { badge, dash, line as lineClass, lines } from "@/styles/components/workspace/board";
import { BoardHeading, HEADING_MS } from "./BoardHeading";
import { Sketch, Written } from "./Sketch";

const LINE_MS = 620;
const BADGE = 32;

export function BoardNote({ block }: { block: NoteBlock }) {
  const start = block.heading ? HEADING_MS : 0;
  const marks = useMemo(
    () =>
      block.lines.map((text, index) =>
        block.numbered ? sketchRing(BADGE, seedFrom(text) + index) : sketchLine(2, 4, 18, 4, seedFrom(text), 3)
      ),
    [block.lines, block.numbered]
  );
  const List = block.numbered ? "ol" : "ul";
  return (
    <>
      <BoardHeading text={block.heading} />
      <List className={lines}>
        {block.lines.map((text, index) => {
          const delay = start + index * LINE_MS;
          return (
            <li key={index} className={lineClass}>
              {block.numbered ? (
                <span className={badge} aria-hidden>
                  <Sketch strokes={marks[index]!} width={BADGE} height={BADGE} delayMs={delay} className="absolute inset-0" />
                  <Written text={String(index + 1)} delayMs={delay + 120} />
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
}
