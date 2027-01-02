import { useEffect, useState } from "react";
import { useBoardPieces } from "@/hooks/useBoardPieces";
import { useSpokenPiece } from "@/hooks/useSpokenPiece";
import type { MathBlock } from "@/lib/board/blocks";
import { mathRenderer, type MathRenderer } from "@/lib/board/math";
import { startAfter } from "@/lib/board/timing";
import { cx } from "@/lib/uiClasses";
import {
  mathInk,
  mathNote,
  mathPlain,
  mathStep,
  mathSteps,
  piece,
  pieceSpoken
} from "@/styles/components/workspace/board";
import { BoardHeading, HEADING_MS } from "./BoardHeading";
import { Written } from "./Sketch";

const STEP_MS = 1500;
const NOTE_AFTER_MS = 420;

export function BoardMath({ block }: { block: MathBlock }) {
  const [render, setRender] = useState<MathRenderer | null>(null);
  const start = block.heading ? HEADING_MS : 0;
  const shown = useBoardPieces(block.id, block.steps.length, STEP_MS, start);
  const spoken = useSpokenPiece(block.id, shown);

  useEffect(() => {
    let wanted = true;
    void mathRenderer().then((renderer) => {
      if (wanted) setRender(() => renderer);
    });
    return () => {
      wanted = false;
    };
  }, []);

  return (
    <>
      <BoardHeading text={block.heading} />
      <ol className={mathSteps}>
        {render
          ? block.steps.slice(0, shown).map((step, index) => {
              const delay = index === 0 ? start : 0;
              const markup = render(step.math);
              return (
                <li key={index} className={cx(mathStep, piece, index === spoken && pieceSpoken)}>
                  {markup ? (
                    <span
                      dir="ltr"
                      className={cx(mathInk, "animate-board-write")}
                      style={startAfter(delay)}
                      dangerouslySetInnerHTML={{ __html: markup }}
                    />
                  ) : (
                    <Written text={step.math} delayMs={delay} className={mathPlain} plain />
                  )}
                  {step.note ? <Written text={step.note} delayMs={delay + NOTE_AFTER_MS} className={mathNote} /> : null}
                </li>
              );
            })
          : null}
      </ol>
    </>
  );
}
