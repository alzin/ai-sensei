import { SKETCH_HEIGHT, type SketchShape } from "./blocks";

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
  const bottom = Math.min(SKETCH_HEIGHT, Math.max(...reaches.map(([, to]) => to)) + MARGIN);
  return { top, height: Math.max(SHORTEST, bottom - top) };
}
