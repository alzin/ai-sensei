import type { SketchShape } from "./blocks";

type Closed = Extract<SketchShape, { shape: "box" | "circle" }>;

interface Frame {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const TOUCHING = 1;

function isClosed(shape: SketchShape): shape is Closed {
  return shape.shape === "box" || shape.shape === "circle";
}

function frameOf(shape: Closed): Frame {
  if (shape.shape === "box") {
    return { left: shape.x, right: shape.x + shape.width, top: shape.y, bottom: shape.y + shape.height };
  }
  return {
    left: shape.x - shape.radius,
    right: shape.x + shape.radius,
    top: shape.y - shape.radius,
    bottom: shape.y + shape.radius
  };
}

function within(inner: Frame, outer: Frame): boolean {
  return inner.left >= outer.left && inner.right <= outer.right && inner.top >= outer.top && inner.bottom <= outer.bottom;
}

function apart(one: Closed, other: Closed): boolean {
  if (one.shape === "circle" && other.shape === "circle") {
    return Math.hypot(one.x - other.x, one.y - other.y) >= one.radius + other.radius - TOUCHING;
  }
  const a = frameOf(one);
  const b = frameOf(other);
  return (
    a.right - TOUCHING <= b.left || b.right - TOUCHING <= a.left || a.bottom - TOUCHING <= b.top || b.bottom - TOUCHING <= a.top
  );
}

function crosses(one: Closed, other: Closed): boolean {
  if (apart(one, other)) return false;
  const a = frameOf(one);
  const b = frameOf(other);
  return !within(a, b) && !within(b, a);
}

function isDecoration(shape: SketchShape, shapes: SketchShape[]): boolean {
  if (!isClosed(shape) || shape.text) return false;
  return shapes.some((other) => other !== shape && isClosed(other) && other.text !== "" && crosses(shape, other));
}

function named(text: string): string {
  return text.trim().toLowerCase();
}

function repeatsALabel(shape: SketchShape, shapes: SketchShape[]): boolean {
  if (shape.shape !== "text") return false;
  return shapes.some(
    (other) => other.shape !== "text" && other.shape !== "polygon" && named(other.text) === named(shape.text)
  );
}

type Line = Extract<SketchShape, { shape: "line" | "arrow" }>;
type Point = [number, number];

const BISECTIONS = 12;
const SHORTEST_LINE = 2;

function isLine(shape: SketchShape): shape is Line {
  return shape.shape === "line" || shape.shape === "arrow";
}

function contains(shape: Closed, [x, y]: Point): boolean {
  if (shape.shape === "circle") return Math.hypot(x - shape.x, y - shape.y) < shape.radius;
  return x > shape.x && x < shape.x + shape.width && y > shape.y && y < shape.y + shape.height;
}

function centreOf(shape: SketchShape): Point | null {
  if (shape.shape === "box") return [shape.x + shape.width / 2, shape.y + shape.height / 2];
  if (shape.shape === "circle" || shape.shape === "text") return [shape.x, shape.y];
  return null;
}

function holdsOthers(shape: Closed, shapes: SketchShape[]): boolean {
  return shapes.some((other) => {
    const centre = other === shape ? null : centreOf(other);
    return centre !== null && contains(shape, centre);
  });
}

function namedShapeAround(point: Point, shapes: SketchShape[]): Closed | null {
  return (
    shapes.find(
      (shape): shape is Closed =>
        isClosed(shape) && shape.text !== "" && contains(shape, point) && !holdsOthers(shape, shapes)
    ) ?? null
  );
}

function edgeBetween(shape: Closed, inside: Point, outside: Point): Point {
  let near = inside;
  let far = outside;
  for (let step = 0; step < BISECTIONS; step++) {
    const middle: Point = [(near[0] + far[0]) / 2, (near[1] + far[1]) / 2];
    if (contains(shape, middle)) near = middle;
    else far = middle;
  }
  return [Math.round(far[0] * 10) / 10, Math.round(far[1] * 10) / 10];
}

function stoppedAtEdges(line: Line, shapes: SketchShape[]): Line | null {
  const start: Point = [line.x, line.y];
  const end: Point = [line.x2, line.y2];
  const leaves = namedShapeAround(start, shapes);
  const enters = namedShapeAround(end, shapes);
  if (!leaves && !enters) return line;
  const [x, y] = leaves ? edgeBetween(leaves, start, end) : start;
  const [x2, y2] = enters ? edgeBetween(enters, end, start) : end;
  const staysInside = leaves === enters || Math.hypot(x2 - x, y2 - y) < SHORTEST_LINE;
  if (staysInside) return line.text ? line : null;
  return { ...line, x, y, x2, y2 };
}

export function tidySketch(shapes: SketchShape[]): SketchShape[] {
  const kept = shapes.filter((shape) => !isDecoration(shape, shapes) && !repeatsALabel(shape, shapes));
  return kept
    .map((shape) => (isLine(shape) ? stoppedAtEdges(shape, kept) : shape))
    .filter((shape): shape is SketchShape => shape !== null);
}
