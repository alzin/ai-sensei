import { useMemo } from "react";
import { useBoardPieces } from "@/hooks/useBoardPieces";
import { useElementWidth } from "@/hooks/useElementWidth";
import { SKETCH_WIDTH, type SketchBlock, type SketchShape } from "@/lib/board/blocks";
import {
  seedFrom,
  sketchArrow,
  sketchCircle,
  sketchLine,
  sketchPolygon,
  sketchRect,
  type SketchStroke
} from "@/lib/board/handDrawn";
import { sketchBand } from "@/lib/board/sketchLayout";
import { cx } from "@/lib/uiClasses";
import { sketchArea, sketchLabel, sketchTones } from "@/styles/components/workspace/board";
import { BoardHeading, HEADING_MS } from "./BoardHeading";
import { SketchPaths, Written } from "./Sketch";

const WIDEST = 680;
const NARROWEST = 280;
const SHAPE_MS = 750;
const LABEL_AFTER_MS = 220;

function strokesFor(shape: SketchShape, unit: number, top: number, seed: number): SketchStroke[] {
  const across = (x: number) => x * unit;
  const down = (y: number) => (y - top) * unit;
  if (shape.shape === "line") return sketchLine(across(shape.x), down(shape.y), across(shape.x2), down(shape.y2), seed);
  if (shape.shape === "arrow") return sketchArrow(across(shape.x), down(shape.y), across(shape.x2), down(shape.y2), seed);
  if (shape.shape === "box") return sketchRect(across(shape.x), down(shape.y), shape.width * unit, shape.height * unit, seed);
  if (shape.shape === "circle") return sketchCircle(across(shape.x), down(shape.y), shape.radius * unit, seed);
  if (shape.shape === "polygon") return sketchPolygon(shape.corners.map(([x, y]) => [across(x), down(y)]), seed);
  return [];
}

function labelSpot(shape: SketchShape): { x: number; y: number; text: string } | null {
  if (shape.shape === "text" || shape.shape === "circle") return shape.text ? shape : null;
  if (shape.shape === "box" && shape.text) {
    return { x: shape.x + shape.width / 2, y: shape.y + shape.height / 2, text: shape.text };
  }
  return null;
}

export function BoardSketch({ block }: { block: SketchBlock }) {
  const [ref, measured] = useElementWidth<HTMLDivElement>();
  const width = Math.max(NARROWEST, Math.min(WIDEST, measured));
  const unit = width / SKETCH_WIDTH;
  const band = useMemo(() => sketchBand(block.shapes), [block.shapes]);
  const height = band.height * unit;
  const start = block.heading ? HEADING_MS : 0;
  const shown = useBoardPieces(block.id, block.shapes.length, SHAPE_MS, start);
  const strokes = useMemo(
    () => block.shapes.map((shape, index) => strokesFor(shape, unit, band.top, seedFrom(block.id) + index * 17)),
    [block.shapes, block.id, unit, band.top]
  );

  return (
    <>
      <BoardHeading text={block.heading} />
      <div ref={ref} className={sketchArea}>
        {measured > 0 ? (
          <div className="relative mx-auto" style={{ width, height }}>
            <svg viewBox={`0 0 ${width} ${height}`} className="absolute inset-0 overflow-visible" aria-hidden>
              {block.shapes.slice(0, shown).map((shape, index) => (
                <g key={index} className={sketchTones[shape.tone]}>
                  <SketchPaths strokes={strokes[index]!} delayMs={index === 0 ? start : 0} gapMs={70} />
                </g>
              ))}
            </svg>
            {block.shapes.slice(0, shown).map((shape, index) => {
              const label = labelSpot(shape);
              if (!label) return null;
              return (
                <span
                  key={index}
                  className={cx(
                    sketchLabel,
                    sketchTones[shape.tone],
                    shape.shape === "text" && "rounded-md bg-paper-strong/85 px-1"
                  )}
                  style={{ left: label.x * unit, top: (label.y - band.top) * unit }}
                >
                  <Written text={label.text} delayMs={(index === 0 ? start : 0) + LABEL_AFTER_MS} />
                </span>
              );
            })}
          </div>
        ) : null}
      </div>
    </>
  );
}
