import { BOARD_TOOL_LAYOUT, layoutBlockFrom } from "@/lib/board/regionLayout";
import {
  boardBlockFromTool,
  type BoardBlock,
  type BoardDraft,
  type CodeBlock,
  type CodeSentence,
  type LineSpan,
  type WalkStep
} from "@/lib/board/blocks";
import { pieceTexts } from "@/lib/board/pieces";
import { BOARD_NOT_SHOWN } from "@/lib/board/teacherNotes";

export const TOOL_TEACH_STEP = "teach_step";
export const TOOL_DRAW_IDEA = "draw_idea";
export const TOOL_OPEN_CHAPTER = "open_chapter";

export interface LessonOutlineStep {
  title: string;
  page: number;
  idea: string;
  visual: string;
  check: boolean;
}

export interface LessonOutline {
  language: string;
  topic: string;
  steps: LessonOutlineStep[];
}

export interface LessonCheck {
  question: string;
  answer: string;
  hint?: string;
}

export interface LessonStep {
  board: { tool: string; args: Record<string, unknown> };
  script: string[];
  lines?: LineSpan[];
  guess?: { prints: string; walk: WalkStep[] };
  check: LessonCheck | null;
  quote: string | null;
}

const DRAWING_NAMES: Record<BoardBlock["kind"], string> = {
  note: "key words",
  diagram: "a diagram",
  pattern: "a sentence pattern",
  code: "code",
  question: "a question card",
  table: "a table",
  math: "worked math",
  graph: "a graph",
  sketch: "a sketch"
};

export const NO_LESSON_PLAN = `${BOARD_NOT_SHOWN} There is no lesson plan for these pages. Teach the next idea of the page yourself: call ONE board tool for it, then explain what you drew.`;

export type LessonOpening = "begin" | "teaching";

const ONLY_THAT = "Say nothing else, and call no tool.";
const ABOUT_TODAY = "tell the learner what today's lesson is about, in one or two sentences of your own, from this:";

export const WELCOME_PROMPT = `START THE CALL. Say hello warmly in one short sentence and tell the learner you are just opening their pages. ${ONLY_THAT}`;
export const BEGIN_PROMPT = "You have the learner's pages open now. Begin the lesson, without greeting again.";
export const BEGIN_WITHOUT_PLAN = `${BEGIN_PROMPT} Teach the first idea on the first page: call ONE board tool for it, then explain what you drew.`;

export function greetingPrompt(topic: string): string {
  return `START THE CALL. Say hello warmly in one short sentence, then ${ABOUT_TODAY} "${topic}" ${ONLY_THAT}`;
}

export function topicPrompt(topic: string): string {
  return `The pages are open. Without greeting again, ${ABOUT_TODAY} "${topic}" ${ONLY_THAT}`;
}

const FIRST_MOVES: Record<LessonOpening, string> = {
  begin: "Call teach_step for step 1 now, and say nothing before it.",
  teaching: "Begin with step 1: call teach_step for it."
};

export interface PlanProgress {
  started: number;
  finished: number;
  unanswered: LessonCheck | null;
}

export const NOT_STARTED: PlanProgress = { started: 0, finished: 0, unanswered: null };

function nextMove(opening: LessonOpening, progress: PlanProgress, steps: number): string {
  const { started, finished, unanswered } = progress;
  if (started < 1) return FIRST_MOVES[opening];
  if (finished < started) {
    return `You were in the middle of step ${started}: call teach_step for step ${started} again and teach it from its start.`;
  }
  if (unanswered) {
    return `You have finished step ${started} and asked the learner: "${unanswered.question}" The right answer, which you keep to yourself: "${unanswered.answer}". They have not answered yet: ask it again in a few words and wait for their answer.${hintFor(unanswered)}`;
  }
  if (started >= steps) return "You have taught every step. Call teach_step again only when the learner asks to see a step again.";
  return `You have finished step ${started}. Step ${started + 1} is next: call teach_step for it when it is time to go on.`;
}

const PLAN_HEADING =
  "LESSON PLAN for these pages. A drawing is prepared for every step: call teach_step with the step's number to put it on the board and get your notes.";

function planLines(outline: LessonOutline): string[] {
  return outline.steps.map((step, index) => `${index + 1}. ${step.title} (page ${step.page}): ${step.idea}`);
}

export function lessonPlanBrief(outline: LessonOutline, progress: PlanProgress, opening: LessonOpening): string {
  return [PLAN_HEADING, ...planLines(outline), nextMove(opening, progress, outline.steps.length)].join("\n");
}

export const FIRST_STEP_ARGUMENTS = JSON.stringify({ step: 1 });

