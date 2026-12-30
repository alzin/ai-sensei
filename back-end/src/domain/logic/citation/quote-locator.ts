import type { QuoteMatching, Span } from "@/domain/logic/citation/citation-types";
import { closestSubstring } from "@/domain/logic/citation/closest-substring";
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
  private static readonly CLOSEST_MAX_DISTANCE_SHARE = 0.2;
  private static readonly CLOSEST_MIN_LENGTH = 16;
  private static readonly CLOSEST_MIN_LENGTH_CJK = 8;
  private static readonly CLOSEST_MAX_LENGTH = 300;
  private static readonly WORD_SNAP_REACH = 12;
  private static readonly WORD_CHARACTER = /[\p{L}\p{N}]/u;

  constructor(
    private readonly normalizer: TextNormalizer,
    private readonly similarity: TokenSimilarity
  ) { }

  locate(pageText: string, quote: string, after = 0, matching: QuoteMatching = "near"): Span | null {
    const target = this.normalizer.collapseWhitespace(quote);
    if (after > 0) {
      const following = this.matchWhole(pageText, quote, target, after);
      if (following) {
        return following;
      }
    }
    const whole = this.matchWhole(pageText, quote, target, 0);
    if (whole || matching === "exact") {
      return whole;
    }
    return (
      this.matchPartial(pageText, quote) ??
      this.matchClosest(pageText, quote) ??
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
    return this.wholeWords(
      pageText,
      quote,
      this.normalizer.mapToSpan(offsets, run.start, run.length, pageText.length)
    );
  }

  private matchClosest(pageText: string, quote: string): Span | null {
    const compactQuote = this.normalizer
      .compactWithOffsets(quote)
      .normalized.slice(0, QuoteLocator.CLOSEST_MAX_LENGTH);
    const minLength = this.normalizer.hasCjk(quote)
      ? QuoteLocator.CLOSEST_MIN_LENGTH_CJK
      : QuoteLocator.CLOSEST_MIN_LENGTH;
    if (compactQuote.length < minLength) {
      return null;
    }
    const { normalized: compactPage, offsets } = this.normalizer.compactWithOffsets(pageText);
    const closest = closestSubstring(compactQuote, compactPage);
    if (!closest || closest.distance > compactQuote.length * QuoteLocator.CLOSEST_MAX_DISTANCE_SHARE) {
      return null;
    }
    return this.wholeWords(
      pageText,
      quote,
      this.normalizer.mapToSpan(offsets, closest.start, closest.length, pageText.length)
    );
  }

  private wholeWords(pageText: string, quote: string, span: Span | null): Span | null {
    if (!span || this.normalizer.hasCjk(quote)) return span;
    let start = QuoteLocator.nearestWordEdge(pageText, span.start);
    let end = QuoteLocator.nearestWordEdge(pageText, span.end);
    while (start < end && /\s/.test(pageText[start]!)) start += 1;
    while (end > start && /\s/.test(pageText[end - 1]!)) end -= 1;
    return start < end ? { start, end } : span;
  }

  private static nearestWordEdge(pageText: string, position: number): number {
    const insideWord = (index: number) =>
      index > 0 &&
      index < pageText.length &&
      QuoteLocator.WORD_CHARACTER.test(pageText[index - 1]!) &&
      QuoteLocator.WORD_CHARACTER.test(pageText[index]!);
    if (!insideWord(position)) return position;
    let before = position;
    while (insideWord(before)) before -= 1;
    let after = position;
    while (insideWord(after)) after += 1;
    const nearest = position - before <= after - position ? before : after;
    return Math.abs(nearest - position) <= QuoteLocator.WORD_SNAP_REACH ? nearest : position;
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
