import type { SketchShape } from "./blocks";

const MARGIN = 5;
const TEXT_HALF_HEIGHT = 4;
const SHORTEST = 12;

export interface SketchBand {
  top: number;
  height: number;
}

function reach(shape: SketchShape): [number, number] {
  if (shape.shape === "line" || shape.shape === "arrow") return [Math.min(shape.y, shape.y2), Math.max(shape.y, shape.y2)];
  if (shape.shape === "box") return [shape.y, shape.y + shape.height];
  if (shape.shape === "circle") return [shape.y - shape.radius, shape.y + shape.radius];
  if (shape.shape === "polygon") {
    const heights = shape.corners.map(([, y]) => y);
    return [Math.min(...heights), Math.max(...heights)];
  }
  return [shape.y - TEXT_HALF_HEIGHT, shape.y + TEXT_HALF_HEIGHT];
}

export function sketchBand(shapes: SketchShape[]): SketchBand {
  const reaches = shapes.map(reach);
  const top = Math.max(0, Math.min(...reaches.map(([from]) => from)) - MARGIN);
  const bottom = Math.max(...reaches.map(([, to]) => to)) + MARGIN;
  return { top, height: Math.max(SHORTEST, bottom - top) };
}

const INSIDE_SLACK = 0.5;
const LABEL_ABOVE_LINE = 2.6;
const LABEL_BESIDE_LINE = 1.5;
const LETTER_HALF_WIDTH = 0.6;
const FLAT_SLOPE = 0.5;

export interface SketchLabel {
  x: number;
  y: number;
  text: string;
  onPaper: boolean;
}

type Box = Extract<SketchShape, { shape: "box" }>;

function anchor(shape: SketchShape): [number, number] | null {
  if (shape.shape === "box") return [shape.x + shape.width / 2, shape.y + shape.height / 2];
  if (shape.shape === "circle" || shape.shape === "text") return [shape.x, shape.y];
  return null;
}

function holds(box: Box, other: SketchShape): boolean {
  if (other === box) return false;
  if (other.shape === "box" && (other.width >= box.width || other.height >= box.height)) return false;
  const centre = anchor(other);
  if (!centre) return false;
  const [x, y] = centre;
  return (
    x > box.x + INSIDE_SLACK &&
    x < box.x + box.width - INSIDE_SLACK &&
    y > box.y + INSIDE_SLACK &&
    y < box.y + box.height - INSIDE_SLACK
  );
}

function lineLabel(shape: Extract<SketchShape, { shape: "line" | "arrow" }>): SketchLabel {
  const run = Math.abs(shape.x2 - shape.x);
  const rise = Math.abs(shape.y2 - shape.y);
  const flat = rise <= run * FLAT_SLOPE;
  const lift = flat ? LABEL_ABOVE_LINE : 0;
  const aside = flat ? 0 : LABEL_BESIDE_LINE + shape.text.length * LETTER_HALF_WIDTH;
  return {
    x: (shape.x + shape.x2) / 2 + aside,
    y: (shape.y + shape.y2) / 2 - lift,
    text: shape.text,
    onPaper: true
  };
}

export function sketchLabels(shapes: SketchShape[]): Array<SketchLabel | null> {
  return shapes.map((shape) => {
    if (shape.shape === "polygon" || !shape.text) return null;
    if (shape.shape === "text") return { x: shape.x, y: shape.y, text: shape.text, onPaper: true };
    if (shape.shape === "circle") return { x: shape.x, y: shape.y, text: shape.text, onPaper: false };
    if (shape.shape !== "box") return lineLabel(shape);
    const isContainer = shapes.some((other) => holds(shape, other));
    return isContainer
      ? { x: shape.x + shape.width / 2, y: shape.y, text: shape.text, onPaper: true }
      : { x: shape.x + shape.width / 2, y: shape.y + shape.height / 2, text: shape.text, onPaper: false };
  });
}
