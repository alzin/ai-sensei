import type { CSSProperties } from "react";

export function startAfter(delayMs: number): CSSProperties {
  return { "--board-delay": `${delayMs}ms` } as CSSProperties;
}

export function drawnIn(durationMs: number): CSSProperties {
  return { "--board-time": `${durationMs}ms` } as CSSProperties;
}
