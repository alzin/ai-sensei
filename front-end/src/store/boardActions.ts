import { isSettled, type CodeBlock, type QuestionBlock } from "@/lib/board/blocks";
import { learnerChoseNote, learnerRevealedNote } from "@/lib/board/teacherNotes";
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

export function answerBoardQuestion(block: QuestionBlock, choice: number): void {
  if (isSettled(block) || block.tried.includes(choice)) return;
  useBoardStore.getState().choose(block.id, choice);
  tellTeacher(learnerChoseNote(block, choice));
}
