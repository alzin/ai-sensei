import type { Span } from "@/domain/logic/citation/citation-types";

export class TextNormalizer {
  private static readonly CJK = /[぀-ヿ㐀-鿿豈-﫿ｦ-ﾟ]/;

  hasCjk(value: string): boolean {
    return TextNormalizer.CJK.test(value);
  }

  collapseWhitespace(value: string): string {
    return value.replace(/\s+/g, " ").trim();
  }

  canonicalize(value: string): string {
    return value.normalize("NFKC");
  }

  collapseWithOffsets(text: string): { normalized: string; offsets: number[] } {
    let normalized = "";
    const offsets: number[] = [];
    let inWhitespace = false;
    for (let i = 0; i < text.length; i += 1) {
      const char = text[i]!;
      if (/\s/.test(char)) {
        if (!inWhitespace && normalized.length > 0) {
          normalized += " ";
          offsets.push(i);
        }
        inWhitespace = true;
      } else {
        normalized += char;
        offsets.push(i);
        inWhitespace = false;
      }
    }
    return this.trimTrailingSpace(normalized, offsets);
  }

  looseWithOffsets(text: string): { normalized: string; offsets: number[] } {
    let normalized = "";
    const offsets: number[] = [];
    let inGap = true;
    for (let i = 0; i < text.length; i += 1) {
      const char = text[i]!;
      if (/[\p{L}\p{N}]/u.test(char)) {
        normalized += char.toLowerCase();
        offsets.push(i);
        inGap = false;
      } else if (!inGap) {
        normalized += " ";
        offsets.push(i);
        inGap = true;
      }
    }
    return this.trimTrailingSpace(normalized, offsets);
  }

  compactWithOffsets(text: string): { normalized: string; offsets: number[] } {
    let normalized = "";
    const offsets: number[] = [];
    for (let i = 0; i < text.length; i += 1) {
      const char = text[i]!;
      if (/[\p{L}\p{N}]/u.test(char)) {
        normalized += char.toLowerCase();
        offsets.push(i);
      }
    }
    return { normalized, offsets };
  }

  mapToSpan(
    offsets: number[],
    normalizedStart: number,
    normalizedLength: number,
    pageLength: number
  ): Span | null {
    const start = offsets[normalizedStart];
    const endIndex = normalizedStart + normalizedLength - 1;
    if (start === undefined || endIndex >= offsets.length) {
      return null;
    }
    const lastChar = offsets[endIndex];
    if (lastChar === undefined) {
      return null;
    }
    return { start, end: Math.min(pageLength, lastChar + 1) };
  }

  private trimTrailingSpace(
    normalized: string,
    offsets: number[]
  ): { normalized: string; offsets: number[] } {
    if (normalized.endsWith(" ")) {
      return { normalized: normalized.slice(0, -1), offsets: offsets.slice(0, -1) };
    }
    return { normalized, offsets };
  }
}
