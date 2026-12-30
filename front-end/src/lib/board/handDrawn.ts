import rough from "roughjs";

export interface SketchStroke {
  d: string;
  width: number;
  cap?: "butt" | "round";
}

export type SketchPoint = [number, number];

const generator = rough.generator();
const ARROW_HEAD = 11;
const ARROW_SPREAD = 0.45;

function strokesOf(drawable: Parameters<typeof generator.toPaths>[0]): SketchStroke[] {
  return generator
    .toPaths(drawable)
    .filter((path) => path.stroke !== "none")
    .map((path) => ({ d: path.d, width: path.strokeWidth }));
}

export function sketchBox(width: number, height: number, seed: number, inset = 2): SketchStroke[] {
  return strokesOf(
    generator.rectangle(inset, inset, width - inset * 2, height - inset * 2, {
      seed,
      roughness: 1.3,
      bowing: 1.4,
      strokeWidth: 2
    })
  );
}

export function sketchLine(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  seed: number,
  strokeWidth = 2
): SketchStroke[] {
  return strokesOf(generator.line(x1, y1, x2, y2, { seed, roughness: 1.1, bowing: 1.6, strokeWidth }));
}

export function sketchArrow(x1: number, y1: number, x2: number, y2: number, seed: number): SketchStroke[] {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const wing = (turn: number) =>
    sketchLine(
      x2,
      y2,
      x2 - ARROW_HEAD * Math.cos(angle + turn),
      y2 - ARROW_HEAD * Math.sin(angle + turn),
      seed + 1,
      2
    );
  return [...sketchLine(x1, y1, x2, y2, seed), ...wing(ARROW_SPREAD), ...wing(-ARROW_SPREAD)];
}

export function sketchRing(size: number, seed: number): SketchStroke[] {
  return strokesOf(
    generator.circle(size / 2, size / 2, size - 4, { seed, roughness: 0.9, strokeWidth: 2 })
  );
}

export function sketchRect(x: number, y: number, width: number, height: number, seed: number): SketchStroke[] {
  return strokesOf(generator.rectangle(x, y, width, height, { seed, roughness: 1.1, bowing: 1.2, strokeWidth: 2 }));
}

export function sketchCircle(x: number, y: number, radius: number, seed: number): SketchStroke[] {
  return strokesOf(generator.circle(x, y, radius * 2, { seed, roughness: 0.9, strokeWidth: 2 }));
}

export function sketchPolygon(corners: SketchPoint[], seed: number): SketchStroke[] {
  return strokesOf(generator.polygon(corners, { seed, roughness: 1.1, bowing: 1.2, strokeWidth: 2 }));
}

export function sketchPolyline(points: SketchPoint[], seed: number, strokeWidth = 2.5): SketchStroke[] {
  return strokesOf(generator.linearPath(points, { seed, roughness: 0.8, bowing: 0.6, strokeWidth }));
}

export function inkDot(x: number, y: number, size: number): SketchStroke {
  return { d: `M${x - 0.25} ${y}h0.5`, width: size };
}

export function inkBar(x: number, from: number, to: number, width: number): SketchStroke {
  return { d: `M${x} ${from}V${to}`, width, cap: "butt" };
}

export function inkCurve(points: SketchPoint[], width = 2.75): SketchStroke {
  return { d: points.map(([x, y], index) => `${index === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`).join(""), width };
}

export function seedFrom(text: string): number {
  let seed = 7;
  for (let index = 0; index < text.length; index++) seed = (seed * 31 + text.charCodeAt(index)) % 100003;
  return seed + 1;
}
