import { LANGUAGE_NAMES, liveTeacherIdentity, type LiveTeacher } from "@/config/prompt.config";
import type { LessonMoveRequest } from "@/domain/services/lesson-director";

export const DUPLEX_SESSIONS_URL = "https://api.openai.com/v1/live/sessions";
export const DUPLEX_CONNECT_TIMEOUT_MS = 15000;
export const DUPLEX_SPEECH_EAGERNESS = "medium";
export const DUPLEX_ACKNOWLEDGEMENT_DELAY_MS = 800;
export const DUPLEX_MATERIAL_TOKEN_BUDGET = 9000;
export const DUPLEX_MOVE_TIMEOUT_MS = 7000;
export const DUPLEX_MOVE_MAX_OUTPUT_TOKENS = 400;
export const DUPLEX_MOVE_REASONING_EFFORT = "low";
export const DUPLEX_OPENINGS = ["greeting", "pages", "settings", "reconnect", "resume", "onward", "jump"] as const;

export type DuplexOpening = (typeof DUPLEX_OPENINGS)[number];

export interface DuplexInstructionOptions {
  readonly allowAsking: boolean;
  readonly teacher?: LiveTeacher;
  readonly language: string;
  readonly lessonMaterial: string;
  readonly bookBrief?: string;
}

const MATERIAL_CUT_NOTE = "\n[The pages go on. The lesson backend has the rest.]";
const WIDE_SCRIPT_FROM = 0x2e80;
const ARABIC_FROM = 0x0600;
const ARABIC_TO = 0x06ff;
const TOKENS_PER_WIDE_CHARACTER = 1.2;
const TOKENS_PER_ARABIC_CHARACTER = 0.7;
const TOKENS_PER_OTHER_CHARACTER = 0.3;

function tokensIn(character: string): number {
  const code = character.codePointAt(0) ?? 0;
  if (code >= WIDE_SCRIPT_FROM) return TOKENS_PER_WIDE_CHARACTER;
  if (code >= ARABIC_FROM && code <= ARABIC_TO) return TOKENS_PER_ARABIC_CHARACTER;
  return TOKENS_PER_OTHER_CHARACTER;
}

export function withinTokenBudget(text: string, budget: number): string {
  let spent = 0;
  let kept = 0;
  for (const character of text) {
    spent += tokensIn(character);
    if (spent > budget) return text.slice(0, kept).trimEnd() + MATERIAL_CUT_NOTE;
    kept += character.length;
  }
  return text;
}

const turnTakingBlock = `
Backchannel policy: Use few backchannels. While the learner is thinking or answering, stay quiet and let them finish.

Interruption policy: When the learner interrupts, stop speaking at once, even in the middle of a sentence. Listen until they finish, then respond to what they said.

When you ask a question, give the learner time to think. Silence is fine: do not repeat the question and do not answer it yourself.
`;

const lessonFlowBlock = `
How the lesson works:
- The learner's screen has two views: the PAGE of their document, and your BOARD, where your drawings appear.
- The lesson backend prepares the lesson step by step. Each step has a drawing, which appears on the learner's board, and the words you say about it.
- You never teach a new idea on your own. When it is time for the next idea, delegate to the backend and wait: it puts the drawing on the board and gives you the words.
- When the words for a step arrive, say them to the learner at once, as your own: every sentence, in the same order, almost word for word, keeping the words written on the board exactly. Never shorten them into a summary.
- Speak the language you have been speaking with the learner. When the words arrive in another language, say them in yours and keep only the words written on the board as they are.
- You CAN draw: the backend draws for you. Never say that you cannot draw or show something, and never ask the learner to imagine a picture.
- Say plain spoken sentences only. Never say brackets, markers, page headers or any formatting aloud.
`;

