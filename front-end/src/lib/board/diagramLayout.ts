import type { DiagramLink } from "./blocks";

export interface DiagramBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DiagramArrow {
  from: number;
  to: number;
  label: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  labelX: number;
  labelY: number;
}

export interface DiagramLayout {
  width: number;
  height: number;
  boxes: DiagramBox[];
  arrows: DiagramArrow[];
  labelWidth: number;
}

const BOX_WIDTH = 150;
const BOX_MIN_WIDTH = 92;
const BOX_HEIGHT = 62;
const GAP_ALONG = 64;
const GAP_ALONG_LABELLED = 132;
const ROW_GAP = 50;
const ROW_GAP_LABELLED = 96;
const ROW_GAP_CROWDED = 150;
const CROWDED_ROW = 3;
const GAP_ACROSS = 22;
const GAP_ACROSS_LABELLED = 44;
const EDGE = 8;
const ARROW_CLEARANCE = 7;
const RING_CLEARANCE = 44;
const LOOP_COLUMN_GAP = 96;
const FLAT_ARROW_RISE = 12;
const FLAT_ARROW_LABEL_LIFT = 26;
const LABEL_MAX_WIDTH = 116;
const LABEL_NARROW_WIDTH = 88;
const NARROW_BOARD = 420;
const LABEL_PADDING = 12;
const LABEL_CHAR_WIDTH = 7;
const LABEL_WIDE_CHAR_WIDTH = 15;
const LABEL_LINE_HEIGHT = 17;
const LABEL_SIDE_GAP = 8;
const LABEL_STOPS = [0.5, 0.6, 0.4, 0.7, 0.3];
const LABEL_PASSES = 3;
const ARROW_SAMPLES = 16;
const COVERED_AREA_COST = 4;
const COVERED_ARROW_COST = 60;
const LATER_STOP_COST = 8;
const OFF_ARROW_COST = 20;

function ringOrder(count: number, links: DiagramLink[]): number[] | null {
  if (count < 3 || links.length !== count) return null;
  const next = new Map<number, number>();
  for (const link of links) {
    if (next.has(link.from)) return null;
    next.set(link.from, link.to);
  }
  const order: number[] = [];
  let current = 0;
  while (order.length < count) {
    if (order.includes(current)) return null;
    order.push(current);
    const following = next.get(current);
    if (following === undefined) return null;
    current = following;
  }
  return current === 0 ? order : null;
}

function forwardLinks(count: number, links: DiagramLink[]): DiagramLink[] {
  const outgoing = new Map<number, DiagramLink[]>();
  links.forEach((link) => outgoing.set(link.from, [...(outgoing.get(link.from) ?? []), link]));
  const state = new Array<number>(count).fill(0);
  const kept: DiagramLink[] = [];
  const visit = (node: number) => {
    state[node] = 1;
    for (const link of outgoing.get(node) ?? []) {
      if (state[link.to] === 1) continue;
      kept.push(link);
      if (state[link.to] === 0) visit(link.to);
    }
    state[node] = 2;
  };
  const targets = new Set(links.map((link) => link.to));
  for (let node = 0; node < count; node++) if (!targets.has(node) && state[node] === 0) visit(node);
  for (let node = 0; node < count; node++) if (state[node] === 0) visit(node);
  return kept;
}

function ranksOf(count: number, links: DiagramLink[]): number[] {
  const ranks = new Array<number>(count).fill(0);
  const forward = forwardLinks(count, links);
  for (let pass = 0; pass < count; pass++) {
    for (const link of forward) ranks[link.to] = Math.max(ranks[link.to]!, ranks[link.from]! + 1);
  }
  return ranks;
}

