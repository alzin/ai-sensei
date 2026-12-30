import type { Span } from "@/domain/logic/citation/citation-types";
import { longestSharedRun } from "@/domain/logic/citation/shared-run";
import type { TextNormalizer } from "@/domain/logic/citation/text-normalizer";
import type { TokenSimilarity } from "@/domain/logic/citation/token-similarity";

export class QuoteLocator {
  private static readonly FUZZY_MIN_SIMILARITY = 0.82;
  private static readonly COMPACT_MIN_LENGTH = 12;
  private static readonly COMPACT_MIN_LENGTH_CJK = 4;
  private static readonly PARTIAL_MIN_SHARE = 0.7;
  private static readonly PARTIAL_MIN_LENGTH = 16;
  private static readonly PARTIAL_MIN_LENGTH_CJK = 6;

  constructor(
    private readonly normalizer: TextNormalizer,
    private readonly similarity: TokenSimilarity
  ) { }

  locate(pageText: string, quote: string, after = 0): Span | null {
    const target = this.normalizer.collapseWhitespace(quote);
    if (after > 0) {
      const following = this.matchWhole(pageText, quote, target, after);
      if (following) {
        return following;
      }
    }
    return (
      this.matchWhole(pageText, quote, target, 0) ??
      this.matchPartial(pageText, quote) ??
      this.matchFuzzy(pageText, quote)
    );
  }

  private matchWhole(pageText: string, quote: string, target: string, from: number): Span | null {
    return (
      this.matchCollapsed(pageText, target, from) ??
      this.matchLooseExact(pageText, quote, from) ??
      this.matchCompact(pageText, quote, from)
    );
  }

  private static normalizedFrom(offsets: number[], position: number): number {
    if (position <= 0) return 0;
    const index = offsets.findIndex((offset) => offset >= position);
    return index === -1 ? offsets.length : index;
  }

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

  private matchCompact(pageText: string, quote: string, from: number): Span | null {
    const { normalized: compactQuote } = this.normalizer.compactWithOffsets(quote);
    const minLength = this.normalizer.hasCjk(quote)
      ? QuoteLocator.COMPACT_MIN_LENGTH_CJK
      : QuoteLocator.COMPACT_MIN_LENGTH;
    if (compactQuote.length < minLength) {
      return null;
    }
    const { normalized: compactPage, offsets } = this.normalizer.compactWithOffsets(pageText);
    const index = compactPage.indexOf(compactQuote, QuoteLocator.normalizedFrom(offsets, from));
    if (index === -1) {
      return null;
    }
    return this.normalizer.mapToSpan(offsets, index, compactQuote.length, pageText.length);
  }

  private matchPartial(pageText: string, quote: string): Span | null {
    const { normalized: compactQuote } = this.normalizer.compactWithOffsets(quote);
    const minLength = Math.max(
      this.normalizer.hasCjk(quote) ? QuoteLocator.PARTIAL_MIN_LENGTH_CJK : QuoteLocator.PARTIAL_MIN_LENGTH,
      Math.ceil(compactQuote.length * QuoteLocator.PARTIAL_MIN_SHARE)
    );
    const { normalized: compactPage, offsets } = this.normalizer.compactWithOffsets(pageText);
    const run = longestSharedRun(compactQuote, compactPage);
    if (run.length < minLength) {
      return null;
    }
    return this.normalizer.mapToSpan(offsets, run.start, run.length, pageText.length);
  }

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
