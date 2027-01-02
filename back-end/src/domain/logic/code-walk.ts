import type { LineSpan, WalkStep } from "@/domain/entities/lesson-plan";

const LONGEST_GUESS_LINES = 6;
const LONGEST_GUESS_CHARS = 160;
const WHOLE_PROGRAM: LineSpan = { first: 0, last: 0 };

export interface CopiedSpan {
  readonly first?: unknown;
  readonly last?: unknown;
  readonly code?: unknown;
}

export interface CopiedSentence extends CopiedSpan {
  readonly said: string;
}

export interface CopiedWalkStep extends CopiedSentence {
  readonly prints: string;
}

function outputLines(output: string): string[] {
  const lines = output.replace(/\r\n/g, "\n").split("\n").map((line) => line.trimEnd());
  while (lines.length > 0 && !lines[0]) lines.shift();
  while (lines.length > 0 && !lines.at(-1)) lines.pop();
  return lines;
}

export function tidyOutput(output: string): string {
  return outputLines(output).join("\n");
}

export function sameOutput(one: string, other: string): boolean {
  return tidyOutput(one) === tidyOutput(other);
}

export function spokenOutput(output: string): string {
  return outputLines(output)
    .map((line) => line.trim())
    .filter(Boolean)
    .join(", ");
}

function numberOr(value: unknown, otherwise: number): number {
  return Number.isInteger(value) ? (value as number) : otherwise;
}

function whereItSits(copied: string, near: number, code: ReadonlyArray<string>): number {
  const places = code.flatMap((line, index) => (line.trim() === copied ? [index + 1] : []));
  if (places.length === 0) return near;
  return places.reduce((best, place) => (Math.abs(place - near) < Math.abs(best - near) ? place : best));
}

export function spanInCode(span: CopiedSpan, code: ReadonlyArray<string>): LineSpan {
  const counted = numberOr(span.first, 0);
  const copied = typeof span.code === "string" ? span.code.trim() : "";
  if (counted < 1 && !copied) return WHOLE_PROGRAM;
  const first = copied ? whereItSits(copied, counted, code) : counted;
  if (first < 1 || first > code.length) return WHOLE_PROGRAM;
  const reach = Math.max(0, numberOr(span.last, counted) - counted);
  return { first, last: Math.min(code.length, first + reach) };
}

export function linesOfSentences(
  sentences: ReadonlyArray<CopiedSentence>,
  code: ReadonlyArray<string>
): LineSpan[] | undefined {
  const lines = sentences.map((sentence) => spanInCode(sentence, code));
  return lines.some(({ first }) => first > 0) ? lines : undefined;
}

function addsUpTo(walk: ReadonlyArray<WalkStep>, prints: string): boolean {
  const printed = walk.map((step) => step.prints).filter((piece) => piece.trim());
  return sameOutput(printed.join("\n"), prints);
}

export function walkThrough(
  steps: ReadonlyArray<CopiedWalkStep>,
  prints: string,
  code: ReadonlyArray<string>
): WalkStep[] {
  const walk = steps
    .filter((step) => step.said.trim())
    .map((step) => ({ ...spanInCode(step, code), said: step.said.trim(), prints: tidyOutput(step.prints) }));
  return addsUpTo(walk, prints) ? walk : walk.map((step) => ({ ...step, prints: "" }));
}

export function worthGuessing(prints: string): boolean {
  const lines = outputLines(prints);
  return lines.length > 0 && lines.length <= LONGEST_GUESS_LINES && prints.length <= LONGEST_GUESS_CHARS;
}
