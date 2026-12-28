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
   * `after` is a position in the page the match should preferably follow.
   *
   * A quote can occur several times on a page, and not always in the same
   * form: once on one line, once broken across two. Every exact form is
   * looked for from `after` onwards first, so the nearest copy below the
   * previous citation wins whichever form it has. Only when nothing follows
   * `after` is the page searched from its top.
   */
  locate(pageText: string, quote: string, after = 0): Span | null {
    const target = this.normalizer.collapseWhitespace(quote);
    if (after > 0) {
      const following =
        this.matchCollapsed(pageText, target, after) ?? this.matchLooseExact(pageText, quote, after);
      if (following) {
        return following;
      }
    }
    return (
      this.matchCollapsed(pageText, target, 0) ??
      this.matchLooseExact(pageText, quote, 0) ??
      this.matchFuzzy(pageText, quote)
    );
  }

  /** The first index of `offsets` that maps to `position` or beyond. */
  private static normalizedFrom(offsets: number[], position: number): number {
    if (position <= 0) return 0;
    const index = offsets.findIndex((offset) => offset >= position);
    return index === -1 ? offsets.length : index;
  }

  /**
   * Whitespace-insensitive match at or after `from`, exact case first. A
   * quote that matches the page character for character is found here too,
   * with the same span.
   */
  private matchCollapsed(pageText: string, target: string, from: number): Span | null {
    if (!target) {
      return null;
    }
    const { normalized, offsets } = this.normalizer.collapseWithOffsets(pageText);
    const start = QuoteLocator.normalizedFrom(offsets, from);
    let index = normalized.indexOf(target, start);
    if (index === -1) {
      index = normalized.toLowerCase().indexOf(target.toLowerCase(), start);
    }
    if (index === -1) {
      return null;
    }
    return this.normalizer.mapToSpan(offsets, index, target.length, pageText.length);
  }

  /** Letters-and-digits match at or after `from`, tolerant of punctuation. */
  private matchLooseExact(pageText: string, quote: string, from: number): Span | null {
    const { normalized: looseQuote } = this.normalizer.looseWithOffsets(quote);
    if (!looseQuote) {
      return null;
    }
    const { normalized: loosePage, offsets } = this.normalizer.looseWithOffsets(pageText);
    const index = loosePage.indexOf(looseQuote, QuoteLocator.normalizedFrom(offsets, from));
    if (index === -1) {
      return null;
    }
    return this.normalizer.mapToSpan(offsets, index, looseQuote.length, pageText.length);
  }

  /** The best-matching window of the page, for a quote that is not verbatim. */
  private matchFuzzy(pageText: string, quote: string): Span | null {
    const { normalized: looseQuote } = this.normalizer.looseWithOffsets(quote);
    if (!looseQuote) {
      return null;
    }
    const { normalized: loosePage, offsets } = this.normalizer.looseWithOffsets(pageText);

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
