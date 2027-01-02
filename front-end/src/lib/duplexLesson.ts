import type { BoardBlock } from "@/lib/board/blocks";
import { isGuessOpen } from "@/lib/board/outputGuess";
import { spokenWordCount } from "@/lib/board/pieces";
import { DUPLEX_APPEND_TOKEN_BUDGET } from "@/lib/constants";
import { drawingOf, hintOf, type LessonCheck, type LessonOutline, type LessonStep } from "@/lib/lessonPlan";

const WIDE_SCRIPT_FROM = 0x2e80;
const ARABIC_FROM = 0x0600;
const ARABIC_TO = 0x06ff;
const TOKENS_PER_WIDE_CHARACTER = 1.2;
const TOKENS_PER_ARABIC_CHARACTER = 0.7;
const TOKENS_PER_OTHER_CHARACTER = 0.3;
const CUT_MARK = " […]";
const SHARE_OF_THE_WORDS_THAT_COUNTS = 0.5;

function tokensOf(character: string): number {
  const code = character.codePointAt(0) ?? 0;
  if (code >= WIDE_SCRIPT_FROM) return TOKENS_PER_WIDE_CHARACTER;
  if (code >= ARABIC_FROM && code <= ARABIC_TO) return TOKENS_PER_ARABIC_CHARACTER;
  return TOKENS_PER_OTHER_CHARACTER;
}

export function tokensIn(text: string): number {
  let tokens = 0;
  for (const character of text) tokens += tokensOf(character);
  return tokens;
}

export function withinAppendBudget(text: string, budget = DUPLEX_APPEND_TOKEN_BUDGET): string {
  let spent = 0;
  let kept = 0;
  for (const character of text) {
    spent += tokensOf(character);
    if (spent > budget) return text.slice(0, kept).trimEnd() + CUT_MARK;
    kept += character.length;
  }
  return text;
}

export function wordsInParts(sentences: string[], budget = DUPLEX_APPEND_TOKEN_BUDGET): string[] {
  const parts: string[] = [];
  let part = "";
  for (const sentence of sentences.map((each) => each.trim()).filter(Boolean)) {
    const joined = part ? `${part} ${sentence}` : sentence;
    if (part && tokensIn(joined) > budget) {
      parts.push(part);
      part = sentence;
    } else {
      part = joined;
    }
  }
  if (part) parts.push(part);
  return parts.map((each) => withinAppendBudget(each, budget));
}

export function mostlySaid(said: string, script: string): boolean {
  return spokenWordCount(said) >= spokenWordCount(script) * SHARE_OF_THE_WORDS_THAT_COUNTS;
}

const SAY_THEM_NOW = "The prepared words for it follow: say them now, every sentence, in this order.";

function drawingThenNotes(drawing: string, notes: string[]): string {
  const kept = notes.filter(Boolean).join("\n");
  const room = Math.max(0, DUPLEX_APPEND_TOKEN_BUDGET - tokensIn(`${CUT_MARK}\n${kept}`));
  return withinAppendBudget(`${withinAppendBudget(drawing, room)}\n${kept}`);
}

export interface StepContextInput {
  number: number;
  outline: LessonOutline;
  step: LessonStep;
  block: BoardBlock;
  teacherAsks: boolean;
  feedbackOwed: LessonCheck | null;
}

function feedbackFirst(asked: LessonCheck): string {
  return `If the learner's last words were an answer to your question "${asked.question}", whose right answer is "${asked.answer}", and you have not told them how they did, say so in one short, kind sentence before the prepared words.`;
}

const OUTPUT_IS_HIDDEN =
  "The question is about what this program prints, and the board keeps the output hidden. Never tell the learner the output: after a second miss, or when they ask to be shown, delegate, and the backend goes through the program with them.";

function endingOf(check: LessonCheck | null, teacherAsks: boolean): string {
  if (!teacherAsks) return "After the prepared words, stop. Ask nothing.";
  if (!check) {
    return "After the prepared words, ask one short question of your own that only asks whether that makes sense or whether to go on.";
  }
  return `The prepared words end with your question: "${check.question}" The right answer, which you keep to yourself: "${check.answer}". Any reply with that meaning is right, also in other words. The hint, only for after a reply that is not right: "${hintOf(check)}"`;
}

export function stepContext({ number, outline, step, block, teacherAsks, feedbackOwed }: StepContextInput): string {
  const outlined = outline.steps[number - 1]!;
  const last = number === outline.steps.length ? "This is the last idea of these pages." : "";
  return drawingThenNotes(
    `The drawing for "${outlined.title}" (page ${outlined.page}) is on the learner's board now. The learner sees ${drawingOf(block)}`,
    [
      feedbackOwed ? feedbackFirst(feedbackOwed) : "",
      SAY_THEM_NOW,
      endingOf(step.check, teacherAsks),
      isGuessOpen(block) ? OUTPUT_IS_HIDDEN : "",
      last
    ]
  );
}

export function stepWords(step: LessonStep, teacherAsks: boolean): string[] {
  const question = teacherAsks && step.check ? [step.check.question] : [];
  return wordsInParts([...step.script, ...question]);
}

export function stepScript(step: LessonStep): string {
  return step.script.join(" ");
}