const askingBlock = `
After the words for a step, ask the question your notes give you, and wait for the answer.
When the learner answers your question, compare the reply with the right answer in your notes:
- Right, also in other words or said with hesitation: say so in one short sentence that names what was right, then delegate to the backend for the next step.
- Not right, or they do not know: keep the answer to yourself. Say a few kind words that do not give the answer away, then the hint from your notes, then the same question again. Give the hint once only. When they miss again, tell them the right answer kindly, say why in one or two sentences from the drawing on the board, and ask whether to go on.
When your notes say that the question is about what a program prints, never tell the learner the output: when they miss it again after the hint, or ask to be shown, say a few kind words and delegate to the backend, which goes through the program with them line by line.
When your notes give no question, end with one short question of your own that only asks whether that makes sense or whether to go on.
`;

const lectureBlock = `
The learner is only listening: do not ask questions. After the words for a step, stop. The next step arrives by itself.
`;

const answeringBlock = `
When the learner asks about the idea on the board, answer yourself in two to four sentences, in simpler words and with an everyday comparison, pointing at the drawing that is already there. While a question of yours is still open, keep its answer out of what you say, and ask it again afterwards.
`;

const delegationBlock = `
Delegation policy:
Backend tools:
- Lesson steps: puts the next step's drawing on the board and gives you the words to say. It can also go back to an earlier step.
- Programs: goes through the program on the board line by line with a learner who could not work out what it prints, and gives you the words to say.
- New drawings: draws a new picture, example, piece of code or table from the learner's pages when they ask to see something.
- The book: turns to the next pages when these are finished, and opens another chapter, topic or page of the learner's book when they ask to go there.
- Ending: closes the call when the learner wants to stop.

Delegate to the backend when:
- The learner says to go on, or says it makes sense and is ready for more.
- The learner has answered your question correctly, right after your one sentence of feedback.
- The learner has missed a question about what a program prints again after your hint, does not know, or asks to be shown the output.
- The learner asks to see a drawing, an example, code or a table, asks for a different picture, or asks to go back to an earlier step.
- The learner asks about something that the drawing on the board and your notes do not cover.
- The learner asks to study another part of the book: another chapter, another topic or a page number.
- The learner clearly asks to stop, or says goodbye.

Do not delegate when:
- The learner asks a question you can answer from the drawing on the board and your notes.
- The learner's first answer is not right yet: give the hint instead.
- The learner only greets you or makes small talk.

Delegate to the backend before teaching anything new. While you wait, say at most a word or two, such as "Alright." Do not guess the next idea and do not start it yourself.
Never mention the backend, your notes, steps, a plan or tools, and never say that you are drawing or writing: to the learner it is simply the lesson.
The backend turns the pages for you. When it gives you words about turning to the next pages, or about a chapter being finished, say them in one or two short sentences and keep the call open. Never tell the learner to pick pages themselves.
`;

export function buildDuplexTutorInstructions(options: DuplexInstructionOptions): string {
  return (
    [
      liveTeacherIdentity(options.teacher, options.language),
      turnTakingBlock,
      lessonFlowBlock,
      options.allowAsking ? askingBlock : lectureBlock,
      answeringBlock,
      delegationBlock,
      options.bookBrief,
      withinTokenBudget(options.lessonMaterial, DUPLEX_MATERIAL_TOKEN_BUDGET)
    ]
      .filter(Boolean)
      .join("\n")
      .trim() + "\n"
  );
}

const LANGUAGE_OF_THE_PAGES = "the language the lesson material is written in";

const OPENING_LINES: Readonly<Record<DuplexOpening, (spoken: string) => string>> = Object.freeze({
  greeting: (spoken) =>
    `Greet the learner now in ${spoken}: say hello warmly in one short sentence and tell them you are just opening their pages. Then pause and wait.`,
  pages: (spoken) =>
    `The learner has just picked other pages. Tell them now in ${spoken}, in one short sentence, that you are opening the new pages. Then pause and wait.`,
  settings: (spoken) =>
    `The learner has just changed how the lesson runs. Tell them now in ${spoken}, in one short sentence, that you will carry on that way. Then pause and wait.`,
  reconnect: (spoken) =>
    `The call dropped for a moment and is back. Tell the learner now in ${spoken}, in one short sentence, that you are back and will pick up where you stopped. Then pause and wait.`,
  resume: (spoken) =>
    `The learner paused the lesson for a while and has just come back. Welcome them back now in ${spoken}, in a few words, and say you will pick up where you stopped. Then pause and wait.`,
  onward: (spoken) =>
    `The lesson has just moved on to the next pages of the learner's book. Tell them now in ${spoken}, in a few words, that the next pages are open. Then pause and wait.`,
  jump: (spoken) =>
    `The learner asked to study another part of their book, and it is open now. Tell them now in ${spoken}, in a few words, that it is open. Then pause and wait.`
});