export function planUnderWay(outline: LessonOutline): string {
  return [
    "You have the learner's pages open now.",
    "",
    PLAN_HEADING,
    ...planLines(outline),
    "You have called teach_step for step 1. Call it for each later step when its turn comes."
  ].join("\n");
}

export function withLessonPlan(
  prompt: string,
  outline: LessonOutline | null,
  progress: PlanProgress,
  opening: LessonOpening
): string {
  return outline ? `${prompt}\n\n${lessonPlanBrief(outline, progress, opening)}` : prompt;
}

export function stepNumberOf(argumentsJson: string): number {
  try {
    const step = Number((JSON.parse(argumentsJson) as { step?: unknown }).step);
    return Number.isInteger(step) ? step : 0;
  } catch {
    return 0;
  }
}

const NO_LINE: LineSpan = { first: 0, last: 0 };

function sentencesOf(step: LessonStep, learnerAnswers: boolean): CodeSentence[] {
  const explained = step.script.map((said, index) => ({ said, ...(step.lines?.[index] ?? NO_LINE) }));
  const question = learnerAnswers && step.check ? [{ said: step.check.question, ...NO_LINE }] : [];
  return [...explained, ...question];
}

function taughtCode(block: CodeBlock, step: LessonStep, learnerAnswers: boolean): CodeBlock {
  const toGuess = learnerAnswers && step.guess && step.check ? step.guess : null;
  return {
    ...block,
    expectedOutput: block.expectedOutput || (step.guess?.prints ?? ""),
    predict: false,
    explained: sentencesOf(step, learnerAnswers),
    guess: toGuess && { ...toGuess, hint: hintOf(step.check!) },
    guessing: toGuess ? "open" : "none"
  };
}

export function plannedBlock(step: LessonStep, id: string, learnerAnswers: boolean): BoardDraft {
  if (step.board.tool === BOARD_TOOL_LAYOUT) return layoutBlockFrom(id, step.board.args);
  const draft = boardBlockFromTool(step.board.tool, JSON.stringify(step.board.args), id);
  return draft.block?.kind === "code" ? { block: taughtCode(draft.block, step, learnerAnswers) } : draft;
}

export function noSuchStepNote(step: number, outline: LessonOutline): string {
  return `${BOARD_NOT_SHOWN} There is no step ${step}. The plan has steps 1 to ${outline.steps.length}.`;
}

const ONE_SENTENCE_ONLY = "in the language you have been speaking. Say nothing else.";

function named(title: string, otherwise: string): string {
  return title ? `"${title}"` : otherwise;
}

export const NEXT_PAGES_NOTE =
  "You have taught every step of these pages. The app is turning to the next pages of the book now.";
export const TURN_PAGES_INSTRUCTIONS = `Say exactly one short sentence telling the learner that you are turning to the next pages now, ${ONE_SENTENCE_ONLY}`;
export const PLACE_OPENING_NOTE = "That part of the book is being opened now.";
export const PLACE_NOT_FOUND_NOTE = `${BOARD_NOT_SHOWN} That part could not be found in the book's contents. Tell the learner so in one short sentence and ask them to name the chapter, the topic or the page number another way.`;
export const SET_ASIDE_NOTE = `${BOARD_NOT_SHOWN} Set aside while another part of the book is looked up.`;
export const PAGES_NOT_OPENED_PROMPT =
  "The next pages could not be opened just now. Tell me so in one short sentence and ask whether to try again.";

export function openPlaceInstructions(title: string, page: number): string {
  return `Say exactly one short sentence telling the learner that you are opening ${named(title, `page ${page}`)} now, ${ONE_SENTENCE_ONLY}`;
}

export function chapterDoneNote(steps: number, finished: string, next: string | null): string {
  const done = `${BOARD_NOT_SHOWN} You have taught all ${steps} steps, and that was the last page of ${named(finished, "this part of the book")}.`;
  if (next === null) {
    return `${done} It is also the end of the book. Tell the learner so, congratulate them in one sentence, and ask whether they would like to look at anything again.`;
  }
  return `${done} Tell the learner so in one sentence, say that ${named(next, "the next part")} comes next in the book, and ask whether to go on to it. When they agree, call ${TOOL_TEACH_STEP} with step ${steps + 1} again and the app opens it.`;
}

export function placeToOpen(argumentsJson: string): string {
  try {
    const parsed = JSON.parse(argumentsJson) as { topic?: unknown };
    return typeof parsed.topic === "string" ? parsed.topic.trim() : "";
  } catch {
    return "";
  }
}

