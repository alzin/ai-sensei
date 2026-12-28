import type { CitationBox } from "@/domain/entities/chat";
import { PAGE_BOX_FIELDS, PAGE_BOX_SCALE } from "@/domain/entities/document";
import { widthShares } from "@/domain/logic/citation/text-width";

/** A span this long is a loose match, not a quote; boxes beyond this add nothing. */
const MAX_BOXES = 80;
/** Pages are taller than wide; this turns stored shares back into a real shape. */
const PAGE_HEIGHT_TO_WIDTH = 1.4;
const VERTICAL_RATIO = 1.5;

/** Strong RTL characters: Arabic and Hebrew, base and presentation blocks. */
const RTL_CHARS = /[\u0590-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/g;
/** Strong LTR letters: Latin, Greek, Cyrillic, and CJK (all read left→right). */
const LTR_CHARS = /[A-Za-z\u00C0-\u024F\u0370-\u03FF\u0400-\u04FF\u3040-\u30FF\u3400-\u9FFF]/g;

function isRightToLeft(text: string): boolean {
  const rtl = text.match(RTL_CHARS)?.length ?? 0;
  const ltr = text.match(LTR_CHARS)?.length ?? 0;
  return rtl > ltr;
}

/**
 * Where `[start, end)` of a page's text sits on the page.
 *
 * `pageBoxes` is the page's stored positions (see DocumentPage.boxes). A piece
 * of text the span covers only partly is cut along its reading direction, by
 * the estimated width of its characters.
 */
export function boxesForSpan(
  pageText: string,
  pageBoxes: ReadonlyArray<number> | undefined,
  start: number,
  end: number
): CitationBox[] {
  if (!pageBoxes || end <= start) return [];
  const out: CitationBox[] = [];
  for (let i = 0; i + PAGE_BOX_FIELDS <= pageBoxes.length; i += PAGE_BOX_FIELDS) {
    const pieceStart = pageBoxes[i]!;
    const pieceEnd = pageBoxes[i + 1]!;
    if (pieceEnd <= start || pieceStart >= end || pieceEnd <= pieceStart) continue;

    let x = pageBoxes[i + 2]!;
    let y = pageBoxes[i + 3]!;
    let width = pageBoxes[i + 4]!;
    let height = pageBoxes[i + 5]!;
    if (width <= 0 || height <= 0) continue;

    const from = Math.max(start, pieceStart);
    const to = Math.min(end, pieceEnd);
    if (from > pieceStart || to < pieceEnd) {
      const text = pageText.slice(pieceStart, pieceEnd);
      const shares = widthShares(text, from - pieceStart, to - pieceStart);
      const vertical =
        text.length > 1 && height * PAGE_HEIGHT_TO_WIDTH > width * VERTICAL_RATIO;
      if (vertical) {
        y += height * shares.lead;
        height *= shares.span;
      } else {
        const lead = isRightToLeft(text) ? 1 - shares.lead - shares.span : shares.lead;
        x += width * lead;
        width *= shares.span;
      }
    }
    out.push({
      x: share(x),
      y: share(y),
      width: share(width),
      height: share(height)
    });
    if (out.length >= MAX_BOXES) break;
  }
  return out;
}

function share(value: number): number {
  return Math.round(Math.max(0, Math.min(PAGE_BOX_SCALE, value))) / PAGE_BOX_SCALE;
}

/** Keeps a list of positions only if it has the stored shape. */
export function validPageBoxes(value: unknown): number[] | undefined {
  if (!Array.isArray(value) || value.length === 0 || value.length % PAGE_BOX_FIELDS !== 0) {
    return undefined;
  }
  for (const entry of value) {
    if (typeof entry !== "number" || !Number.isFinite(entry) || entry < 0) return undefined;
  }
  return value as number[];
}