function edgePoint(box: DiagramBox, towardX: number, towardY: number): { x: number; y: number } {
  const centerX = box.x + box.width / 2;
  const centerY = box.y + box.height / 2;
  const dx = towardX - centerX;
  const dy = towardY - centerY;
  if (dx === 0 && dy === 0) return { x: centerX, y: centerY };
  const reachX = dx === 0 ? Infinity : (box.width / 2 + ARROW_CLEARANCE) / Math.abs(dx);
  const reachY = dy === 0 ? Infinity : (box.height / 2 + ARROW_CLEARANCE) / Math.abs(dy);
  const reach = Math.min(reachX, reachY, 0.5);
  return { x: centerX + dx * reach, y: centerY + dy * reach };
}

interface LabelSpot {
  x: number;
  y: number;
  preference: number;
}

function labelTextWidth(text: string): number {
  let width = 0;
  for (const character of text) {
    width += character.codePointAt(0)! >= 0x2e80 ? LABEL_WIDE_CHAR_WIDTH : LABEL_CHAR_WIDTH;
  }
  return width;
}

function labelWidthFor(boardWidth: number): number {
  return boardWidth < NARROW_BOARD ? LABEL_NARROW_WIDTH : LABEL_MAX_WIDTH;
}

function labelSize(text: string, widest: number): { width: number; height: number } {
  const textWidth = labelTextWidth(text);
  const lines = Math.max(1, Math.ceil(textWidth / (widest - LABEL_PADDING)));
  return {
    width: Math.min(widest, textWidth + LABEL_PADDING),
    height: lines * LABEL_LINE_HEIGHT
  };
}

function labelSpots(arrow: DiagramArrow, labelWidth: number): LabelSpot[] {
  const flat = Math.abs(arrow.y2 - arrow.y1) < FLAT_ARROW_RISE;
  const beside = labelWidth / 2 + LABEL_SIDE_GAP;
  const shifts = flat
    ? [
        { x: 0, y: -FLAT_ARROW_LABEL_LIFT },
        { x: 0, y: FLAT_ARROW_LABEL_LIFT }
      ]
    : [
        { x: 0, y: 0 },
        { x: beside, y: 0 },
        { x: -beside, y: 0 }
      ];
  return LABEL_STOPS.flatMap((stop, stopIndex) =>
    shifts.map((shift, shiftIndex) => ({
      x: arrow.x1 + (arrow.x2 - arrow.x1) * stop + shift.x,
      y: arrow.y1 + (arrow.y2 - arrow.y1) * stop + shift.y,
      preference: stopIndex * LATER_STOP_COST + shiftIndex * OFF_ARROW_COST
    }))
  );
}

function centredBox(x: number, y: number, size: { width: number; height: number }): DiagramBox {
  return { x: x - size.width / 2, y: y - size.height / 2, width: size.width, height: size.height };
}

function sharedArea(a: DiagramBox, b: DiagramBox): number {
  const across = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const down = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return across > 0 && down > 0 ? across * down : 0;
}

function areaOutside(box: DiagramBox, width: number, height: number): number {
  return box.width * box.height - sharedArea(box, { x: 0, y: 0, width, height });
}

function pointsCovered(box: DiagramBox, arrow: DiagramArrow): number {
  let covered = 0;
  for (let sample = 0; sample <= ARROW_SAMPLES; sample++) {
    const x = arrow.x1 + ((arrow.x2 - arrow.x1) * sample) / ARROW_SAMPLES;
    const y = arrow.y1 + ((arrow.y2 - arrow.y1) * sample) / ARROW_SAMPLES;
    if (x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height) covered += 1;
  }
  return covered;
}

