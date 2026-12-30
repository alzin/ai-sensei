import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import type { BoardBlock } from "@/lib/board/blocks";
import { useBoardStore } from "@/store/boardStore";
import { block as blockClass, board, sheet, topFade } from "@/styles/components/workspace/board";
import { BoardCode } from "./BoardCode";
import { BoardDiagram } from "./BoardDiagram";
import { BoardNote } from "./BoardNote";
import { BoardPattern } from "./BoardPattern";
import { BoardQuestion } from "./BoardQuestion";

function BlockView({ block }: { block: BoardBlock }) {
  if (block.kind === "note") return <BoardNote block={block} />;
  if (block.kind === "diagram") return <BoardDiagram block={block} />;
  if (block.kind === "pattern") return <BoardPattern block={block} />;
  if (block.kind === "code") return <BoardCode block={block} />;
  return <BoardQuestion block={block} />;
}

export function LessonBoard() {
  const { t } = useTranslation();
  const blocks = useBoardStore((s) => s.blocks);
  const newest = useRef<HTMLElement | null>(null);

  useEffect(() => {
    newest.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [blocks.length]);

  return (
    <div className={board} role="region" aria-label={t("board.title")} data-lesson-board>
      <div className={topFade} aria-hidden />
      <div className={sheet}>
        {blocks.map((block, index) => (
          <section
            key={block.id}
            ref={index === blocks.length - 1 ? newest : undefined}
            className={blockClass}
            data-board-block={block.kind}
          >
            <BlockView block={block} />
          </section>
        ))}
      </div>
    </div>
  );
}
