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

const PART_MS = 380;
const EXAMPLE_MS = 700;

export function BoardPattern({ block }: { block: PatternBlock }) {
  const start = block.heading ? HEADING_MS : 0;
  const afterParts = start + block.parts.length * PART_MS + 200;
  return (
    <>
      <BoardHeading text={block.heading} />
      <div className={patternRow} dir="auto">
        {block.parts.map((part, index) => (
          <Written
            key={index}
            text={part.text}
            delayMs={start + index * PART_MS}
            className={part.slot ? cx(patternSlot, handEdge) : patternWord}
          />
        ))}
      </div>
      {block.examples.length > 0 ? (
        <ul className={examples}>
          {block.examples.map((example, index) => (
            <li key={index} className="flex items-start gap-2.5">
              <Written text="→" delayMs={afterParts + index * EXAMPLE_MS} className={exampleMark} />
              <Written text={example} delayMs={afterParts + index * EXAMPLE_MS + 120} />
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}
