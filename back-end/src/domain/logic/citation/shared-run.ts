export interface SharedRun {
  readonly length: number;
  readonly start: number;
}

export function longestSharedRun(needle: string, haystack: string): SharedRun {
  let previous = new Uint16Array(needle.length + 1);
  let current = new Uint16Array(needle.length + 1);
  let best: SharedRun = { length: 0, start: 0 };
  for (let h = 1; h <= haystack.length; h += 1) {
    for (let n = 1; n <= needle.length; n += 1) {
      if (haystack[h - 1] !== needle[n - 1]) {
        current[n] = 0;
        continue;
      }
      const run = previous[n - 1]! + 1;
      current[n] = run;
      if (run > best.length) {
        best = { length: run, start: h - run };
      }
    }
    [previous, current] = [current, previous];
  }
  return best;
}
