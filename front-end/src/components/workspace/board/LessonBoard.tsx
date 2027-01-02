import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import type { BoardBlock } from "@/lib/board/blocks";
import { slideTo } from "@/lib/board/slideTo";
import { cx } from "@/lib/uiClasses";
import { useBoardStore } from "@/store/boardStore";
import { board, boardAway, sheet, topFade } from "@/styles/components/workspace/board";
import { BoardCode } from "./BoardCode";
import { BoardDiagram } from "./BoardDiagram";
import { BoardGraph } from "./BoardGraph";
import { BoardMath } from "./BoardMath";
import { BoardNote } from "./BoardNote";
import { BoardPattern } from "./BoardPattern";
import { BoardQuestion } from "./BoardQuestion";
import { BoardSketch } from "./BoardSketch";
import { BoardTable } from "./BoardTable";

function BlockView({ block }: { block: BoardBlock }) {
  if (block.kind === "note") return <BoardNote block={block} />;
  if (block.kind === "diagram") return <BoardDiagram block={block} />;
  if (block.kind === "pattern") return <BoardPattern block={block} />;
  if (block.kind === "code") return <BoardCode block={block} />;
  if (block.kind === "table") return <BoardTable block={block} />;
  if (block.kind === "math") return <BoardMath block={block} />;
  if (block.kind === "graph") return <BoardGraph block={block} />;
  if (block.kind === "sketch") return <BoardSketch block={block} />;
  return <BoardQuestion block={block} />;
}

const SLIDE_MS = 650;

export function LessonBoard({ shown }: { shown: boolean }) {
  const { t } = useTranslation();
  const blocks = useBoardStore((s) => s.blocks);
  const surface = useRef<HTMLDivElement | null>(null);
  const page = useRef<HTMLDivElement | null>(null);
  const newest = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!surface.current || !page.current || !newest.current) return;
    const roomAbove = parseFloat(getComputedStyle(page.current).paddingTop) || 0;
    return slideTo(surface.current, newest.current.offsetTop - roomAbove, SLIDE_MS);
  }, [blocks.length]);

  return (
    <div
      ref={surface}
      className={cx(board, !shown && boardAway)}
      role="region"
      aria-label={t("board.title")}
      aria-hidden={!shown}
      data-lesson-board
    >
      <div className={topFade} aria-hidden />
      <div ref={page} className={sheet}>
        {blocks.map((block, index) => (
          <section
            key={block.id}
            ref={index === blocks.length - 1 ? newest : undefined}
            data-board-block={block.kind}
            dir="ltr"
          >
            <BlockView block={block} />
          </section>
        ))}
      </div>
    </div>
  );
}
