import type { Span } from "@/domain/logic/citation/citation-types";
import type { TextNormalizer } from "@/domain/logic/citation/text-normalizer";
import type { TokenSimilarity } from "@/domain/logic/citation/token-similarity";

export class QuoteLocator {
  private static readonly FUZZY_MIN_SIMILARITY = 0.82;

  constructor(
    private readonly normalizer: TextNormalizer,
    private readonly similarity: TokenSimilarity
  ) { }

  /**
   * `after` is a position in the page the match should preferably follow: of
   * several exact occurrences, the first at or beyond it wins, and the page's
   * first occurrence is used when there is none.
   */
  locate(pageText: string, quote: string, after = 0): Span | null {
    const direct = QuoteLocator.indexOfPreferring(pageText, quote, after);
    if (direct !== -1) {
      return { start: direct, end: direct + quote.length };
    }
    return (
      this.matchCollapsed(pageText, this.normalizer.collapseWhitespace(quote), after) ??
      this.matchLoose(pageText, quote, after)
    );
  }

  private static indexOfPreferring(text: string, target: string, from: number): number {
    const later = from > 0 ? text.indexOf(target, from) : -1;
    return later !== -1 ? later : text.indexOf(target);
  }

  /** The first index of `offsets` that maps to `position` or beyond. */
  private static normalizedFrom(offsets: number[], position: number): number {
    if (position <= 0) return 0;
    const index = offsets.findIndex((offset) => offset >= position);
    return index === -1 ? offsets.length : index;
  }

  private matchCollapsed(pageText: string, target: string, after: number): Span | null {
    if (!target) {
      return null;
    }
    const { normalized, offsets } = this.normalizer.collapseWithOffsets(pageText);
    const from = QuoteLocator.normalizedFrom(offsets, after);
    let index = QuoteLocator.indexOfPreferring(normalized, target, from);
    if (index === -1) {
      index = QuoteLocator.indexOfPreferring(
        normalized.toLowerCase(),
        target.toLowerCase(),
        from
      );
    }
    if (index === -1) {
      return null;
    }
    return this.normalizer.mapToSpan(offsets, index, target.length, pageText.length);
  }

  private matchLoose(pageText: string, quote: string, after: number): Span | null {
    const { normalized: looseQuote } = this.normalizer.looseWithOffsets(quote);
    if (!looseQuote) {
      return null;
    }
    const { normalized: loosePage, offsets } = this.normalizer.looseWithOffsets(pageText);

    const direct = QuoteLocator.indexOfPreferring(
      loosePage,
      looseQuote,
      QuoteLocator.normalizedFrom(offsets, after)
    );
    if (direct !== -1) {
      return this.normalizer.mapToSpan(offsets, direct, looseQuote.length, pageText.length);
    }

    const quoteTokens = this.similarity.tokenize(quote);
    if (quoteTokens.size < 3) {
      return null;
    }
    const windowLength = Math.max(40, Math.min(looseQuote.length * 2, 600));
    const step = Math.max(20, Math.floor(windowLength / 4));
    let best: { score: number; index: number } | null = null;
    for (let i = 0; i + 10 < loosePage.length; i += step) {
      const sliceTokens = this.similarity.tokenize(loosePage.slice(i, i + windowLength));
      const score = this.similarity.jaccard(quoteTokens, sliceTokens);
      if (!best || score > best.score) {
        best = { score, index: i };
      }
    }
    if (!best || best.score < QuoteLocator.FUZZY_MIN_SIMILARITY) {
      return null;
    }
    return this.normalizer.mapToSpan(
      offsets,
      best.index,
      Math.min(windowLength, loosePage.length - best.index),
      pageText.length
    );
  }
}
