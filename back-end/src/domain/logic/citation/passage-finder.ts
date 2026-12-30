import type { Reference } from "@/domain/entities/chat";
import type { DocumentPage } from "@/domain/entities/document";
import type { QuoteMatching } from "@/domain/logic/citation/citation-types";
import type { ReferenceSelector } from "@/domain/logic/citation/reference-selector";
import type { TextNormalizer } from "@/domain/logic/citation/text-normalizer";

export interface PassageQuery {
  readonly pages: ReadonlyArray<DocumentPage>;
  readonly pageNumber: number;
  readonly quote: string;
}

const PAGES_SEARCHED = 5;
const QUOTE_MAX_LENGTH = 300;
const PIECES_SEARCHED = 6;
const NEAR_CHARACTER_PAIRS_COMPARED = 4_000_000;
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
    const whole = [query.quote.trim().slice(0, QUOTE_MAX_LENGTH)];
    const pieces = this.piecesOf(query.quote);
    return (
      this.firstFound(query.pages, pageOrder, whole, "exact") ??
      this.firstFound(query.pages, pageOrder, whole, "near") ??
      this.firstFound(query.pages, pageOrder, pieces, "exact") ??
      this.firstFound(query.pages, pageOrder, pieces, "near")
    );
  }

  private firstFound(
    pages: ReadonlyArray<DocumentPage>,
    pageOrder: ReadonlyArray<number>,
    quotes: ReadonlyArray<string>,
    matching: QuoteMatching
  ): Reference | null {
    if (quotes.length === 0) return null;
    const quoteLength = quotes.reduce((total, quote) => total + quote.length, 0);
    let pairsLeft = NEAR_CHARACTER_PAIRS_COMPARED;
    for (const pageNumber of pageOrder) {
      if (matching === "near") {
        pairsLeft -= quoteLength * (pages.find((page) => page.pageNumber === pageNumber)?.text.length ?? 0);
        if (pairsLeft < 0) return null;
      }
      const reference = this.references.select({
        pages,
        citedCandidates: quotes.map((quote) => ({ pageNumber, quote })),
        matching
      });
      if (reference) return reference;
    }
    return null;
  }

  private piecesOf(quote: string): string[] {
    const pieces = quote
      .split(PIECE_BREAK)
      .map((piece) => piece.trim())
      .filter((piece) => piece.length >= this.minPieceLength(piece))
      .slice(0, PIECES_SEARCHED);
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
