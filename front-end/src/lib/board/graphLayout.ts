import type { Formula } from "./expression";

export interface Scale {
  min: number;
  max: number;
  ticks: number[];
}

export interface PlotArea {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface PlotPoint {
  x: number;
  y: number;
}

const STEPS = [1, 2, 2.5, 5, 10];
const SAMPLES = 160;

export function niceScale(low: number, high: number, wanted = 5): Scale {
  const from = Math.min(low, high);
  const to = Math.max(low, high);
  const span = to - from || Math.abs(to) || 1;
  const rough = span / Math.max(1, wanted);
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = (STEPS.find((candidate) => candidate * magnitude >= rough) ?? 10) * magnitude;
  const flat = from === to;
  const min = Math.floor(from / step) * step - (flat ? step : 0);
  const max = Math.ceil(to / step) * step + (flat ? step : 0);
  const ticks: number[] = [];
  for (let index = 0; min + index * step <= max + step / 1000; index++) {
    ticks.push(Number((min + index * step).toPrecision(12)));
  }
  return { min, max: ticks.at(-1)!, ticks };
}

export function formatValue(value: number): string {
  if (!Number.isFinite(value)) return "";
  const rounded = Math.abs(value) >= 100 ? Math.round(value) : Number(value.toPrecision(4));
  return String(rounded);
}

export function plotArea(width: number, height: number): PlotArea {
  const left = 46;
  const top = 30;
  return { left, top, width: width - left - 16, height: height - top - 44 };
}

export function across(value: number, scale: Scale, area: PlotArea): number {
  return area.left + ((value - scale.min) / (scale.max - scale.min)) * area.width;
}

export function upward(value: number, scale: Scale, area: PlotArea): number {
  return area.top + area.height - ((value - scale.min) / (scale.max - scale.min)) * area.height;
}

export function sampleFormula(formula: Formula, from: number, to: number): PlotPoint[] {
  const points: PlotPoint[] = [];
  for (let index = 0; index <= SAMPLES; index++) {
    const x = from + ((to - from) * index) / SAMPLES;
    points.push({ x, y: formula(x) });
  }
  return points;
}

function quantile(sorted: number[], share: number): number {
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.round(share * (sorted.length - 1))))]!;
}

export function heightsWorthShowing(points: PlotPoint[]): [number, number] | null {
  const heights = points
    .map((point) => point.y)
    .filter(Number.isFinite)
    .sort((a, b) => a - b);
  if (heights.length < 2) return null;
  const lowest = heights[0]!;
  const highest = heights.at(-1)!;
  const middle = quantile(heights, 0.9) - quantile(heights, 0.1);
  const runsAway = middle > 0 && highest - lowest > 8 * middle;
  const low = runsAway ? quantile(heights, 0.05) : lowest;
  const high = runsAway ? quantile(heights, 0.95) : highest;
  return low === high ? [low - 1, high + 1] : [low, high];
}

export function curveSegments(points: PlotPoint[], heights: Scale): PlotPoint[][] {
  const reach = heights.max - heights.min;
  const segments: PlotPoint[][] = [];
  let current: PlotPoint[] = [];
  for (const point of points) {
    const drawable =
      Number.isFinite(point.y) && point.y >= heights.min - reach && point.y <= heights.max + reach;
    if (drawable) current.push(point);
    else if (current.length > 0) {
      segments.push(current);
      current = [];
    }
  }
  if (current.length > 0) segments.push(current);
  return segments.filter((segment) => segment.length > 1);
}
