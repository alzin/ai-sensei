import type { SketchShape } from "./blocks";

const MARGIN = 5;
const TEXT_HALF_HEIGHT = 4;
const SHORTEST = 12;

export interface SketchBand {
  top: number;
  height: number;
}

export interface SketchLabel {
  x: number;
  y: number;
  text: string;
  onPaper: boolean;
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

function labelReach(label: SketchLabel | null): Array<[number, number]> {
  return label ? [[label.y - TEXT_HALF_HEIGHT, label.y + TEXT_HALF_HEIGHT]] : [];
}

export function sketchBand(shapes: SketchShape[], labels: Array<SketchLabel | null> = []): SketchBand {
  const reaches = [...shapes.map(reach), ...labels.flatMap(labelReach)];
  const top = Math.max(0, Math.min(...reaches.map(([from]) => from)) - MARGIN);
  const bottom = Math.max(...reaches.map(([, to]) => to)) + MARGIN;
  return { top, height: Math.max(SHORTEST, bottom - top) };
}

export const SKETCH_UNIT_AT_FULL_WIDTH = 6.8;

const LETTER_HALF_PX = 5;
const PAPER_EDGE_PX = 4;
const LABEL_HALF_HEIGHT_PX = 11;
const LABEL_GAP_PX = 3;
const ROOM_TO_SPARE = 1.25;
const INSIDE_SLACK = 0.5;
const LABEL_ABOVE_LINE = 2.6;
const LABEL_BESIDE_LINE = 1.5;
const FLAT_SLOPE = 0.5;
const STEPS_TRIED = 3;
const INSIDE_THE_OUTLINE = 0.5;

interface LabelSize {
  halfLetter: number;
  paperEdge: number;
  halfHeight: number;
  gap: number;
}

interface Frame {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

type Box = Extract<SketchShape, { shape: "box" }>;
type Circle = Extract<SketchShape, { shape: "circle" }>;

function sizeAt(unit: number): LabelSize {
  return {
    halfLetter: LETTER_HALF_PX / unit,
    paperEdge: PAPER_EDGE_PX / unit,
    halfHeight: LABEL_HALF_HEIGHT_PX / unit,
    gap: LABEL_GAP_PX / unit
  };
}

function halfWidth(text: string, size: LabelSize): number {
  return text.length * size.halfLetter;
}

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

type Line = Extract<SketchShape, { shape: "line" | "arrow" }>;

function isLine(shape: SketchShape): shape is Line {
  return shape.shape === "line" || shape.shape === "arrow";
}

function lineSpots(shape: Line, size: LabelSize): SketchLabel[] {
  const run = Math.abs(shape.x2 - shape.x);
  const rise = Math.abs(shape.y2 - shape.y);
  const flat = rise <= run * FLAT_SLOPE;
  const lift = flat ? LABEL_ABOVE_LINE : 0;
  const aside = flat ? 0 : LABEL_BESIDE_LINE + halfWidth(shape.text, size) + size.paperEdge;
  const x = (shape.x + shape.x2) / 2;
  const y = (shape.y + shape.y2) / 2;
  return [
    { x: x + aside, y: y - lift, text: shape.text, onPaper: true },
    { x: x - aside, y: y + lift, text: shape.text, onPaper: true }
  ];
}

function crossedInside(label: SketchLabel, within: Frame, shapes: SketchShape[], size: LabelSize): boolean {
  const frame = frameOf(label, size);
  const inside = {
    left: Math.max(frame.left, within.left + INSIDE_THE_OUTLINE),
    right: Math.min(frame.right, within.right - INSIDE_THE_OUTLINE),
    top: Math.max(frame.top, within.top + INSIDE_THE_OUTLINE),
    bottom: Math.min(frame.bottom, within.bottom - INSIDE_THE_OUTLINE)
  };
  return shapes.some((shape) => isLine(shape) && runsThrough(shape, inside));
}

function circleSpots(shape: Circle, shapes: SketchShape[], size: LabelSize): SketchLabel[] {
  const inside = { x: shape.x, y: shape.y, text: shape.text, onPaper: false };
  const around = {
    left: shape.x - shape.radius,
    right: shape.x + shape.radius,
    top: shape.y - shape.radius,
    bottom: shape.y + shape.radius
  };
  const fits = halfWidth(shape.text, size) <= shape.radius * ROOM_TO_SPARE;
  if (fits && !crossedInside(inside, around, shapes, size)) return [inside];
  const away = shape.radius + size.halfHeight + size.gap;
  return [
    { x: shape.x, y: shape.y + away, text: shape.text, onPaper: true },
    { x: shape.x, y: shape.y - away, text: shape.text, onPaper: true }
  ];
}

function boxSpots(shape: Box, shapes: SketchShape[], size: LabelSize): SketchLabel[] {
  const x = shape.x + shape.width / 2;
  const onTheEdge = { x, y: shape.y, text: shape.text, onPaper: true };
  if (shapes.some((other) => holds(shape, other))) return [onTheEdge];
  const fits =
    halfWidth(shape.text, size) <= (shape.width / 2) * ROOM_TO_SPARE && size.halfHeight <= (shape.height / 2) * ROOM_TO_SPARE;
  if (!fits) {
    const away = size.halfHeight + size.gap;
    return [
      { x, y: shape.y - away, text: shape.text, onPaper: true },
      { x, y: shape.y + shape.height + away, text: shape.text, onPaper: true }
    ];
  }
  const inside = { x, y: shape.y + shape.height / 2, text: shape.text, onPaper: false };
  const around = { left: shape.x, right: shape.x + shape.width, top: shape.y, bottom: shape.y + shape.height };
  return [crossedInside(inside, around, shapes, size) ? onTheEdge : inside];
}

function spotsFor(shape: SketchShape, shapes: SketchShape[], size: LabelSize): SketchLabel[] {
  if (shape.shape === "polygon" || !shape.text) return [];
  if (shape.shape === "text") return [{ x: shape.x, y: shape.y, text: shape.text, onPaper: true }];
  if (shape.shape === "circle") return circleSpots(shape, shapes, size);
  if (shape.shape === "box") return boxSpots(shape, shapes, size);
  return lineSpots(shape, size);
}

function frameOf(label: SketchLabel, size: LabelSize): Frame {
  const half = halfWidth(label.text, size) + (label.onPaper ? size.paperEdge : 0);
  return { left: label.x - half, right: label.x + half, top: label.y - size.halfHeight, bottom: label.y + size.halfHeight };
}

function overlap(one: Frame, other: Frame): boolean {
  return one.left < other.right && other.left < one.right && one.top < other.bottom && other.top < one.bottom;
}

interface Stroke {
  x: number;
  y: number;
  x2: number;
  y2: number;
}

function edgesOf(box: Box): Stroke[] {
  const right = box.x + box.width;
  const bottom = box.y + box.height;
  return [
    { x: box.x, y: box.y, x2: right, y2: box.y },
    { x: right, y: box.y, x2: right, y2: bottom },
    { x: right, y: bottom, x2: box.x, y2: bottom },
    { x: box.x, y: bottom, x2: box.x, y2: box.y }
  ];
}

function squareAround(circle: Circle): Box {
  const side = circle.radius * 2;
  return { ...circle, shape: "box", x: circle.x - circle.radius, y: circle.y - circle.radius, width: side, height: side };
}

function strokesOf(shape: SketchShape): Stroke[] {
  if (isLine(shape)) return [shape];
  if (shape.shape === "circle") return edgesOf(squareAround(shape));
  return shape.shape === "box" ? edgesOf(shape) : [];
}

function keepsOffItsOwnOutline(shape: SketchShape, label: SketchLabel): boolean {
  if (shape.shape === "circle") return label.onPaper;
  return shape.shape === "box" && label.onPaper && label.y !== shape.y;
}

function runsThrough(line: Stroke, frame: Frame): boolean {
  const across = line.x2 - line.x;
  const down = line.y2 - line.y;
  const edges: Array<[number, number]> = [
    [-across, line.x - frame.left],
    [across, frame.right - line.x],
    [-down, line.y - frame.top],
    [down, frame.bottom - line.y]
  ];
  let from = 0;
  let to = 1;
  for (const [direction, room] of edges) {
    if (direction === 0) {
      if (room < 0) return false;
      continue;
    }
    if (direction < 0) from = Math.max(from, room / direction);
    else to = Math.min(to, room / direction);
  }
  return from < to;
}

function sameWords(one: SketchLabel, other: SketchLabel): boolean {
  return one.text.trim().toLowerCase() === other.text.trim().toLowerCase();
}

function clearOfLabels(label: SketchLabel, placed: SketchLabel[], size: LabelSize): boolean {
  const frame = frameOf(label, size);
  return placed.every((other) => !overlap(frame, frameOf(other, size)));
}

function clearOfStrokes(label: SketchLabel, strokes: Stroke[], size: LabelSize): boolean {
  const frame = frameOf(label, size);
  return strokes.every((stroke) => !runsThrough(stroke, frame));
}

function nearby(spots: SketchLabel[], size: LabelSize): SketchLabel[] {
  const step = size.halfHeight * 2 + size.gap;
  const moves = [0, ...Array.from({ length: STEPS_TRIED }, (_, index) => [(index + 1) * step, -(index + 1) * step]).flat()];
  return moves.flatMap((by) => spots.map((spot) => ({ ...spot, y: spot.y + by }))).filter((spot) => spot.y > 0);
}

function settled(spots: SketchLabel[], placed: SketchLabel[], strokes: Stroke[], size: LabelSize): SketchLabel | null {
  const wanted = spots[0]!;
  const inTheClear = (spot: SketchLabel) => clearOfLabels(spot, placed, size) && clearOfStrokes(spot, strokes, size);
  if (placed.some((other) => sameWords(wanted, other))) return spots.find(inTheClear) ?? null;
  const free = nearby(spots, size).filter((spot) => clearOfLabels(spot, placed, size));
  return free.find((spot) => clearOfStrokes(spot, strokes, size)) ?? free[0] ?? wanted;
}

export function sketchLabels(shapes: SketchShape[], unit = SKETCH_UNIT_AT_FULL_WIDTH): Array<SketchLabel | null> {
  const size = sizeAt(unit);
  const spots = shapes.map((shape) => spotsFor(shape, shapes, size));
  const placed = spots.flatMap(([first]) => (first && !first.onPaper ? [first] : []));
  return shapes.map((shape, index) => {
    const wanted = spots[index]![0];
    if (!wanted || !wanted.onPaper) return wanted ?? null;
    const strokes = shapes
      .filter((other) => other !== shape || keepsOffItsOwnOutline(shape, wanted))
      .flatMap(strokesOf);
    const label = settled(spots[index]!, placed, strokes, size);
    if (label) placed.push(label);
    return label;
  });
}