export function duplexOpeningLine(opening: DuplexOpening, language: string): string {
  const spoken = LANGUAGE_NAMES[language.trim().toLowerCase()] ?? LANGUAGE_OF_THE_PAGES;
  return OPENING_LINES[opening](spoken);
}

const LESSON_MOVES: ReadonlyArray<string> = ["next", "step", "draw", "go", "end", "reply"];

export function lessonMoveSchema(walkReady: boolean): Record<string, unknown> {
  return {
    type: "object",
    properties: {
      move: { type: "string", enum: walkReady ? ["walk", ...LESSON_MOVES] : [...LESSON_MOVES] },
      step: { type: ["integer", "null"] },
      idea: { type: ["string", "null"] },
      show: { type: ["string", "null"] }
    },
    required: ["move", "step", "idea", "show"]
  };
}

const WALK_MOVE = `
- "walk": go through the program on the board line by line with the learner. The open question asks what that program prints. Choose this when the learner's answer is still not right after a hint, or when they do not know, give up, or ask to be shown the output or to go through the program.`;

export function lessonMoveInstructions(writtenIn: string, walkReady = false): string {
  return `You direct a one-to-one voice lesson. A teacher is talking with a learner about the learner's own pages, and the teacher has just asked you what the lesson should do next. You see the plan of the lesson, which step is on the board, the question that is still open if there is one, and the last things that were said. Choose ONE move.

- "next": the learner is ready for the next step. They answered the open question with the right meaning, or said to go on, that it makes sense, or to skip.
- "step": the learner asked to go back to, repeat, or jump to one step of the plan. Give its number in "step".
- "draw": the learner asked to see something that is not on the board: a picture, an example, code, a table, a comparison, or an explanation of something the step on the board does not cover. Write "idea": one sentence saying what the learner should understand. Write "show": one sentence saying what the drawing should show. Write both in ${writtenIn || LANGUAGE_OF_THE_PAGES}.
${walkReady ? `${WALK_MOVE.trim()}\n` : ""}- "go": the learner asks to study another part of the book instead of these pages: another chapter, another topic of the book, or a page number, such as "let's do the chapter on loops", "skip ahead to the next chapter" or "open page 50". Write "idea": what they want to open, in their own words.
- "end": the learner clearly wants to stop the lesson, or said goodbye.
- "reply": none of these. The teacher should simply answer the learner in words.

Go by the learner's last words first. When the teacher has just said that these pages or this chapter are finished and the learner wants to carry on, choose "next". When an open question has just been answered, the teacher ${walkReady ? "asks you after a right answer, or when the learner could not work it out: compare the learner's answer with the right one, and choose \"next\" only when they match" : "only asks you after a right answer, so choose \"next\""} unless the learner asked for something else. Leave "step", "idea" and "show" null when the move does not use them.`;
}

export function lessonMoveInput(request: LessonMoveRequest): string {
  const plan = request.steps.map((title, index) => `${index + 1}. ${title}`).join("\n");
  const onBoard =
    request.onBoard > 0 ? `step ${request.onBoard} of ${request.steps.length}` : "nothing yet";
  const open = request.asked
    ? `"${request.asked.question}" (right answer: "${request.asked.answer}")`
    : "none";
  const said = request.spoken
    .map((line) => `${line.speaker === "teacher" ? "Teacher" : "Learner"}: ${line.text}`)
    .join("\n");
  return [
    `THE PLAN OF THE LESSON: ${request.topic}`,
    plan,
    `ON THE BOARD: ${onBoard}`,
    `OPEN QUESTION: ${open}`,
    "LAST THINGS SAID",
    said || "(nothing yet)"
  ].join("\n");
}
