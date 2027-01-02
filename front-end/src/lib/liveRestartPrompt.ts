const MATERIAL_REMINDER =
  "You already have their full text: it is the LESSON MATERIAL in your instructions, so do not ask me for it.";

function pageList(pages: ReadonlyArray<number>): string {
  const ordered = [...pages].sort((a, b) => a - b);
  return ordered.length === 1 ? `page ${ordered[0]}` : `pages ${ordered.join(", ")}`;
}

export function pagesChangedPrompt(pages: ReadonlyArray<number>): string {
  const first = Math.min(...pages);
  return (
    `Start teaching now, without a greeting. This lesson covers ${pageList(pages)}. ` +
    `${MATERIAL_REMINDER} Begin with page ${first}.`
  );
}

export function nextPagesPrompt(pages: ReadonlyArray<number>): string {
  const first = Math.min(...pages);
  return (
    `The lesson has moved on to the next pages of the book: ${pageList(pages)}. Carry on teaching now, ` +
    `without a greeting and without going back over the earlier pages. ${MATERIAL_REMINDER} Begin with page ${first}.`
  );
}

export function placeOpenedPrompt(pages: ReadonlyArray<number>, title: string): string {
  const first = Math.min(...pages);
  const opened = title ? `"${title}"` : "The part of the book I asked for";
  return (
    `${opened} is open now, as I asked. Start teaching it now, without a greeting. ` +
    `This lesson covers ${pageList(pages)}. ${MATERIAL_REMINDER} Begin with page ${first}.`
  );
}

export function settingsChangedPrompt(
  pages: ReadonlyArray<number>,
  currentPage: number | null
): string {
  const resumeAt = currentPage ?? Math.min(...pages);
  return (
    `Carry on teaching now, without a greeting. This lesson covers ${pageList(pages)}. ` +
    `${MATERIAL_REMINDER} Carry on from page ${resumeAt}.`
  );
}

const TEACHER_WORDS_KEPT = 90;
const LEARNER_WORDS_KEPT = 50;
const DRAWINGS_NAMED = 6;

interface SpokenMessage {
  role: string;
  content: string;
  hidden?: boolean;
}

export interface LessonSoFar {
  teacherSaid: string;
  learnerSaid: string;
}

export interface LessonStanding extends LessonSoFar {
  pages: ReadonlyArray<number>;
  onBoard: ReadonlyArray<string>;
}

export interface Reconnection extends LessonStanding {
  stoppedMidAnswer: boolean;
}

export function lastWords(text: string, kept: number): string {
  const words = text.trim().split(/\s+/).filter(Boolean);
  return words.length <= kept ? words.join(" ") : `… ${words.slice(-kept).join(" ")}`;
}

export function lessonSoFar(messages: ReadonlyArray<SpokenMessage>): LessonSoFar {
  const spoken = messages.filter(
    (message) => message.content.trim() && !(message.role === "user" && message.hidden)
  );
  const said = (role: string) => spoken.map((message) => message.role).lastIndexOf(role);
  const teacherAt = said("assistant");
  const learnerAt = said("user");
  const recent = learnerAt >= 0 && learnerAt >= spoken.length - 2;
  return {
    teacherSaid: lastWords(spoken[teacherAt]?.content ?? "", TEACHER_WORDS_KEPT),
    learnerSaid: recent ? lastWords(spoken[learnerAt]?.content ?? "", LEARNER_WORDS_KEPT) : ""
  };
}

function whereTheLessonStands(lesson: LessonStanding): string[] {
  const drawn = lesson.onBoard.filter(Boolean).slice(-DRAWINGS_NAMED);
  const parts = [`This lesson covers ${pageList(lesson.pages)}. ${MATERIAL_REMINDER}`];
  if (drawn.length > 0) {
    parts.push(`Already on the board, so do not draw these again: ${drawn.map((title) => `"${title}"`).join(", ")}.`);
  }
  if (lesson.learnerSaid) parts.push(`My last words to you were: "${lesson.learnerSaid}"`);
  if (lesson.teacherSaid) parts.push(`The last thing you said was: "${lesson.teacherSaid}"`);
  return parts;
}

export function reconnectedPrompt(lesson: Reconnection): string {
  return [
    "The call dropped for a moment and is back. Carry on teaching now, without a greeting.",
    ...whereTheLessonStands(lesson),
    lesson.stoppedMidAnswer
      ? 'You were stopped part-way through. Say one short sentence such as "Sorry, let me say that again", then give that explanation again from its start in different, simpler words.'
      : 'Say one short sentence such as "Sorry, where were we", then carry on from there.'
  ].join(" ");
}

export function resumedPrompt(lesson: LessonStanding): string {
  return [
    "I paused the lesson for a while and I am back now. Carry on teaching, without greeting me again.",
    ...whereTheLessonStands(lesson),
    'Say one short sentence such as "Welcome back, let us carry on", then carry on from where you stopped.'
  ].join(" ");
}
