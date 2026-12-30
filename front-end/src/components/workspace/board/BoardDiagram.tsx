import { useMemo } from "react";
import { useElementWidth } from "@/hooks/useElementWidth";
import type { DiagramBlock } from "@/lib/board/blocks";
import { layoutDiagram, type DiagramArrow } from "@/lib/board/diagramLayout";
import { seedFrom, sketchArrow, sketchBox } from "@/lib/board/handDrawn";
import { arrowLabel, diagram, diagramLabel } from "@/styles/components/workspace/board";
import { BoardHeading, HEADING_MS } from "./BoardHeading";
import { Sketch, Written } from "./Sketch";

const NODE_MS = 520;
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
              const delay = start + Math.max(arrow.from, arrow.to) * NODE_MS + 120;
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
            {layout.boxes.map((box, index) => (
              <div
                key={`node-${index}`}
                className={diagramLabel}
                style={{ left: box.x, top: box.y, width: box.width, height: box.height }}
              >
                <Sketch
                  strokes={drawing.boxes[index]!}
                  width={box.width}
                  height={box.height}
                  delayMs={start + index * NODE_MS}
                  className="absolute inset-0"
                />
                <Written text={block.nodes[index]!} delayMs={start + index * NODE_MS + 180} />
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </>
  );
}
