export interface ClosestSubstring {
  readonly start: number;
  readonly length: number;
  readonly distance: number;
}

export function closestSubstring(needle: string, haystack: string): ClosestSubstring | null {
  const rows = needle.length;
  if (rows === 0 || haystack.length === 0) return null;

  let previousCost = new Uint32Array(rows + 1);
  let currentCost = new Uint32Array(rows + 1);
  let previousStart = new Uint32Array(rows + 1);
  let currentStart = new Uint32Array(rows + 1);
  for (let n = 0; n <= rows; n += 1) previousCost[n] = n;

  let best = { start: 0, end: 0, distance: rows };
  for (let h = 1; h <= haystack.length; h += 1) {
    currentCost[0] = 0;
    currentStart[0] = h;
    for (let n = 1; n <= rows; n += 1) {
      const swapped = previousCost[n - 1]! + (haystack[h - 1] === needle[n - 1] ? 0 : 1);
      const extraInHaystack = previousCost[n]! + 1;
      const missingInHaystack = currentCost[n - 1]! + 1;
      if (swapped <= extraInHaystack && swapped <= missingInHaystack) {
        currentCost[n] = swapped;
        currentStart[n] = previousStart[n - 1]!;
      } else if (extraInHaystack <= missingInHaystack) {
        currentCost[n] = extraInHaystack;
        currentStart[n] = previousStart[n]!;
      } else {
        currentCost[n] = missingInHaystack;
        currentStart[n] = currentStart[n - 1]!;
      }
    }
    if (currentCost[rows]! < best.distance) {
      best = { start: currentStart[rows]!, end: h, distance: currentCost[rows]! };
    }
    [previousCost, currentCost] = [currentCost, previousCost];
    [previousStart, currentStart] = [currentStart, previousStart];
  }

  if (best.end <= best.start) return null;
  return { start: best.start, length: best.end - best.start, distance: best.distance };
}
