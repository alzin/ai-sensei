import type { BoardBlock, SketchShape } from "./blocks";
import { plainInk } from "./ink";

const STEM_LETTERS = 5;
const UNSPACED = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af\u0e00-\u0e7f]/;
const TOO_COMMON = new Set([
  "the", "and", "for", "are", "but", "not", "you", "all", "can", "has", "was", "its", "our", "out", "how", "why", "who"
]);

function shapeText(shape: SketchShape): string {
  return "text" in shape ? shape.text : "";
}

export function pieceTexts(block: BoardBlock): string[] | null {
  if (block.kind === "note") return block.lines;
  if (block.kind === "diagram") return block.nodes;
  if (block.kind === "pattern") return [...block.parts.map((part) => part.text), ...block.examples];
  if (block.kind === "table") return block.rows.map((row) => row.join(" "));
  if (block.kind === "math") return block.steps.map((step) => `${step.note} ${step.math}`);
  if (block.kind === "graph") return block.graph === "function" ? null : block.labels;
  if (block.kind === "sketch") return block.shapes.map(shapeText);
  if (block.kind === "code" && block.explained.length > 0) return block.explained.map(({ said }) => said);
  return null;
}

function wordsOf(text: string): string[] {
  return plainInk(text).toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}

function worthListeningFor(word: string): boolean {
  if (UNSPACED.test(word) || /\d/.test(word)) return true;
  return word.length > 3 || (word.length === 3 && !TOO_COMMON.has(word));
}

function isExact(word: string): boolean {
  return UNSPACED.test(word) || /\d/.test(word);
}

function stemOf(word: string): string {
  return isExact(word) ? word : word.slice(0, STEM_LETTERS);
}

export function pieceCues(texts: string[]): string[][] {
  const perPiece = texts.map((text) => wordsOf(text).filter(worthListeningFor));
  const pieces = new Map<string, number>();
  perPiece.forEach((words) =>
    new Set(words.map(stemOf)).forEach((stem) => pieces.set(stem, (pieces.get(stem) ?? 0) + 1))
  );
  return perPiece.map((words) => [...new Set(words)].filter((word) => pieces.get(stemOf(word)) === 1));
}

function isHeard(cue: string[], heard: string, heardWords: string[]): boolean {
  return cue.some((word) => {
    if (UNSPACED.test(word)) return heard.includes(word);
    if (isExact(word)) return heardWords.includes(word);
    return heardWords.some((spoken) => spoken.startsWith(stemOf(word)));
  });
}

export function pieceIsSaid(cues: string[][], said: string, piece: number): boolean {
  const spoken = said.toLowerCase();
  return isHeard(cues[piece] ?? [], spoken, wordsOf(spoken));
}

export function piecesHeard(cues: string[][], heard: string, shown: number, lookAhead = 2): number {
  const spoken = heard.toLowerCase();
  const spokenWords = wordsOf(spoken);
  const furthest = Math.min(cues.length, shown + lookAhead);
  for (let count = furthest; count > shown; count--) {
    if (isHeard(cues[count - 1]!, spoken, spokenWords)) return count;
  }
  return shown;
}

const SPOKEN_UNIT = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af\u0e00-\u0e7f]|[^\s\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af\u0e00-\u0e7f]+/gu;
const UNSPACED_UNIT_WORDS = 0.45;

function unitWords(unit: string): number {
  return UNSPACED.test(unit) ? UNSPACED_UNIT_WORDS : 1;
}

export function spokenWordCount(text: string): number {
  return (text.match(SPOKEN_UNIT) ?? []).reduce((total, unit) => total + unitWords(unit), 0);
}

export function firstWords(text: string, words: number): string {
  let total = 0;
  for (const match of text.matchAll(SPOKEN_UNIT)) {
    total += unitWords(match[0]);
    if (total >= words) return text.slice(0, match.index + match[0].length);
  }
  return text;
}