function placeLabels(arrows: DiagramArrow[], boxes: DiagramBox[], width: number, height: number): void {
  const sizes = arrows.map((arrow) => labelSize(arrow.label, labelWidthFor(width)));
  const labelled = arrows.map((_, index) => index).filter((index) => arrows[index]!.label);
  const placed = new Map<number, DiagramBox>();

  const costOf = (index: number, spot: LabelSpot): number => {
    const label = centredBox(spot.x, spot.y, sizes[index]!);
    let covered = areaOutside(label, width, height);
    for (const box of boxes) covered += sharedArea(label, box);
    for (const [other, otherLabel] of placed) if (other !== index) covered += sharedArea(label, otherLabel);
    let arrowsCovered = 0;
    arrows.forEach((arrow, other) => {
      if (other !== index) arrowsCovered += pointsCovered(label, arrow);
    });
    return covered * COVERED_AREA_COST + arrowsCovered * COVERED_ARROW_COST + spot.preference;
  };

  for (let pass = 0; pass < LABEL_PASSES; pass++) {
    for (const index of labelled) {
      const arrow = arrows[index]!;
      const spots = labelSpots(arrow, sizes[index]!.width);
      const best = spots.reduce((chosen, spot) => (costOf(index, spot) < costOf(index, chosen) ? spot : chosen));
      arrow.labelX = best.x;
      arrow.labelY = best.y;
      placed.set(index, centredBox(best.x, best.y, sizes[index]!));
    }
  }
}

function arrowsBetween(
  boxes: DiagramBox[],
  links: DiagramLink[],
  width: number,
  height: number
): DiagramArrow[] {
  const arrows = links.map((link) => {
    const from = boxes[link.from]!;
    const to = boxes[link.to]!;
    const start = edgePoint(from, to.x + to.width / 2, to.y + to.height / 2);
    const end = edgePoint(to, from.x + from.width / 2, from.y + from.height / 2);
    return {
      ...link,
      x1: start.x,
      y1: start.y,
      x2: end.x,
      y2: end.y,
      labelX: (start.x + end.x) / 2,
      labelY: (start.y + end.y) / 2
    };
  });
  placeLabels(arrows, boxes, width, height);
  return arrows;
}

function ringBoxWidth(width: number): number {
  return Math.min(BOX_WIDTH, (width - EDGE * 2) / 2.6);
}

function fitsOnRing(count: number, width: number): boolean {
  const boxWidth = ringBoxWidth(width);
  const radiusX = (width - boxWidth) / 2 - EDGE;
  return radiusX * Math.sin((2 * Math.PI) / count) >= boxWidth + RING_CLEARANCE / 2;
}

function ringLayout(order: number[], links: DiagramLink[], width: number): DiagramLayout {
  const count = order.length;
  const boxWidth = ringBoxWidth(width);
  const radiusX = (width - boxWidth) / 2 - EDGE;
  const radiusY = Math.max(96, 54 + count * 22);
  const height = radiusY * 2 + BOX_HEIGHT + EDGE * 2;
  const boxes: DiagramBox[] = new Array(count);
  order.forEach((node, position) => {
    const angle = -Math.PI / 2 + (position * 2 * Math.PI) / count;
    boxes[node] = {
      x: width / 2 + radiusX * Math.cos(angle) - boxWidth / 2,
      y: height / 2 + radiusY * Math.sin(angle) - BOX_HEIGHT / 2,
      width: boxWidth,
      height: BOX_HEIGHT
    };
  });
  return { width, height, boxes, arrows: arrowsBetween(boxes, links, width, height), labelWidth: labelWidthFor(width) };
}

function loopLayout(order: number[], links: DiagramLink[], width: number): DiagramLayout {
  const usable = width - EDGE * 2;
  const goingDown = order.slice(0, Math.ceil(order.length / 2));
  const goingUp = order.slice(goingDown.length).reverse();
  const labelled = links.some((link) => link.label);
  const columnGap = labelled ? LOOP_COLUMN_GAP : Math.min(LOOP_COLUMN_GAP, usable * 0.16);
  const boxWidth = Math.min(BOX_WIDTH, (usable - columnGap) / 2);
  const rowStep = BOX_HEIGHT + RING_CLEARANCE;
  const height = goingDown.length * rowStep - RING_CLEARANCE + EDGE * 2;
  const upOffset = ((goingDown.length - goingUp.length) * rowStep) / 2;
  const boxes: DiagramBox[] = new Array(order.length);
  goingDown.forEach((node, row) => {
    boxes[node] = { x: width / 2 + columnGap / 2, y: EDGE + row * rowStep, width: boxWidth, height: BOX_HEIGHT };
  });
  goingUp.forEach((node, row) => {
    boxes[node] = {
      x: width / 2 - columnGap / 2 - boxWidth,
      y: EDGE + upOffset + row * rowStep,
      width: boxWidth,
      height: BOX_HEIGHT
    };
  });
  return { width, height, boxes, arrows: arrowsBetween(boxes, links, width, height), labelWidth: labelWidthFor(width) };
}

