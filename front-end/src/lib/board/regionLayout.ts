import { SKETCH_WIDTH, type BoardDraft, type SketchShape, type SketchTone } from "./blocks";

export const BOARD_TOOL_LAYOUT = "board_layout";

const REGIONS_KEPT = 3;
const HELD_KEPT = 4;
const PARTS_KEPT = 6;
const ARROWS_KEPT = 6;
const TEXT_CHARS = 28;
const CAPTION_CHARS = 48;
const HEADING_CHARS = 70;

const TALLEST = 92;
const EDGE = 3;
const CAPTION_LINE = 4;
const CAPTION_ROOM = 11;
const GAP = 8;
const GAP_WITH_LABEL = 14;
const LONE_WIDTH = 56;
const REGION_SIDE = 3;
const REGION_TOP = 6;
const REGION_BOTTOM = 3.5;
const HELD_GAP = 3;
const HELD_GAP_WITH_ARROW = 8;
const PLAIN_HEIGHT = 7;
const GROUP_SIDE = 2.5;
const GROUP_TOP = 5;
const GROUP_BOTTOM = 2.5;
const PART_HEIGHT = 6;
const PART_GAP = 1.2;
const CELL_HEIGHT = 8;
const ARROW_INSET = 1;
const UPRIGHT_ARROW_AT = 0.22;

interface Held {
  text: string;
  parts: string[];
  across: boolean;
}

interface Region {
  title: string;
  holds: Held[];
}

interface Arrow {
  from: string;
  to: string;
  label: string;
}

