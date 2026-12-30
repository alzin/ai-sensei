import type { CSSProperties } from "react";
import { isRightToLeft } from "@/lib/board/blocks";
import type { SketchStroke } from "@/lib/board/handDrawn";
import { inkParts } from "@/lib/board/ink";
import { drawnIn, startAfter } from "@/lib/board/timing";
import { cx } from "@/lib/uiClasses";
import { highlighted, reading } from "@/styles/components/workspace/board";

const STROKE_GAP_MS = 110;

interface SketchPathsProps {
  strokes: SketchStroke[];
  delayMs?: number;
  gapMs?: number;
  drawMs?: number;
  stretch?: boolean;
}

export function SketchPaths({ strokes, delayMs = 0, gapMs = STROKE_GAP_MS, drawMs, stretch = false }: SketchPathsProps) {
  const pace = drawMs === undefined ? undefined : drawnIn(drawMs);
  return (
    <>
      {strokes.map((stroke, index) => (
        <path
          key={index}
          d={stroke.d}
          pathLength={1}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke.width}
          strokeLinecap={stroke.cap ?? "round"}
          strokeLinejoin="round"
          vectorEffect={stretch ? "non-scaling-stroke" : undefined}
          className="animate-board-draw [stroke-dasharray:1]"
          style={{ ...startAfter(delayMs + index * gapMs), ...pace }}
        />
      ))}
    </>
  );
}

interface SketchProps {
  strokes: SketchStroke[];
  width: number;
  height: number;
  delayMs?: number;
  stretch?: boolean;
  className?: string;
  style?: CSSProperties;
}

export function Sketch({ strokes, width, height, delayMs = 0, stretch = false, className, style }: SketchProps) {
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width={stretch ? undefined : width}
      height={stretch ? undefined : height}
      preserveAspectRatio={stretch ? "none" : undefined}
      className={cx("pointer-events-none overflow-visible", className)}
      style={style}
      aria-hidden
    >
      <SketchPaths strokes={strokes} delayMs={delayMs} stretch={stretch} />
    </svg>
  );
}

function Ink({ text }: { text: string }) {
  return (
    <>
      {inkParts(text).map((part, index) => {
        const glyphs = part.reading ? (
          <ruby>
            {part.text}
            <rt className={reading}>{part.reading}</rt>
          </ruby>
        ) : (
          part.text
        );
        return part.marked ? (
          <mark key={index} className={highlighted}>
            {glyphs}
          </mark>
        ) : (
          <span key={index}>{glyphs}</span>
        );
      })}
    </>
  );
}

interface WrittenProps {
  text: string;
  delayMs?: number;
  className?: string;
  plain?: boolean;
}

export function Written({ text, delayMs = 0, className, plain = false }: WrittenProps) {
  return (
    <span
      dir="auto"
      className={cx(
        "inline-block min-w-0 max-w-full [overflow-wrap:anywhere]",
        isRightToLeft(text) ? "animate-board-write-rtl" : "animate-board-write",
        className
      )}
      style={startAfter(delayMs)}
    >
      {plain ? text : <Ink text={text} />}
    </span>
  );
}
