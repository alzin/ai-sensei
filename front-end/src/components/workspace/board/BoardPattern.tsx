import { useBoardPieces } from "@/hooks/useBoardPieces";
import type { PatternBlock } from "@/lib/board/blocks";
import { cx } from "@/lib/uiClasses";
import {
  exampleMark,
  examples,
  handEdge,
  patternRow,
  patternSlot,
  patternWord
} from "@/styles/components/workspace/board";
import { BoardHeading, HEADING_MS } from "./BoardHeading";
import { Written } from "./Sketch";

const PIECE_MS = 700;

export function BoardPattern({ block }: { block: PatternBlock }) {
  const start = block.heading ? HEADING_MS : 0;
  const pieces = block.parts.length + block.examples.length;
  const shown = useBoardPieces(block.id, pieces, PIECE_MS, start);
  const examplesShown = Math.max(0, shown - block.parts.length);
  return (
    <>
      <BoardHeading text={block.heading} />
      <div className={patternRow} dir="auto">
        {block.parts.slice(0, shown).map((part, index) => (
          <Written
            key={index}
            text={part.text}
            delayMs={index === 0 ? start : 0}
            className={part.slot ? cx(patternSlot, handEdge) : patternWord}
          />
        ))}
      </div>
      {examplesShown > 0 ? (
        <ul className={examples}>
          {block.examples.slice(0, examplesShown).map((example, index) => (
            <li key={index} className="flex items-start gap-2.5">
              <Written text="→" className={exampleMark} plain />
              <Written text={example} delayMs={120} />
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}
