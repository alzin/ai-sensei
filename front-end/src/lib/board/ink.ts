export interface InkPart {
  text: string;
  marked: boolean;
  reading: string;
}

const MARKUP = /\*\*([^*]+)\*\*|\{([^{}|]+)\|([^{}|]+)\}/g;

function readings(text: string, marked: boolean): InkPart[] {
  const parts: InkPart[] = [];
  let position = 0;
  for (const match of text.matchAll(/\{([^{}|]+)\|([^{}|]+)\}/g)) {
    if (match.index > position) parts.push({ text: text.slice(position, match.index), marked, reading: "" });
    parts.push({ text: match[1]!, marked, reading: match[2]! });
    position = match.index + match[0].length;
  }
  if (position < text.length) parts.push({ text: text.slice(position), marked, reading: "" });
  return parts;
}

export function inkParts(text: string): InkPart[] {
  const parts: InkPart[] = [];
  let position = 0;
  for (const match of text.matchAll(MARKUP)) {
    if (match.index > position) parts.push({ text: text.slice(position, match.index), marked: false, reading: "" });
    if (match[1] !== undefined) parts.push(...readings(match[1], true));
    else parts.push({ text: match[2]!, marked: false, reading: match[3]! });
    position = match.index + match[0].length;
  }
  if (position < text.length) parts.push({ text: text.slice(position), marked: false, reading: "" });
  return parts;
}

export function plainInk(text: string): string {
  return inkParts(text)
    .map((part) => part.text)
    .join("");
}
