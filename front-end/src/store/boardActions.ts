import { isSettled, type CodeBlock, type QuestionBlock } from "@/lib/board/blocks";
import { judgeGuess, type GuessedCode } from "@/lib/board/outputGuess";
import { learnerChoseNote, learnerRevealedNote, missedGuessNote, rightGuessNote } from "@/lib/board/teacherNotes";
import { settleCodeOutput } from "./boardCode";
import { useBoardStore } from "./boardStore";
import { lessonEngine } from "./lessonEngine";
import { useSessionStore } from "./sessionStore";

function tellTeacher(note: string): void {
  if (useSessionStore.getState().liveCall) lessonEngine().sendText(note, { hidden: true });
}

export async function revealCodeOutput(block: CodeBlock): Promise<void> {
  const outcome = await settleCodeOutput(block);
  tellTeacher(learnerRevealedNote(outcome.output, outcome.problem));
}

export function goThroughCode(block: GuessedCode): void {
  const withTheTeacher = useSessionStore.getState().liveCall && lessonEngine().walkThrough(block);
  if (!withTheTeacher) useBoardStore.getState().settleGuess(block.id, "shown");
}

export function guessOutput(block: GuessedCode, typed: string): void {
  const inALesson = useSessionStore.getState().liveCall;
  const verdict = judgeGuess(block, typed);
  if (verdict === "secondMiss") goThroughCode(block);
  if (verdict === "right") {
    useBoardStore.getState().settleGuess(block.id, "right");
    if (inALesson) lessonEngine().guessedOnBoard(rightGuessNote(typed), true);
  }
  if (verdict === "firstMiss") {
    useBoardStore.getState().missGuess(block.id);
    if (inALesson) lessonEngine().guessedOnBoard(missedGuessNote(block, typed), false);
  }
}

export function answerBoardQuestion(block: QuestionBlock, choice: number): void {
  if (isSettled(block) || block.tried.includes(choice)) return;
  useBoardStore.getState().choose(block.id, choice);
  tellTeacher(learnerChoseNote(block, choice));
}
