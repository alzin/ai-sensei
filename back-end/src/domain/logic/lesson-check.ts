import type { AskedQuestion, LessonCheck, LessonStep } from "@/domain/entities/lesson-plan";

const SHORTEST_TELLING_WORD = 4;
const SHARED_START = 0.7;
const WRITTEN_WITHOUT_SPACES = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/u;

function wordsOf(text: string): string[] {
  return text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}

function isTelling(word: string): boolean {
  return word.length >= SHORTEST_TELLING_WORD || /\p{N}/u.test(word);
}

function sharedStart(one: string, other: string): number {
  let length = 0;
  while (length < one.length && one[length] === other[length]) length++;
  return length;
}

function sameWord(one: string, other: string): boolean {
  if (one === other) return true;
  const shorter = Math.min(one.length, other.length);
  return sharedStart(one, other) >= Math.max(SHORTEST_TELLING_WORD, Math.ceil(shorter * SHARED_START));
}

function saysThePhrase(hint: string, answer: string): boolean {
  const phrase = wordsOf(answer).join(" ");
  if (!phrase) return false;
  const said = wordsOf(hint).join(" ");
  return WRITTEN_WITHOUT_SPACES.test(phrase) ? said.includes(phrase) : ` ${said} `.includes(` ${phrase} `);
}

export function tellingWords(check: AskedQuestion): string[] {
  const asked = wordsOf(check.question);
  const telling = wordsOf(check.answer).filter(
    (word) => isTelling(word) && !asked.some((known) => sameWord(word, known))
  );
  return [...new Set(telling)];
}

export function givesTheAnswerAway(hint: string, check: AskedQuestion): boolean {
  const hinted = wordsOf(hint);
  return (
    saysThePhrase(hint, check.answer) ||
    tellingWords(check).some((word) => hinted.some((said) => sameWord(word, said)))
  );
}

export function showsTheAnswer(drawn: Pick<LessonStep, "board" | "script">, answer: string): boolean {
  return [...drawn.script, JSON.stringify(drawn.board.args)].some((text) => saysThePhrase(text, answer));
}

export function offersTheAnswer(check: AskedQuestion): boolean {
  return !WRITTEN_WITHOUT_SPACES.test(check.answer) && saysThePhrase(check.question, check.answer);
}

export function askedAboutACase(newCase: string, check: LessonCheck): LessonCheck {
  const said = newCase.trim();
  const asked = check.question.trim();
  const question = !said || asked.includes(said) ? asked : `${said} ${asked}`;
  return { question, answer: check.answer, hint: check.hint };
}

export function withSafeHint(check: LessonCheck): LessonCheck {
  const hint = (check.hint ?? "").trim();
  return { ...check, hint: givesTheAnswerAway(hint, check) ? "" : hint };
}
