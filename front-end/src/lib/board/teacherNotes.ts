import type { CodeBlock, QuestionBlock, RunProblem } from "./blocks";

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

export function learnerChoseNote(block: QuestionBlock, choice: number): string {
  const picked = `${BOARD_NOTE_PREFIX} The learner tapped "${block.choices[choice] ?? ""}".`;
  if (block.correct === null) return picked;
  if (block.correct === choice) return `${picked} That is the correct choice.`;
  return `${picked} That is not correct. The correct choice is "${block.choices[block.correct] ?? ""}", but do not say it yet: give a hint first.`;
}
