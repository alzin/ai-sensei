import type { Reference } from "@/domain/entities/chat";
import type { DocumentPage } from "@/domain/entities/document";
import type { ReferenceSelector } from "@/domain/logic/citation/reference-selector";
import type { TextNormalizer } from "@/domain/logic/citation/text-normalizer";

export interface PassageQuery {
  readonly pages: ReadonlyArray<DocumentPage>;
  readonly pageNumber: number;
  readonly quote: string;
}

const PAGES_SEARCHED = 7;
const PIECE_BREAK = /(?<=[.!?;:…])\s+|(?<=[。！？；：])\s*|\s*[—–•]\s*|\n+/u;
const PIECE_MIN_LENGTH = 12;
const PIECE_MIN_LENGTH_CJK = 6;

export class PassageFinder {
  constructor(
    private readonly references: Pick<ReferenceSelector, "select">,
    private readonly normalizer: Pick<TextNormalizer, "hasCjk">
  ) { }

  find(query: PassageQuery): Reference | null {
    const pageOrder = nearestFirst(query.pages, query.pageNumber);
    return (
      this.firstFound(query.pages, pageOrder, [query.quote]) ??
      this.firstFound(query.pages, pageOrder, this.piecesOf(query.quote))
    );
  }

  private firstFound(
    pages: ReadonlyArray<DocumentPage>,
    pageOrder: ReadonlyArray<number>,
    quotes: ReadonlyArray<string>
  ): Reference | null {
    if (quotes.length === 0) return null;
    for (const pageNumber of pageOrder) {
      const reference = this.references.select({
        pages,
        citedCandidates: quotes.map((quote) => ({ pageNumber, quote }))
      });
      if (reference) return reference;
    }
    return null;
  }

  private piecesOf(quote: string): string[] {
    const pieces = quote
      .split(PIECE_BREAK)
      .map((piece) => piece.trim())
      .filter((piece) => piece.length >= this.minPieceLength(piece));
    return pieces.length === 1 && pieces[0] === quote.trim() ? [] : pieces;
  }

  private minPieceLength(piece: string): number {
    return this.normalizer.hasCjk(piece) ? PIECE_MIN_LENGTH_CJK : PIECE_MIN_LENGTH;
  }
}

function nearestFirst(pages: ReadonlyArray<DocumentPage>, pageNumber: number): number[] {
  return pages
    .map((page) => page.pageNumber)
    .sort((a, b) => Math.abs(a - pageNumber) - Math.abs(b - pageNumber) || a - b)
    .slice(0, PAGES_SEARCHED);
}
