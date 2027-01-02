import type { BoardBlock, CodeBlock, WalkStep } from "./blocks";

const MARKS_A_LEARNER_MAY_LEAVE_OUT = /[\s,;:"'`()[\]{}]+/g;

export type GuessedCode = CodeBlock & { guess: NonNullable<CodeBlock["guess"]> };

function plainOutput(output: string): string {
  return output.normalize("NFKC").toLowerCase().replace(MARKS_A_LEARNER_MAY_LEAVE_OUT, " ").trim();
}

function withoutSpaces(output: string): string {
  return output.normalize("NFKC").replace(/\s+/g, "");
}

export function isRightGuess(typed: string, prints: string): boolean {
  const wanted = plainOutput(prints);
  return wanted ? plainOutput(typed) === wanted : withoutSpaces(typed) === withoutSpaces(prints);
}

export type GuessVerdict = "empty" | "right" | "firstMiss" | "secondMiss";

export function judgeGuess(block: GuessedCode, typed: string): GuessVerdict {
  if (!typed.trim()) return "empty";
  if (isRightGuess(typed, block.guess.prints)) return "right";
  return block.guessing === "missed" ? "secondMiss" : "firstMiss";
}

export function isGuessOpen(block: BoardBlock): block is GuessedCode {
  return block.kind === "code" && block.guess !== null && (block.guessing === "open" || block.guessing === "missed");
}

export function openGuessOn(blocks: BoardBlock[]): GuessedCode | null {
  return blocks.filter(isGuessOpen).at(-1) ?? null;
}

export function outputSoFar(walk: WalkStep[], stepsReached: number, prints: string): string {
  if (stepsReached >= walk.length) return prints;
  return walk
    .slice(0, stepsReached)
    .map((step) => step.prints)
    .filter((piece) => piece.trim())
    .join("\n");
}

export function walkKey(blockId: string): string {
  return `${blockId}/walk`;
}
