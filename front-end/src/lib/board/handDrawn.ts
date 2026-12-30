import rough from "roughjs";

export interface SketchStroke {
  d: string;
  width: number;
}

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

export function seedFrom(text: string): number {
  let seed = 7;
  for (let index = 0; index < text.length; index++) seed = (seed * 31 + text.charCodeAt(index)) % 100003;
  return seed + 1;
}
