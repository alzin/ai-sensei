import type { CodeBlock, QuestionBlock, RunProblem } from "./blocks";
import type { GuessedCode } from "./outputGuess";

export const BOARD_NOTE_PREFIX = "[Board]";
export const BOARD_SHOWN =
  "Shown on the board. The learner is looking at it now: name its parts as you explain, and never ask them to imagine or picture it.";
export const BOARD_NOT_SHOWN = "Not shown.";

const PROBLEM_NOTES: Record<RunProblem, string> = {
  none: "",
  error: "The code stopped with an error.",
  timeout: "The code was stopped because it ran for too long.",
  unavailable: "The code could not be run in this browser."
};

function outputNote(output: string, problem: RunProblem): string {
  const shown = output.trim() ? `Output:\n${output.trim()}` : "It printed nothing.";
  return [PROBLEM_NOTES[problem], shown].filter(Boolean).join(" ");
}

export function codeShownNote(block: CodeBlock, output: string, problem: RunProblem, ran: boolean): string {
  if (block.predict) {
    return "Shown with the output hidden. Ask the learner to predict the output, then to press the button on the board to check.";
  }
  if (ran) return `Shown and run on the board. ${outputNote(output, problem)}`;
  return output.trim()
    ? "Shown with your expected output. It was not run: only JavaScript runs on the board."
    : "Shown without output and without a button, because only JavaScript runs on the board. To talk about what it prints, work it out from the code aloud.";
}

export function mathShownNote(unreadable: number[]): string {
  if (unreadable.length === 0) return BOARD_SHOWN;
  return `Shown, but step ${unreadable.join(" and ")} could not be drawn as math and appears as plain text. Use simple LaTeX next time.`;
}

export function learnerRevealedNote(output: string, problem: RunProblem): string {
  return `${BOARD_NOTE_PREFIX} The learner pressed the button and now sees the result. ${outputNote(output, problem)}`;
}

export function rightGuessNote(typed: string): string {
  return `${BOARD_NOTE_PREFIX} The learner typed what they think the program prints: "${typed.trim()}". That is right, and the output is on the board now. Say so warmly in one short sentence that names why, and ask whether to go on.`;
}

export function missedGuessNote(block: GuessedCode, typed: string): string {
  return `${BOARD_NOTE_PREFIX} The learner typed what they think the program prints: "${typed.trim()}". That is not right. The output is "${block.guess.prints}", but do not say it or any part of it. Say a few kind words, then this hint: "${block.guess.hint}" Then ask them to try once more, by typing or by saying it. Do not give the hint again after this.`;
}

export function walkThroughNote(block: GuessedCode): string {
  const words = block.guess.walk.map((step) => step.said).join(" ");
  return `${BOARD_NOTE_PREFIX} The learner could not work out what the program prints. Go through it with them now: each line lights up as you speak of it, and the output appears piece by piece. Say these words, every sentence, in this order, in the language you have been speaking: "${words}" Then ask in a few words whether it makes sense now.`;
}

export function learnerChoseNote(block: QuestionBlock, choice: number): string {
  const picked = `${BOARD_NOTE_PREFIX} The learner tapped "${block.choices[choice] ?? ""}".`;
  if (block.correct === null) return picked;
  if (block.correct === choice) return `${picked} That is the correct choice.`;
  return `${picked} That is not correct. The correct choice is "${block.choices[block.correct] ?? ""}", but do not say it yet: give a hint first.`;
}
