import type { CSSProperties } from "react";
import { isRightToLeft } from "@/lib/board/blocks";
import type { SketchStroke } from "@/lib/board/handDrawn";
import { cx } from "@/lib/uiClasses";

const STROKE_GAP_MS = 80;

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
      {strokes.map((stroke, index) => (
        <path
          key={index}
          d={stroke.d}
          pathLength={1}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke.width}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect={stretch ? "non-scaling-stroke" : undefined}
          className="animate-board-draw [stroke-dasharray:1]"
          style={{ animationDelay: `${delayMs + index * STROKE_GAP_MS}ms` }}
        />
      ))}
    </svg>
  );
}

interface WrittenProps {
  text: string;
  delayMs?: number;
  className?: string;
}

export function Written({ text, delayMs = 0, className }: WrittenProps) {
  return (
    <span
      dir="auto"
      className={cx(
        "inline-block min-w-0 max-w-full [overflow-wrap:anywhere]",
        isRightToLeft(text) ? "animate-board-write-rtl" : "animate-board-write",
        className
      )}
      style={{ animationDelay: `${delayMs}ms` }}
    >
      {text}
    </span>
  );
}
