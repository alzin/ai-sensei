import { useMemo } from "react";
import { writingDirection } from "@/lib/board/blocks";
import { seedFrom, sketchLine } from "@/lib/board/handDrawn";
import { heading as headingClass, underline } from "@/styles/components/workspace/board";
import { Sketch, Written } from "./Sketch";

export const HEADING_MS = 700;

export function BoardHeading({ text }: { text: string }) {
  const strokes = useMemo(() => sketchLine(3, 6, 297, 6, seedFrom(text), 5), [text]);
  if (!text) return null;
  return (
    <header dir={writingDirection([text])}>
      <h3 className={headingClass}>
        <Written text={text} />
      </h3>
      <Sketch strokes={strokes} width={300} height={12} delayMs={HEADING_MS - 160} stretch className={underline} />
    </header>
  );
}
