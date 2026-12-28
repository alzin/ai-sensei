/**
 * Rough relative widths of characters, used to place the edge of a highlight
 * that covers only part of a line. Counting every character as equally wide
 * puts that edge off by about half a letter in Latin text, and by much more
 * on a line that mixes Latin with Japanese or Chinese.
 *
 * The back end keeps the same table (text-width.ts) for the boxes it sends.
 */

const WIDE = /[\u1100-\u115f\u2e80-\u303e\u3041-\u33ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60\uffe0-\uffe6]/;
const NARROW = new Set(" .,:;'`|!ijlItfr()[]{}/\\-\"1");
const BROAD = new Set("mwMW@%");

function charWidth(char: string): number {
  if (WIDE.test(char)) return 2;
  if (NARROW.has(char)) return 0.6;
  if (BROAD.has(char)) return 1.6;
  if (char >= "A" && char <= "Z") return 1.3;
  return 1;
}

export function textWidth(text: string): number {
  let width = 0;
  for (let i = 0; i < text.length; i += 1) width += charWidth(text[i]!);
  return width;
}

/** The share of `text`'s width taken by `[from, to)`, and by what precedes it. */
export function widthShares(
  text: string,
  from: number,
  to: number
): { lead: number; span: number } {
  const total = textWidth(text);
  if (total <= 0) return { lead: 0, span: 1 };
  return {
    lead: textWidth(text.slice(0, from)) / total,
    span: textWidth(text.slice(from, to)) / total
  };
}
