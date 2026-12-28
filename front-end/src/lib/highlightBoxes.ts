import type { DocumentCitation } from "@/types";
import type { PlacedTextItem } from "@/lib/pdfTextMap";
import { locateCitationSpans, type TextSpan } from "@/lib/relocateCitation";
import { widthShares } from "@/lib/textWidth";

export interface HighlightBox {
  key: string;
  /** "fraction": shares of the page's width and height. "px": CSS pixels. */
  unit: "fraction" | "px";
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Strong RTL characters: Arabic and Hebrew, base and presentation blocks. */
const RTL_CHARS = /[\u0590-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/g;
/** Strong LTR letters: Latin, Greek, Cyrillic, and CJK (all read left→right). */
const LTR_CHARS = /[A-Za-z\u00C0-\u024F\u0370-\u03FF\u0400-\u04FF\u3040-\u30FF\u3400-\u9FFF]/g;

function isRightToLeft(text: string): boolean {
  const rtl = text.match(RTL_CHARS)?.length ?? 0;
  const ltr = text.match(LTR_CHARS)?.length ?? 0;
  return rtl > ltr;
}

function clipRunToSpan(
  item: PlacedTextItem,
  text: string,
  span: TextSpan
): Omit<HighlightBox, "key" | "unit"> {
  const from = Math.max(item.start, span.start);
  const to = Math.min(item.end, span.end);
  const whole = { x: item.x, y: item.y, width: item.width, height: item.height };
  if (
    item.end <= item.start ||
    Math.abs(item.rotation) > 0.01 ||
    (from <= item.start && to >= item.end)
  ) {
    return whole;
  }

  const shares = widthShares(text, from - item.start, to - item.start);
  const lead = isRightToLeft(text) ? 1 - shares.lead - shares.span : shares.lead;
  return {
    x: item.x + item.width * lead,
    y: item.y,
    width: item.width * shares.span,
    height: item.height
  };
}

/**
 * The boxes to draw for one citation on one page.
 *
 * The server's own boxes are used when it sent them: they come from the same
 * reading of the page as the quote, so they are right on scanned pages, text
 * inside pictures, columns and right-to-left text alike. Without them the
 * quote is looked up in the PDF's embedded text.
 */
export function collectHighlightBoxes(
  placed: ReadonlyArray<PlacedTextItem>,
  pageText: string,
  citation: DocumentCitation
): HighlightBox[] {
  if (citation.boxes?.length) {
    return citation.boxes.map((box, i) => ({ key: `s${i}`, unit: "fraction", ...box }));
  }

  const spans = locateCitationSpans(pageText, citation.quote);
  if (!spans.length) return [];

  const boxes: HighlightBox[] = [];
  placed.forEach((item, i) => {
    for (const span of spans) {
      if (item.end <= span.start || item.start >= span.end) continue;
      const text = pageText.slice(item.start, item.end);
      boxes.push({ key: `${i}`, unit: "px", ...clipRunToSpan(item, text, span) });
      break;
    }
  });
  return boxes;
}
