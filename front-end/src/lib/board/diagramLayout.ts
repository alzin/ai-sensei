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
}

export interface DiagramLayout {
  width: number;
  height: number;
  boxes: DiagramBox[];
  arrows: DiagramArrow[];
}

const BOX_WIDTH = 150;
const BOX_MIN_WIDTH = 92;
const BOX_HEIGHT = 62;
const GAP_ALONG = 64;
const GAP_ALONG_LABELLED = 132;
const ROW_GAP = 50;
const ROW_GAP_LABELLED = 84;
const GAP_ACROSS = 22;
const EDGE = 8;
const ARROW_CLEARANCE = 7;
const RING_CLEARANCE = 44;
const LOOP_COLUMN_GAP = 96;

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

function arrowsBetween(boxes: DiagramBox[], links: DiagramLink[]): DiagramArrow[] {
  return links.map((link) => {
    const from = boxes[link.from]!;
    const to = boxes[link.to]!;
    const start = edgePoint(from, to.x + to.width / 2, to.y + to.height / 2);
    const end = edgePoint(to, from.x + from.width / 2, from.y + from.height / 2);
    return { ...link, x1: start.x, y1: start.y, x2: end.x, y2: end.y };
  });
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
  return { width, height, boxes, arrows: arrowsBetween(boxes, links) };
}

function loopLayout(order: number[], links: DiagramLink[], width: number): DiagramLayout {
  const usable = width - EDGE * 2;
  const goingDown = order.slice(0, Math.ceil(order.length / 2));
  const goingUp = order.slice(goingDown.length).reverse();
  const columnGap = Math.min(LOOP_COLUMN_GAP, usable * 0.16);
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
  return { width, height, boxes, arrows: arrowsBetween(boxes, links) };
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
    return { width, height, boxes, arrows: arrowsBetween(boxes, links) };
  }

  const perRow = Math.max(1, Math.floor((usable + GAP_ACROSS) / (BOX_MIN_WIDTH + GAP_ACROSS)));
  const rows = members.flatMap((group) =>
    Array.from({ length: Math.ceil(group.length / perRow) }, (_, row) =>
      group.slice(row * perRow, (row + 1) * perRow)
    )
  );
  const longest = Math.max(...rows.map((row) => row.length));
  const boxWidth = Math.min(BOX_WIDTH, (usable - (longest - 1) * GAP_ACROSS) / longest);
  const rowGap = labelled ? ROW_GAP_LABELLED : ROW_GAP;
  const height = rows.length * BOX_HEIGHT + (rows.length - 1) * rowGap + EDGE * 2;
  rows.forEach((row, rowIndex) => {
    const span = row.length * boxWidth + (row.length - 1) * GAP_ACROSS;
    row.forEach((node, position) => {
      boxes[node] = {
        x: (width - span) / 2 + position * (boxWidth + GAP_ACROSS),
        y: EDGE + rowIndex * (BOX_HEIGHT + rowGap),
        width: boxWidth,
        height: BOX_HEIGHT
      };
    });
  });
  return { width, height, boxes, arrows: arrowsBetween(boxes, links) };
}

export function layoutDiagram(count: number, links: DiagramLink[], width: number): DiagramLayout {
  const order = ringOrder(count, links);
  if (!order) return layeredLayout(count, links, width);
  return fitsOnRing(count, width) ? ringLayout(order, links, width) : loopLayout(order, links, width);
}