export function drawingContext(block: BoardBlock, unanswered: LessonCheck | null): string {
  const after = unanswered
    ? `Your question "${unanswered.question}" is still waiting for the learner's answer: keep its answer, "${unanswered.answer}", to yourself. The prepared words end with that question.`
    : "After the prepared words, ask in a few words of your own whether that helps.";
  return drawingThenNotes(`A new drawing is on the learner's board now. The learner sees ${drawingOf(block)}`, [
    SAY_THEM_NOW,
    after
  ]);
}

export const WALK_THROUGH_CONTEXT =
  "You are going through the program on the board with the learner now, line by line, because they could not work out what it prints. Each line lights up as you speak of it, and the output appears piece by piece. The prepared words follow: say them now, every sentence, in this order. Afterwards, ask in a few words of your own whether it makes sense now.";

export function drawingWords(step: LessonStep, unanswered: LessonCheck | null): string[] {
  return wordsInParts([...step.script, ...(unanswered ? [unanswered.question] : [])]);
}

export function stepWithoutDrawing(title: string, page: number, idea: string): string {
  return withinAppendBudget(
    `The drawing for "${title}" (page ${page}) could not be made, so nothing new is on the board. Teach this idea yourself now, in four or five short spoken sentences from the learner's pages: ${idea}`
  );
}

export function topicWords(topic: string): string {
  return withinAppendBudget(`The pages are open. Today's lesson: ${topic}`);
}

export function typedByLearner(text: string): string {
  return withinAppendBudget(
    `The learner typed this message instead of saying it: "${text}". The backend is already acting on it: do not delegate for it, and wait for your next note.`
  );
}

const ENDS_A_SENTENCE = /[.!?…:;,]$/;

export function joinedSpeech(said: string, next: string): string {
  if (!said) return next.trimStart();
  const needsSpace = ENDS_A_SENTENCE.test(said) && /^\S/.test(next);
  return needsSpace ? `${said} ${next}` : said + next;
}

export const NEXT_PAGES_WORDS = "That was the last idea on these pages. Now we turn to the next pages.";
export const PLACE_NOT_FOUND_CONTEXT =
  "The part of the book the learner asked for could not be found in its contents. Tell them so in one short sentence and ask them to name the chapter, the topic or the page number another way.";
export const PAGES_NOT_OPENED_CONTEXT =
  "The next pages could not be opened just now. Tell the learner so in one short sentence and ask whether to try again.";

function named(title: string, otherwise: string): string {
  return title ? `"${title}"` : otherwise;
}

export function chapterDoneWords(finished: string, next: string | null): string {
  const done = `That was the last idea of ${named(finished, "this part of the book")}.`;
  if (next === null) {
    return withinAppendBudget(`${done} That is the end of the book. Well done! Would you like to look at anything again?`);
  }
  return withinAppendBudget(`${done} Next in the book comes ${named(next, "the next part")}. Shall we go on to it?`);
}

export function openingPlaceWords(title: string, page: number): string {
  return withinAppendBudget(`Now we open ${named(title, `page ${page}`)}.`);
}

export function partTopicWords(topic: string): string {
  return withinAppendBudget(`These pages are about: ${topic}`);
}

export const GOODBYE_WORDS = "Say one short, warm goodbye sentence and nothing else.";
export const NOTHING_NEW_CONTEXT =
  "Nothing new goes on the board for this. The learner's last message is yours to answer in words, from the drawing on the board and their pages.";
export const DRAWING_FAILED_CONTEXT =
  "The drawing could not be made, so nothing new is on the board. Explain it in words instead, pointing at what is already on the board.";
export const NO_PLAN_CONTEXT =
  "No drawings could be prepared for these pages, so the board stays empty. Teach the pages yourself, one idea at a time in short spoken sentences, starting with the first idea on the first page.";
export const TEACH_WITHOUT_DRAWING_NOW =
  "Teach the idea in your latest note now, in four or five short spoken sentences, without speaking of a drawing.";
export const ANSWER_NOW = "Answer the learner's last message now, yourself, in two to four short spoken sentences.";
export const ANSWER_TYPED_NOW =
  "The learner has just typed a message instead of saying it. Answer it now, aloud, exactly as you would if they had said it.";
export const REACT_TO_BOARD_NOW =
  "The learner has just done something on the board, described in your latest note. React to it now, aloud, in one or two short sentences.";
export const BEGIN_WITHOUT_PLAN_NOW = "Begin teaching the first idea of the learner's pages now, in short spoken sentences.";
export const MINUTES_ENDING_CONTEXT =
  "The learner's lesson minutes run out in about forty seconds. Nothing new goes on the board any more. Their place in the book is saved, so they can carry on from here another time.";
export const WRAP_UP_NOW =
  "Finish kindly now, in two or three short sentences: say that today's minutes are nearly over, name the one thing worth remembering, and say that their place is saved. Ask nothing and start nothing new.";
export const PAUSE_NOW =
  "Stop speaking immediately. The learner has paused the lesson. Say nothing at all until you are told that the learner is back.";
export const RESUME_NOW =
  "The learner is back. Carry on from where you stopped: say again the sentence you were in the middle of, then go on.";
export const PRESENCE_NOW =
  "Ask the learner, in one short sentence, whether they are still there and would like to go on. Then wait for their answer.";
