import type { Citation } from "@/domain/entities/chat";
import type { DocumentPage } from "@/domain/entities/document";
import { boxesForSpan } from "@/domain/logic/citation/citation-boxes";
import type { CitationCandidate } from "@/domain/logic/citation/citation-types";
import type { QuoteLocator } from "@/domain/logic/citation/quote-locator";
import type { TextNormalizer } from "@/domain/logic/citation/text-normalizer";

export type { CitationCandidate } from "@/domain/logic/citation/citation-types";

export class CitationResolver {
  private static readonly MIN_QUOTE_LENGTH = 3;
  private static readonly MIN_QUOTE_LENGTH_CJK = 2;
  private static readonly CJK = /[぀-ヿ㐀-鿿豈-﫿ｦ-ﾟ]/;

  constructor(
    private readonly locator: QuoteLocator,
    private readonly textNormalizer: TextNormalizer
  ) { }

  resolve(candidates: ReadonlyArray<CitationCandidate>, pages: ReadonlyArray<DocumentPage>): Citation[] {

    const pageByNumber = new Map<number, DocumentPage>();
    for (const page of pages) {
      pageByNumber.set(page.pageNumber, page);
    }

    const resolved: Citation[] = [];
    const seen = new Set<string>();
    // Just past where the previous citation on each page began. A reply
    // walks down a page, so words that occur several times are taken at
    // their next occurrence from there, not always at their first. Counting
    // from the start, not the end, keeps a quote that overlaps the previous
    // one in reach.
    const searchFrom = new Map<number, number>();

    for (const candidate of candidates) {
      const page = pageByNumber.get(candidate.pageNumber);
      const quote = candidate.quote ? this.textNormalizer.canonicalize(candidate.quote).trim() : undefined;
      if (!page || !quote || !CitationResolver.longEnough(quote)) {
        continue;
      }
      const span = this.locator.locate(page.text, quote, searchFrom.get(page.pageNumber) ?? 0);
      if (!span) {
        continue;
      }
      searchFrom.set(page.pageNumber, span.start + 1);
      const key = `${page.pageNumber}:${span.start}:${span.end}`;
      if (seen.has(key)) {
        continue;
      }
      seen.add(key);
      resolved.push({
        pageNumber: page.pageNumber,
        start: span.start,
        end: span.end,
        quote: page.text.slice(span.start, span.end),
        ...CitationResolver.boxes(page, span.start, span.end)
      });
    }

    return resolved;
  }

  private static boxes(page: DocumentPage, start: number, end: number): Pick<Citation, "boxes"> {
    const boxes = boxesForSpan(page.text, page.boxes, start, end);
    return boxes.length > 0 ? { boxes } : {};
  }

  private static longEnough(quote: string): boolean {
    const min = CitationResolver.CJK.test(quote)
      ? CitationResolver.MIN_QUOTE_LENGTH_CJK
      : CitationResolver.MIN_QUOTE_LENGTH;
    return quote.length >= min;
  }
}