interface Frame {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Piece {
  shape: SketchShape;
  names: string[];
  frame: Frame;
  region: number;
  held: number;
}

interface Join {
  from: number;
  to: number;
  label: string;
}

type Roomy = ReadonlySet<number>;

type Fields = Record<string, unknown>;

function fieldsOf(value: unknown): Fields {
  return value && typeof value === "object" ? (value as Fields) : {};
}

function clean(value: unknown, limit: number): string {
  if (typeof value !== "string" && typeof value !== "number") return "";
  return String(value).replace(/\s+/g, " ").trim().slice(0, limit);
}

function listOf(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function heldFrom(raw: unknown): Held | null {
  const input = fieldsOf(raw);
  const text = clean(typeof raw === "string" ? raw : input.text, TEXT_CHARS);
  const parts = listOf(input.parts)
    .map((part) => clean(part, TEXT_CHARS))
    .filter(Boolean)
    .slice(0, PARTS_KEPT);
  return text || parts.length > 0 ? { text, parts, across: input.across === true } : null;
}

function regionFrom(raw: unknown): Region | null {
  const input = fieldsOf(raw);
  const title = clean(input.title, TEXT_CHARS);
  const holds = listOf(input.holds)
    .map(heldFrom)
    .filter((held): held is Held => held !== null)
    .slice(0, HELD_KEPT);
  return title || holds.length > 0 ? { title, holds } : null;
}

function arrowFrom(raw: unknown): Arrow | null {
  const input = fieldsOf(raw);
  const from = clean(input.from, TEXT_CHARS);
  const to = clean(input.to, TEXT_CHARS);
  return from && to && from !== to ? { from, to, label: clean(input.label, TEXT_CHARS) } : null;
}

function heldHeight(held: Held): number {
  if (held.parts.length === 0) return PLAIN_HEIGHT;
  const body = held.across ? CELL_HEIGHT : held.parts.length * PART_HEIGHT + (held.parts.length - 1) * PART_GAP;
  return held.text ? GROUP_TOP + body + GROUP_BOTTOM : body;
}

function heldGap(region: number, roomy: Roomy): number {
  return roomy.has(region) ? HELD_GAP_WITH_ARROW : HELD_GAP;
}

function regionHeight(region: Region, index: number, roomy: Roomy): number {
  if (region.holds.length === 0) return PLAIN_HEIGHT * 2;
  const holds = region.holds.reduce((total, held) => total + heldHeight(held), 0);
  return REGION_TOP + holds + heldGap(index, roomy) * (region.holds.length - 1) + REGION_BOTTOM;
}

function key(text: string): string {
  return text.toLowerCase().replace(/\s+/g, "");
}

type Placed = Omit<Piece, "region" | "held">;

function box(frame: Frame, text: string, names: string[]): Placed {
  return { shape: { shape: "box", ...frame, text, tone: "normal" }, names: names.map(key).filter(Boolean), frame };
}

function partPieces(held: Held, inside: Frame): Placed[] {
  if (held.across) {
    const width = inside.width / held.parts.length;
    return held.parts.map((part, index) =>
      box({ x: inside.x + index * width, y: inside.y, width, height: CELL_HEIGHT }, part, [part])
    );
  }
  return held.parts.map((part, index) =>
    box(
      { x: inside.x, y: inside.y + index * (PART_HEIGHT + PART_GAP), width: inside.width, height: PART_HEIGHT },
      part,
      [part]
    )
  );
}

function heldPieces(held: Held, frame: Frame): Placed[] {
  if (held.parts.length === 0) return [box(frame, held.text, [held.text])];
  const whole = held.parts.join("");
  if (!held.text) {
    const parts = partPieces(held, frame);
    return [{ ...parts[0]!, names: [...parts[0]!.names, key(whole)], frame }, ...parts.slice(1)];
  }
  const inside = {
    x: frame.x + GROUP_SIDE,
    y: frame.y + GROUP_TOP,
    width: frame.width - GROUP_SIDE * 2,
    height: frame.height - GROUP_TOP - GROUP_BOTTOM
  };
  return [box(frame, held.text, [held.text, whole]), ...partPieces(held, inside)];
}

function regionPieces(region: Region, index: number, frame: Frame, roomy: Roomy): Piece[] {
  const pieces: Piece[] = [{ ...box(frame, region.title, [region.title]), region: index, held: -1 }];
  const spare = frame.height - regionHeight(region, index, roomy);
  let top = frame.y + REGION_TOP + spare / 2;
  region.holds.forEach((held, position) => {
    const height = heldHeight(held);
    const placed = heldPieces(held, { x: frame.x + REGION_SIDE, y: top, width: frame.width - REGION_SIDE * 2, height });
    pieces.push(...placed.map((piece) => ({ ...piece, region: index, held: position })));
    top += height + heldGap(index, roomy);
  });
  return pieces;
}

function piecesNamed(pieces: Piece[], name: string): number[] {
  const wanted = key(name);
  const all = pieces.map((_, index) => index);
  const exact = all.filter((index) => pieces[index]!.names.includes(wanted));
  if (exact.length > 0) return exact;
  return all.filter((index) => pieces[index]!.names.some((own) => own.includes(wanted) || wanted.includes(own)));
}

function joinOf(pieces: Piece[], arrow: Arrow): Join | null {
  const starts = piecesNamed(pieces, arrow.from);
  const ends = piecesNamed(pieces, arrow.to);
  const pairs = starts.flatMap((from) => ends.filter((to) => to !== from).map((to) => ({ from, to })));
  const together = pairs.find(({ from, to }) => pieces[from]!.region === pieces[to]!.region);
  const pair = together ?? pairs[0];
  return pair ? { ...pair, label: arrow.label } : null;
}

function joinsOf(pieces: Piece[], arrows: Arrow[]): Join[] {
  return arrows.map((arrow) => joinOf(pieces, arrow)).filter((join): join is Join => join !== null);
}

function needsRoom(pieces: Piece[], joins: Join[]): Set<number> {
  const regions = joins
    .map(({ from, to }) => [pieces[from]!, pieces[to]!] as const)
    .filter(([from, to]) => from.region === to.region && from.held !== to.held && from.held >= 0 && to.held >= 0)
    .map(([from]) => from.region);
  return new Set(regions);
}

function within(value: number, from: number, to: number): number {
  return Math.min(to, Math.max(from, value));
}

function arrowBetween(from: Frame, to: Frame, text: string): SketchShape | null {
  const arrow = (x: number, y: number, x2: number, y2: number): SketchShape => ({
    shape: "arrow",
    x,
    y,
    x2,
    y2,
    text,
    tone: "important"
  });
  const fromMiddle = from.y + from.height / 2;
  const level = within(fromMiddle, to.y + ARROW_INSET, to.y + to.height - ARROW_INSET);
  if (from.x + from.width <= to.x) return arrow(from.x + from.width, fromMiddle, to.x, level);
  if (to.x + to.width <= from.x) return arrow(from.x, fromMiddle, to.x + to.width, level);
  const column = within(from.x + from.width * UPRIGHT_ARROW_AT, to.x + ARROW_INSET, to.x + to.width - ARROW_INSET);
  if (from.y + from.height <= to.y) return arrow(column, from.y + from.height, column, to.y);
  if (to.y + to.height <= from.y) return arrow(column, from.y, column, to.y + to.height);
  return null;
}

function withArrows(pieces: Piece[], joins: Join[]): SketchShape[] {
  const after = new Map<number, SketchShape[]>();
  for (const { from, to, label } of joins) {
    const arrow = arrowBetween(pieces[from]!.frame, pieces[to]!.frame, label);
    if (!arrow) continue;
    const last = Math.max(from, to);
    after.set(last, [...(after.get(last) ?? []), arrow]);
  }
  return pieces.flatMap((piece, index) => [piece.shape, ...(after.get(index) ?? [])]);
}

function squeezed(shape: SketchShape, top: number, factor: number): SketchShape {
  const down = (y: number) => top + (y - top) * factor;
  if (shape.shape === "box") return { ...shape, y: down(shape.y), height: shape.height * factor };
  if (shape.shape === "arrow" || shape.shape === "line") return { ...shape, y: down(shape.y), y2: down(shape.y2) };
  return shape;
}

function toned(shape: SketchShape, important: string): SketchShape {
  if (shape.shape !== "box" || !important || key(shape.text) !== key(important)) return shape;
  const tone: SketchTone = "important";
  return { ...shape, tone };
}

interface Sheet {
  pieces: Piece[];
  height: number;
}

function sheetOf(regions: Region[], top: number, gap: number, roomy: Roomy): Sheet {
  const alone = regions.length === 1;
  const width = alone ? LONE_WIDTH : (SKETCH_WIDTH - EDGE * 2 - gap * (regions.length - 1)) / regions.length;
  const left = alone ? (SKETCH_WIDTH - LONE_WIDTH) / 2 : EDGE;
  const height = Math.max(...regions.map((region, index) => regionHeight(region, index, roomy)));
  const pieces = regions.flatMap((region, index) =>
    regionPieces(region, index, { x: left + index * (width + gap), y: top, width, height }, roomy)
  );
  return { pieces, height };
}

export function regionShapes(regions: Region[], arrows: Arrow[], caption: string, important: string): SketchShape[] {
  const gap = arrows.some((arrow) => arrow.label) ? GAP_WITH_LABEL : GAP;
  const top = caption ? CAPTION_ROOM : EDGE;
  const draft = sheetOf(regions, top, gap, new Set());
  const joins = joinsOf(draft.pieces, arrows);
  const { pieces, height } = sheetOf(regions, top, gap, needsRoom(draft.pieces, joins));
  const factor = Math.min(1, (TALLEST - top - EDGE) / height);
  const drawn = withArrows(pieces, joins).map((shape) => toned(squeezed(shape, top, factor), important));
  if (!caption) return drawn;
  return [{ shape: "text", x: SKETCH_WIDTH / 2, y: CAPTION_LINE, text: caption, tone: "normal" }, ...drawn];
}

export function layoutBlockFrom(id: string, raw: unknown): BoardDraft {
  const input = fieldsOf(raw);
  const regions = listOf(input.regions)
    .map(regionFrom)
    .filter((region): region is Region => region !== null)
    .slice(0, REGIONS_KEPT);
  const things = regions.reduce((total, region) => total + 1 + region.holds.length, 0);
  if (things < 2) return { problem: "A layout needs at least one area that holds something." };
  const arrows = listOf(input.arrows)
    .map(arrowFrom)
    .filter((arrow): arrow is Arrow => arrow !== null)
    .slice(0, ARROWS_KEPT);
  const shapes = regionShapes(
    regions,
    arrows,
    clean(input.caption, CAPTION_CHARS),
    clean(input.important, TEXT_CHARS)
  );
  return { block: { kind: "sketch", id, heading: clean(input.heading, HEADING_CHARS), shapes } };
}