function layeredLayout(count: number, links: DiagramLink[], width: number): DiagramLayout {
  const ranks = ranksOf(count, links);
  const rankCount = Math.max(...ranks) + 1;
  const members: number[][] = Array.from({ length: rankCount }, () => []);
  ranks.forEach((rank, node) => members[rank]!.push(node));
  const widest = Math.max(...members.map((group) => group.length));
  const usable = width - EDGE * 2;

  const labelled = links.some((link) => link.label);
  const gapAlong = labelled ? GAP_ALONG_LABELLED : GAP_ALONG;
  const sideways = rankCount * BOX_WIDTH + (rankCount - 1) * gapAlong <= usable;
  const boxes: DiagramBox[] = new Array(count);

  if (sideways) {
    const height = widest * BOX_HEIGHT + (widest - 1) * GAP_ACROSS + EDGE * 2;
    const span = rankCount * BOX_WIDTH + (rankCount - 1) * gapAlong;
    const left = (width - span) / 2;
    members.forEach((group, rank) => {
      const column = group.length * BOX_HEIGHT + (group.length - 1) * GAP_ACROSS;
      group.forEach((node, position) => {
        boxes[node] = {
          x: left + rank * (BOX_WIDTH + gapAlong),
          y: (height - column) / 2 + position * (BOX_HEIGHT + GAP_ACROSS),
          width: BOX_WIDTH,
          height: BOX_HEIGHT
        };
      });
    });
    return { width, height, boxes, arrows: arrowsBetween(boxes, links, width, height), labelWidth: labelWidthFor(width) };
  }

  const perRow = Math.max(1, Math.floor((usable + GAP_ACROSS) / (BOX_MIN_WIDTH + GAP_ACROSS)));
  const rows = members.flatMap((group) =>
    Array.from({ length: Math.ceil(group.length / perRow) }, (_, row) =>
      group.slice(row * perRow, (row + 1) * perRow)
    )
  );
  const longest = Math.max(...rows.map((row) => row.length));
  const boxWidth = Math.min(BOX_WIDTH, (usable - (longest - 1) * GAP_ACROSS) / longest);
  const spare = longest > 1 ? (usable - longest * boxWidth) / (longest - 1) : GAP_ACROSS;
  const gapAcross = labelled ? Math.max(GAP_ACROSS, Math.min(GAP_ACROSS_LABELLED, spare)) : GAP_ACROSS;
  const crowded = longest >= CROWDED_ROW && boxWidth < BOX_WIDTH;
  const labelledGap = crowded ? ROW_GAP_CROWDED : ROW_GAP_LABELLED;
  const rowGap = labelled ? labelledGap : ROW_GAP;
  const height = rows.length * BOX_HEIGHT + (rows.length - 1) * rowGap + EDGE * 2;
  rows.forEach((row, rowIndex) => {
    const span = row.length * boxWidth + (row.length - 1) * gapAcross;
    row.forEach((node, position) => {
      boxes[node] = {
        x: (width - span) / 2 + position * (boxWidth + gapAcross),
        y: EDGE + rowIndex * (BOX_HEIGHT + rowGap),
        width: boxWidth,
        height: BOX_HEIGHT
      };
    });
  });
  return { width, height, boxes, arrows: arrowsBetween(boxes, links, width, height), labelWidth: labelWidthFor(width) };
}

export function layoutDiagram(count: number, links: DiagramLink[], width: number): DiagramLayout {
  const order = ringOrder(count, links);
  if (!order) return layeredLayout(count, links, width);
  return fitsOnRing(count, width) ? ringLayout(order, links, width) : loopLayout(order, links, width);
}