export function stepWithoutDrawingNote(step: number, outlined: LessonOutlineStep): string {
  return `${BOARD_NOT_SHOWN} The drawing for step ${step} is not ready. Teach this step yourself: "${outlined.title}" on page ${outlined.page}. ${outlined.idea} Call ONE board tool to draw it (${outlined.visual}), then explain what you drew, piece by piece.`;
}

export function drawingOf(block: BoardBlock): string {
  const title = "heading" in block && block.heading ? ` titled "${block.heading}"` : "";
  if (block.kind === "code") return `this ${block.language} code:\n${block.code}\n`;
  if (block.kind === "table") {
    const columns = block.columns.map((column) => `"${column}"`).join(", ");
    const rows = block.rows.map((row) => `"${row.join(" | ")}"`).join(", ");
    return `a table${title} with the columns ${columns}. Its rows appear one by one as you name them: ${rows}.`;
  }
  const pieces = (pieceTexts(block) ?? []).filter((piece) => piece.trim());
  if (pieces.length === 0) return `${DRAWING_NAMES[block.kind]}${title}.`;
  const named = pieces.map((piece) => `"${piece}"`).join(", ");
  return `${DRAWING_NAMES[block.kind]}${title}. Its parts appear one by one as you name them: ${named}.`;
}

const HINT_THAT_FITS_ANY_DRAWING =
  "Look at the drawing once more, piece by piece, and think about what each piece does.";

export function hintOf(check: LessonCheck): string {
  return check.hint?.trim() || HINT_THAT_FITS_ANY_DRAWING;
}

function hintFor(check: LessonCheck): string {
  const hint = hintOf(check);
  return ` Only later, when they have replied and the reply is not right or they do not know, keep the answer to yourself and say this hint: "${hint}" Then ask the same question again in the same words. Say the hint that one time only: when they miss again after it, tell them the right answer kindly and say why in one or two sentences. When they ask you something instead of answering, say in one or two sentences only what they asked about, without saying "${check.answer}" or anything that means it, and ask your question again. Never say the hint before they have replied.`;
}

export function afterTheHint(asked: LessonCheck): string {
  return `[Teacher's note] About your question "${asked.question}": the learner has now had your hint, so do not say the hint again. When their next reply is still not right, or they still do not know, tell them the right answer kindly, "${asked.answer}", and say why in one or two sentences from the drawing already on the board, drawing nothing new. Then ask whether to go on. When their next reply is right, go on as usual.`;
}

export function whileTheQuestionWaits(asked: LessonCheck): string {
  return `[Teacher's note] Your question "${asked.question}" is still waiting for the learner's answer, and they are about to ask you for help with it. Help without answering: do not say "${asked.answer}" or anything that means it. Explain or give an example with a different case, one with other things and names, then ask your question again in the same words and stop. Do not ask whether to go on.`;
}

const SHARE_OF_A_HINT_THAT_COUNTS = 0.7;
const ROOM_FOR_A_HINT_IN_OTHER_WORDS = 1.5;

function wordsIn(text: string): string[] {
  return text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}

export function saysTheAnswer(said: string, answer: string): boolean {
  const wanted = wordsIn(answer).join(" ");
  return wanted.length > 0 && ` ${wordsIn(said).join(" ")} `.includes(` ${wanted} `);
}

function wordsKeptInOrder(wanted: string[], heard: string[]): number {
  let kept = heard.map(() => 0);
  for (const word of wanted) {
    const longer: number[] = [];
    heard.forEach((other, at) => {
      const before = at > 0 ? (kept[at - 1] ?? 0) : 0;
      const sameSoFar = at > 0 ? (longer[at - 1] ?? 0) : 0;
      longer.push(word === other ? before + 1 : Math.max(sameSoFar, kept[at] ?? 0));
    });
    kept = longer;
  }
  return kept.at(-1) ?? 0;
}

export function saysTheHint(said: string, asked: LessonCheck): boolean {
  const hint = wordsIn(hintOf(asked));
  const heard = wordsIn(said);
  const room = Math.ceil(hint.length * ROOM_FOR_A_HINT_IN_OTHER_WORDS);
  const enough = hint.length * SHARE_OF_A_HINT_THAT_COUNTS;
  return heard.some((_, from) => wordsKeptInOrder(hint, heard.slice(from, from + room)) >= enough);
}

function endingOf(check: LessonCheck | null, teacherAsks: boolean, isLast: boolean): string {
  const finished = isLast
    ? ` This is the last step of these pages: once it is understood, call ${TOOL_TEACH_STEP} with the next step number and the app turns to the next pages of the book.`
    : "";
  if (!teacherAsks) return `Then stop. Do not ask anything.${finished}`;
  if (check) {
    return `Then ask this and stop: "${check.question}" The right answer, which you keep to yourself: "${check.answer}". Any reply with that meaning is right, also when it is hesitant or in other words.${hintFor(check)}${finished}`;
  }
  return `Then end with ONE short yes-or-no question of your own that only asks whether that makes sense or whether to go on. Say nothing else after the prepared words, and never end with a question about the content: no test question yet, and no question you asked before.${finished}`;
}

