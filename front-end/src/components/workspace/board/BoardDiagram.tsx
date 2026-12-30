import { useMemo } from "react";
import { useBoardPieces } from "@/hooks/useBoardPieces";
import { useElementWidth } from "@/hooks/useElementWidth";
import type { DiagramBlock } from "@/lib/board/blocks";
import { layoutDiagram, type DiagramArrow } from "@/lib/board/diagramLayout";
import { seedFrom, sketchArrow, sketchBox } from "@/lib/board/handDrawn";
import { cx } from "@/lib/uiClasses";
import { arrowLabel, diagram, diagramLabel, diagramMarked, handEdge } from "@/styles/components/workspace/board";
import { BoardHeading, HEADING_MS } from "./BoardHeading";
import { Sketch, Written } from "./Sketch";

const NODE_MS = 900;
const ARROW_AFTER_BOX_MS = 260;
const WIDEST = 680;
const NARROWEST = 280;
const FLAT_ARROW_RISE = 12;
const FLAT_ARROW_LABEL_LIFT = 26;

function labelLift(arrow: DiagramArrow): number {
  const flat = Math.abs(arrow.y2 - arrow.y1) < FLAT_ARROW_RISE;
  return flat ? FLAT_ARROW_LABEL_LIFT : 0;
}

export function BoardDiagram({ block }: { block: DiagramBlock }) {
  const [ref, measured] = useElementWidth<HTMLDivElement>();
  const width = Math.max(NARROWEST, Math.min(WIDEST, measured));
  const start = block.heading ? HEADING_MS : 0;
  const shown = useBoardPieces(block.id, block.nodes.length, NODE_MS, start);

  const drawing = useMemo(() => {
    const layout = layoutDiagram(block.nodes.length, block.links, width);
    return {
      layout,
      boxes: layout.boxes.map((box, index) =>
        sketchBox(box.width, box.height, seedFrom(block.nodes[index]!) + index)
      ),
      arrows: layout.arrows.map((arrow, index) =>
        sketchArrow(arrow.x1, arrow.y1, arrow.x2, arrow.y2, seedFrom(block.nodes[arrow.from]!) + index * 13)
      )
    };
  }, [block.nodes, block.links, width]);

  const { layout } = drawing;
  return (
    <>
      <BoardHeading text={block.heading} />
      <div ref={ref} className={diagram}>
        {measured > 0 ? (
          <div className="relative mx-auto" style={{ width: layout.width, height: layout.height }}>
            {layout.arrows.map((arrow, index) => {
              if (Math.max(arrow.from, arrow.to) >= shown) return null;
              const delay = ARROW_AFTER_BOX_MS;
              return (
                <div key={`arrow-${index}`} className="text-[oklch(0.5_0.16_35)]">
                  <Sketch
                    strokes={drawing.arrows[index]!}
                    width={layout.width}
                    height={layout.height}
                    delayMs={delay}
                    className="absolute inset-0"
                  />
                  {arrow.label ? (
                    <span
                      className={arrowLabel}
                      style={{ left: (arrow.x1 + arrow.x2) / 2, top: (arrow.y1 + arrow.y2) / 2 - labelLift(arrow) }}
                    >
                      <Written text={arrow.label} delayMs={delay + 200} />
                    </span>
                  ) : null}
                </div>
              );
            })}
            {layout.boxes.slice(0, shown).map((box, index) => {
              const delay = index === 0 ? start : 0;
              const important = block.highlighted.includes(index);
              return (
                <div
                  key={`node-${index}`}
                  className={cx(diagramLabel, important && diagramMarked, important && handEdge)}
                  style={{ left: box.x, top: box.y, width: box.width, height: box.height }}
                >
                  <Sketch
                    strokes={drawing.boxes[index]!}
                    width={box.width}
                    height={box.height}
                    delayMs={delay}
                    className="absolute inset-0"
                  />
                  <Written text={block.nodes[index]!} delayMs={delay + 180} />
                </div>
              );
            })}
          </div>
        ) : null}
      </div>
    </>
  );
}
