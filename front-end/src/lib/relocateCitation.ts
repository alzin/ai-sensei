export interface TextSpan {
  start: number;
  end: number;
}

interface Normalized {
  text: string;
  offsets: number[];
}

type Normalizer = (value: string) => Normalized;

const MIN_FOUND_SHARE = 0.6;
const MIN_BARE_LENGTH = 4;
const MIN_BARE_LENGTH_CJK = 2;
const CJK = /[\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff\uff66-\uff9f]/;

export function locateCitationSpans(pageText: string, quote: string): TextSpan[] {
  if (!pageText || !quote.trim()) return [];
  const page = new PageIndex(pageText);

  const whole = page.find(quote, 0);
  if (whole) return [whole];

  const lines = quote
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const spans: TextSpan[] = [];
  let cursor = 0;
  let found = 0;
  let total = 0;
  for (const line of lines) {
    total += line.length;
    const span = page.find(line, cursor) ?? page.find(line, 0);
    if (!span) continue;
    spans.push(span);
    found += line.length;
    cursor = span.end;
  }
  return found >= total * MIN_FOUND_SHARE ? spans : [];
}

class PageIndex {
  private readonly cache = new Map<Normalizer, Normalized>();

  constructor(private readonly pageText: string) { }

  find(quote: string, from: number): TextSpan | null {
    const direct = this.pageText.indexOf(quote, from);
    if (direct !== -1) return { start: direct, end: direct + quote.length };
    return (
      this.findWith(collapse, quote, from, 1) ??
      this.findWith(loose, quote, from, 1) ??
      this.findWith(bare, quote, from, CJK.test(quote) ? MIN_BARE_LENGTH_CJK : MIN_BARE_LENGTH)
    );
  }

  private findWith(
    normalize: Normalizer,
    quote: string,
    from: number,
    minLength: number
  ): TextSpan | null {
    const target = normalize(quote).text;
    if (target.length < minLength) return null;
    let page = this.cache.get(normalize);
    if (!page) {
      page = normalize(this.pageText);
      this.cache.set(normalize, page);
    }
    const index = page.text.indexOf(target, firstAtOrAfter(page.offsets, from));
    if (index === -1) return null;
    const start = page.offsets[index];
    const last = page.offsets[index + target.length - 1];
    if (start === undefined || last === undefined) return null;
    return { start, end: Math.min(this.pageText.length, last + 1) };
  }
}

function firstAtOrAfter(offsets: number[], from: number): number {
  if (from <= 0) return 0;
  let low = 0;
  let high = offsets.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (offsets[mid]! < from) low = mid + 1;
    else high = mid;
  }
  return low;
}

function collapse(value: string): Normalized {
  return build(value, (char) => (/\s/.test(char) ? "gap" : char.toLowerCase()));
}

function loose(value: string): Normalized {
  return build(value, (char) => (/[\p{L}\p{N}]/u.test(char) ? char.toLowerCase() : "gap"));
}

function bare(value: string): Normalized {
  return build(value, (char) => (/[\p{L}\p{N}]/u.test(char) ? char.toLowerCase() : "drop"));
}

function build(value: string, classify: (char: string) => string): Normalized {
  let text = "";
  const offsets: number[] = [];
  let gapAt = -1;
  for (let i = 0; i < value.length; i += 1) {
    const kind = classify(value[i]!);
    if (kind === "drop") continue;
    if (kind === "gap") {
      if (text.length > 0 && gapAt === -1) gapAt = i;
      continue;
    }
    if (gapAt !== -1) {
      text += " ";
      offsets.push(gapAt);
      gapAt = -1;
    }
    for (let k = 0; k < kind.length; k += 1) offsets.push(i);
    text += kind;
  }
  return { text, offsets };
}