const SAY_THE_WORDS =
  "say the words below to the learner. They were prepared to match the drawing: each piece appears when you say its words. Say every sentence, in this order, in the language you have been speaking with the learner, without shortening, merging or reordering them. Say them warmly, as your own: you may change a small word here and there, but the words written on the board are said exactly.";
const TEACH_FROM_NOTES = `Now ${SAY_THE_WORDS} Begin with the first sentence, with nothing before it.`;
function teachAfterAnswer(asked: LessonCheck): string {
  return `You asked the learner "${asked.question}" and the right answer is "${asked.answer}". If the last thing they said was an answer to it, you have not told them how they did: begin with one short, kind sentence that does, the way a teacher says it aloud. When their reply meant that answer, say the answer back, such as "Yes, exactly: ${asked.answer}."; when it did not, correct gently, such as "Not quite: ${asked.answer}." If they said something else, such as asking to go on, begin with the first prepared sentence instead. Never speak of an expected answer or of matching one. Then ${SAY_THE_WORDS}`;
}

const DELIVERY_INSTRUCTIONS =
  "You are a warm, patient teacher on a live voice call with one learner. Your drawing has just appeared on the learner's screen, and your notes for it are below. Do what the notes say and nothing else. Say their quoted sentences to the learner, every one, in the same order and almost word for word, keeping the words written on the board exactly. Speak the language you have been speaking with the learner on this call: when the notes are written in another language, say them in yours and keep only the words written on the board as they are. When the notes ask for feedback on the learner's answer first, give it in one short, kind sentence of your own, the way a teacher would say it aloud. Then end the way the notes ask. Start speaking at once, with no preamble and nothing in the commentary channel: give only the final answer, and say each sentence once. Never say what you are doing or about to do, never mention your notes, an expected answer, steps, a plan or setting anything up, and add nothing else of your own.";

export function deliveryInstructions(notes: string[]): string {
  return `${DELIVERY_INSTRUCTIONS}\n\nYOUR NOTES\n${notes.join("\n\n")}`;
}

export interface StepNotesInput {
  number: number;
  outline: LessonOutline;
  step: LessonStep;
  block: BoardBlock;
  teacherAsks: boolean;
  asked: LessonCheck | null;
}

export function stepNotes({ number, outline, step, block, teacherAsks, asked }: StepNotesInput): string {
  const outlined = outline.steps[number - 1]!;
  const total = outline.steps.length;
  return [
    `The drawing for "${outlined.title}" (page ${outlined.page}) is on the board now. The learner sees ${drawingOf(block)}`,
    asked ? teachAfterAnswer(asked) : TEACH_FROM_NOTES,
    `"${step.script.join(" ")}"`,
    endingOf(step.check, teacherAsks, number === total)
  ].join("\n");
}

const BACK_TO_THE_LESSON =
  "Then ask in a few words of your own whether that helps, and go back to the lesson when the learner is ready.";

function backToTheQuestion(unanswered: LessonCheck): string {
  return `Your question is still waiting for the learner's answer, so keep its answer, "${unanswered.answer}", to yourself. Then ask it again in the same words and stop: "${unanswered.question}"`;
}

export function drawingNotes(step: LessonStep, block: BoardBlock, unanswered: LessonCheck | null = null): string {
  return [
    `The drawing is on the board now. The learner sees ${drawingOf(block)}`,
    TEACH_FROM_NOTES,
    `"${step.script.join(" ")}"`,
    unanswered ? backToTheQuestion(unanswered) : BACK_TO_THE_LESSON
  ].join("\n");
}

export const DRAWING_NOT_READY = `${BOARD_NOT_SHOWN} The drawing could not be made. Explain it in words instead, pointing at what is already on the board, or use one of your other board tools.`;

export interface IdeaToDraw {
  idea: string;
  show: string;
}

export function ideaToDraw(argumentsJson: string): IdeaToDraw | null {
  try {
    const parsed = JSON.parse(argumentsJson) as { idea?: unknown; show?: unknown };
    const idea = typeof parsed.idea === "string" ? parsed.idea.trim() : "";
    const show = typeof parsed.show === "string" ? parsed.show.trim() : "";
    return idea || show ? { idea: idea || show, show: show || idea } : null;
  } catch {
    return null;
  }
}
