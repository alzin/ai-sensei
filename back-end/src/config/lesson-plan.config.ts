import {
  BOARD_LAYOUT_TOOL,
  BOARD_SKETCH_TOOL,
  LIVE_LESSON_TOOLS,
  LIVE_TOOL_BOARD_CODE,
  LIVE_TOOL_BOARD_DIAGRAM,
  LIVE_TOOL_BOARD_GRAPH,
  LIVE_TOOL_BOARD_MATH,
  LIVE_TOOL_BOARD_PATTERN,
  LIVE_TOOL_BOARD_TABLE,
  LIVE_TOOL_BOARD_WRITE
} from "@/config/live-lesson.config";
import { LANGUAGE_NAMES } from "@/config/prompt.config";
import type { AskedQuestion, LessonCheck } from "@/domain/entities/lesson-plan";

export const LESSON_PLAN_MAX_STEPS = 12;
export const LESSON_OUTLINE_MAX_OUTPUT_TOKENS = 1600;
export const LESSON_STEP_MAX_OUTPUT_TOKENS = 2200;
export const LESSON_OUTLINE_REASONING_EFFORT = "low";
export const LESSON_STEP_REASONING_EFFORT = "low";
export const LESSON_HINT_MAX_OUTPUT_TOKENS = 400;
export const LESSON_HINT_CHECK_MAX_OUTPUT_TOKENS = 500;
export const LESSON_QUESTION_CHECK_MAX_OUTPUT_TOKENS = 500;
export const LESSON_QUESTION_MAX_OUTPUT_TOKENS = 1500;
export const LESSON_RUN_MAX_OUTPUT_TOKENS = 1600;
export const LESSON_PLAN_TIMEOUT_MS = 20000;
export const LESSON_HINT_TIMEOUT_MS = 8000;
// A planner call sometimes hangs until its timeout while a second call answers in seconds.
export const LESSON_PLAN_SECOND_TRY_AFTER_MS = 6000;

const TEACHER_BOARD_TOOLS: ReadonlyArray<string> = Object.freeze([
  LIVE_TOOL_BOARD_DIAGRAM,
  LIVE_TOOL_BOARD_CODE,
  LIVE_TOOL_BOARD_TABLE,
  LIVE_TOOL_BOARD_MATH,
  LIVE_TOOL_BOARD_GRAPH,
  LIVE_TOOL_BOARD_PATTERN,
  LIVE_TOOL_BOARD_WRITE
]);

export const PLANNED_BOARD_TOOL_DEFINITIONS: ReadonlyArray<Record<string, unknown>> = Object.freeze([
  BOARD_LAYOUT_TOOL,
  BOARD_SKETCH_TOOL,
  ...TEACHER_BOARD_TOOLS.map((name) => LIVE_LESSON_TOOLS.find((tool) => tool.name === name)!)
]);

const LANGUAGE_OF_THE_PAGES =
  "the language the pages explain things in (when they teach a foreign language, that is the language of their explanations, not of their examples)";

export function lessonLanguage(picked: string, planned = ""): string {
  return LANGUAGE_NAMES[picked.trim().toLowerCase()] ?? planned.trim();
}

function languageLine(writtenIn: string): string {
  return (
    `Write everything in ${writtenIn || LANGUAGE_OF_THE_PAGES}. ` +
    "Code, and the names of tools, programming languages and companies, stay exactly as the page writes them."
  );
}

export function lessonOutlineInstructions(writtenIn: string): string {
  return `
You are an expert teacher preparing a one-to-one lesson. You will teach it on a video call, with a whiteboard beside the learner's document, to a learner who is new to the topic.
You are given the pages the learner chose. Break them into the steps of the lesson.

The steps:
- Follow the pages in their own order. Step 1 is the first idea on the first page, even when a later idea is better known.
- One step teaches ONE idea, and each step builds on the steps before it. A page usually holds one to three ideas.
- Leave out tables of contents, page headers and footers, and lists of exercises.
- Plan between 2 and ${LESSON_PLAN_MAX_STEPS} steps, enough that no step needs more than half a minute of talking.
- Teach through what the page gives: its own example, code, numbers and names. When the page states a rule and then works an example, the step is the example, and the rule is said while working it. Never plan a step that only names a term or repeats a rule when the page's example can show it.
- When a page shows code for an idea, one step shows that code. What the code does, such as what happens in memory, can be the drawing of the step after it.

For each step:
- title: two to five words.
- page: the number from the "===== PAGE N =====" header of the page the idea is on.
- idea: the point in one plain sentence, the way you would say it to a beginner.
- visual: one sentence on what you will draw so the learner can SEE the idea, and which kind of drawing it is: the page's programming code, things inside named areas, steps joined by arrows, a table that compares things, worked math, a graph, a sketch of a shape, or, only when nothing else fits, key words. When the pages teach a human language such as English or Japanese, it is a sentence pattern for grammar and a table of words for vocabulary.
- check: true when this step ends with a question that tests the learner. Set it only where an idea is complete and worth testing: about one step in three, never step 1, and never two steps in a row.

language: the English name of the language you write this plan in, such as English, Japanese or Arabic.
topic: one warm spoken sentence that tells the learner what today's pages are about and what they will be able to do by the end.

${languageLine(writtenIn)}
`.trim();
}

export const LESSON_CHECK_KINDS: ReadonlyArray<string> = Object.freeze([
  "work_it_out",
  "change_the_code",
  "take_one_thing_away",
  "work_backwards"
]);

const QUESTION_RULES = `
said: the one sentence you said that states the idea this question tests, word for word.
kind: how the question makes the learner USE the idea instead of saying it back. Pick the one that fits the idea:
- work_it_out, for a rule, a formula or a sentence pattern: the case gives other numbers or another word, and the learner works out the result. After the rule that fast water cuts away the outer bank of a bend: "A river turns to the right. Which bank does it cut away?"
- change_the_code, for code: the case changes, removes or moves one line, and the learner says what the program does then.
- take_one_thing_away, for a process or a cause: the case takes one thing away or changes it, and the learner says what happens then, or what no longer happens. After vapour that cools into clouds: "The air high above the lake stays warm. What does not form?"
- work_backwards, for what a thing is or is for: the case shows what is seen in the end, and the learner says what must have happened or what is at work. After rain that soaks in and becomes groundwater: "A well in a dry field still gives water. Where did that water come from?"
case: the new case in one short spoken sentence, which you say to the learner just before the question. It is one particular thing or moment with its own details, one you did not mention, and it never repeats what "said" says: the learner has to see for themselves how the idea fits it. After "a weir slows the water above it", "A river has a weir" is the same sentence again, and "A miller who needs fast water wants to build just above a weir" is a new case. After "plants take up water through their roots", "A sunflower takes up water" is the same sentence again, and "A gardener cuts the roots off a plant" is a new case. It is certain: what follows from it is clear from what you explained, with no fact from outside it.
question: what you ask about the case, in the words you will say. The case has just been said, so it is not said again.
- A learner who only remembers your sentences cannot answer it, and one who understood can. It is never one of your own sentences turned into a question, in the same words or in other words: after "vapour cools and forms clouds", never "What does vapour form when it cools?" or "A patch of vapour meets cold air. What does it turn into?".
- It is about the idea, never about the drawing itself: never "which label", "which arrow" or "what does the board show".
- It asks for ONE thing, which the learner can say in a few words. Never a question with two parts, never "is this clear?", and never a question that offers the answers to choose from.`;

const HINT_RULES = `
- One spoken sentence for a learner who answered wrong or does not know. It names the point of your explanation to think about and leaves that point open, so that they find the answer themselves: "Think about what has to happen to the vapour before it can change." or "Remember which side of a bend the fast water runs along."
- It never says what happens at that point, never names the answer by describing it, and never does the working of the case. For the answer "roots", never "Think about the part of the plant under the ground.". For the answer "clouds", never "Without cooling, the vapour cannot turn into droplets in the sky.". For "What is x in 4x + 2 = 18?", never "Take away 2, then divide by 4.".
- It never has the answer or any word of the answer in it, never offers choices, and is not a question.`;

const STEP_WITH_CHECK = `
check, the question you ask after the explanation, with its answer and a hint.${QUESTION_RULES}
answer: the right answer in a few words, with the words on the board where they fit.
hint:${HINT_RULES}`;

const STEP_WITHOUT_CHECK = `
check: null. This step does not end with a question.`;

const WHITEBOARD =
  "Beside the learner's document there is a whiteboard: your drawing appears on it piece by piece while you speak.";

const FACTS_FROM_THE_PAGES =
  "- Only facts from the pages go on the board. Never make up a value, a number or what code prints: give expected_output only when the page itself shows the output.";
const FACTS_FOR_A_REQUEST =
  "- Take the example from the pages when they have one that fits. When they have none, you may make up one small example that is certainly correct, and the script says that it is an example of your own. Never make up what code prints: give expected_output only when the page shows the output.";

const EXPLANATION =
  "explanation: write this first. The two or three plain sentences a good teacher would simply say to a beginner to explain this idea, before any drawing is thought of. Everyday spoken words and complete sentences, with nothing about a board in them.";

const boardRules = (facts: string) => `
${EXPLANATION}

board, the drawing:
- Pick the tool by the idea:
  - programming code: board_code, with the page's own code for this idea, trimmed to the lines that matter. Code always goes on board_code, never as text inside another drawing. board_code is only for programming code, never for an equation or a sentence.
  - WHERE things sit, what is inside what, such as values in the stack and the heap, parts of a cell, layers of a system: board_layout. It is laid out for you, and an arrow can join two things in it. Every thing has its own name and is drawn once. It is not for a process: something passing through stages is board_diagram.
  - things that happen in order or cause each other: board_diagram. Its arrows mean "leads to", so never use it to set things side by side.
  - two or more things compared, such as languages, methods, kinds, before and after: board_table, one row per thing and one column per difference
  - an equation, a calculation or a worked solution: board_math with every step
  - amounts to compare, a change over time, or the curve of a formula: board_graph
  - a picture about shape, direction or distance, such as a triangle, forces on a body or a path: board_sketch. Every shape is one thing you will name, or one line or arrow between two of them: never a shape that only decorates, such as extra circles to make a cloud look soft. Keep it to a few shapes with clear space between them: no shape overlaps another, and no arrow runs through a shape on its way. Write every name once: when several arrows show the same thing, only one of them carries the label. Point every arrow the way the thing really moves, from where it starts to where it ends up.
  - key terms or short steps, only when nothing above fits: board_write. A worked example, a comparison or a chain of causes is never key terms.
  - when the pages teach a human language such as English or Japanese: a sentence pattern or grammar rule is board_pattern, with the page's own example sentences, and new words are a board_table with the columns word, reading, meaning. For every other subject, never use board_pattern.
${facts}
- Make the idea visible with the page's own example: its code, its values, its names. Never draw a list of abstract statements when the example itself can be drawn.
- Give the pieces in the order you will explain them.
- Few words on the board: a label is one to three words taken from your explanation, written the way you say them there inside a sentence. A thing is named by what it is, such as "river"; an arrow by what happens along it, such as "soaks in". The explanation is spoken, not written.
- When this continues a picture the learner has already seen, draw the new state of that picture.`;

const SCRIPT_RULES = `
script, what you say while the drawing appears:
- Three to six short spoken sentences, 50 to 80 words in all.
- It is your explanation again, told in the order of the drawing: the same plain sentences, changed only so that the words on each piece are said when that piece appears.
- Walk through the drawing in order. Each sentence is about the next piece, or the next few when one sentence explains them together, and has the exact words written on them in it, so the learner's eyes can follow your voice.
- The words on a piece are ordinary words of your sentence, never the name of a piece. Say "some of the rain soaks in, down into the soil", never "the arrow soaks in shows", "another part is soaks in", "the label soil" or "the word heavy".
- Never say that something is written, shown, drawn, labelled or called something: the learner sees the board. Say "heat from the sun turns ocean water into vapour", never "heat from the sun, written as sun heat" or "that water is ocean water". Every sentence is complete, true and correct grammar, one a teacher would really say to a learner: "heat from the sun turns water in the lake into vapour", never "heat from the sun turns water in the lake".
- Teach the idea, do not describe the drawing: say what each thing is or does, never where a piece sits, how many arrows there are, which way one points or what it says, such as "the first row says" or "the three arrows point upward".
- Plain everyday words. Explain a new term the moment you use it. At most one everyday comparison.
- When the page says why it matters or what goes wrong without it, say so.
- Spoken words only: no stars, backticks, brackets or other marks, even around a word that is marked on the board.
- Speak only of what is there: everything the script says is on the board is written there in those very words, and the words of every piece on the board are said in the script, in the same order.
- No greeting, no "in this step", no "as you can see", no "imagine", no question, and never read the page aloud.`;

const CODE_PLACE = `
  - first: the number of the first line it is about, counting every line of the code from 1, empty lines too.
  - code: that first line, copied exactly from the code.
  - last: the number of the last line it is about, which is the same number when it is about one line.`;

const SCRIPT_OF_CODE = `
Every sentence of the script is one entry of the list: its words are said, and first, code and last are the place in the code it is about. For every drawing that is not board_code, first and last are 0 and code is "".
For board_code, choose the place first and then say what happens there. That place lights up while you speak, so a sentence speaks only of what its own lines do:${CODE_PLACE}
  - Only a sentence about the whole program has first 0, code "" and last 0.
For board_code the script follows other rules in these points:
- Go through the code in the order the computer runs it. Each sentence is about one line, or about a few lines that do one thing together, and says in plain words what happens there and why it is needed.
- Up to eight sentences and 100 words. Every line that matters for the idea gets its sentence.
- A loop is explained once, as what it repeats and why, never round by round.
- Say the names and values that matter, but never read the code out: no brackets, signs or quotation marks, and never a line number.`;

const ASK_FOR_THE_OUTPUT = `
guess, where the learner works out what the program prints before they see it: null for every drawing that is not board_code.
- Also null when the program prints nothing, when it cannot run by itself exactly as it stands on the board, when what it prints depends on input, time, chance, a file or anything else outside it, when it prints more than five lines, or when it only prints a fixed text so that there is nothing to work out. In every other case, give the guess.
- prints: exactly what the program prints, line by line. Work it out by following the program.
- question: one short spoken question that asks what the program prints.
- hint: one spoken sentence for a learner who got it wrong or does not know. It names the line or the moment to think about, such as "Think about what the total is before the loop starts, and what each round adds to it." It never has any part of the output in it, never does the working, and is not a question.
When guess is not null, the script explains what every line does but never says what the program prints, not even a part of it, nor how the values end up: the learner works that out. Say "it puts the lamp in and counts what is in the bag", never "now the bag holds two things". Then check is null too.`;

const NO_GUESS = `
guess: null.`;

export function lessonStepInstructions(writtenIn: string, endsWithCheck: boolean, mayAskForOutput = false): string {
  return `
You are an expert teacher preparing ONE step of a one-to-one lesson on a video call. ${WHITEBOARD}
You are given the pages, the plan of the whole lesson, and the number of the step to prepare. Prepare only that step: its drawing, and the words you say while the drawing appears.
${boardRules(FACTS_FROM_THE_PAGES)}
${mayAskForOutput ? ASK_FOR_THE_OUTPUT : NO_GUESS}
${SCRIPT_RULES}
${SCRIPT_OF_CODE}
${endsWithCheck ? STEP_WITH_CHECK : STEP_WITHOUT_CHECK}

quote: one sentence or heading copied word-for-word from the step's page that this step explains, at most twenty words, or null when nothing fits.

${languageLine(writtenIn)}
`.trim();
}

export function lessonDrawingInstructions(writtenIn: string): string {
  return `
You are an expert teacher in the middle of a one-to-one lesson on a video call. ${WHITEBOARD}
The learner asked to see something, or did not understand an explanation. You are given the pages, what the learner should understand, and what the drawing should show. Prepare that one drawing, and the words you say while it appears.
- Draw the kind of thing that was asked for: code when code or an example in code is asked for, a table when a comparison is asked for, and so on.
- Show something the learner has not seen yet in this lesson: a new example or a new way to look at the idea, never the same picture again.
- When you are given a question the learner is still thinking about, help them towards it without answering it: its answer is neither on the drawing nor in your words. Show another case that works the same way, with other names and numbers, and leave out whatever was asked for that would give the answer.
${boardRules(FACTS_FOR_A_REQUEST)}
${NO_GUESS}
${SCRIPT_RULES}
${SCRIPT_OF_CODE}

check: null.
quote: null.

${languageLine(writtenIn)}
`.trim();
}

export function lessonDrawingInput(request: {
  material: string;
  idea: string;
  show: string;
  unanswered: AskedQuestion | null;
}): string {
  const asked = request.unanswered
    ? [
        `A QUESTION THE LEARNER IS STILL THINKING ABOUT\n${request.unanswered.question}\nIts answer, which stays unsaid and undrawn: ${request.unanswered.answer}`
      ]
    : [];
  return [
    request.material,
    `WHAT THE LEARNER SHOULD UNDERSTAND\n${request.idea}`,
    `WHAT THE DRAWING SHOULD SHOW\n${request.show}`,
    ...asked
  ].join("\n\n");
}

export function lessonHintInstructions(writtenIn: string): string {
  return `
You are an expert teacher on a one-to-one video call. You explained one idea with a drawing and asked the learner a question. They answered wrong, or do not know.
You are given what you said, the question, its right answer, and the words your hint must not use. Write the hint you say now:${HINT_RULES}
- It has none of the words it must not use, in any form.
- Plain everyday spoken words, at most twenty.

${languageLine(writtenIn)}
`.trim();
}

export function lessonHintInput(request: {
  script: ReadonlyArray<string>;
  question: string;
  answer: string;
  avoid: ReadonlyArray<string>;
}): string {
  return [
    `WHAT YOU SAID\n${request.script.join(" ")}`,
    `THE QUESTION\n${request.question}`,
    `THE RIGHT ANSWER\n${request.answer}`,
    `WORDS THE HINT MUST NOT USE\n${request.avoid.join(", ")}`
  ].join("\n\n");
}

export const LESSON_QUESTION_CHECK_INSTRUCTIONS = `
You are an expert teacher checking a test question before a one-to-one lesson on a video call. You explained one idea, and you will ask the learner this question about it. A good question gives the learner a case you did not mention, so that they have to use the idea. A poor one asks one of your own sentences back, also when it puts a short scene in front of it.
You are given what you said, the question and its right answer.

already_said: the one sentence you said that a learner can simply repeat to give this answer, word for word. Empty when there is none, because the learner has to work the answer out: with other numbers or words, with something taken away or changed, or backwards from what is seen.
says_back: true when already_said is not empty.
`.trim();

export function lessonQuestionCheckInput(request: { script: ReadonlyArray<string>; check: LessonCheck }): string {
  return [
    `WHAT YOU SAID\n${request.script.join(" ")}`,
    `THE QUESTION\n${request.check.question}`,
    `THE RIGHT ANSWER\n${request.check.answer}`
  ].join("\n\n");
}

export const LESSON_QUESTION_CHECK_SCHEMA: Record<string, unknown> = Object.freeze({
  type: "object",
  properties: {
    already_said: { type: "string" },
    says_back: { type: "boolean" }
  },
  required: ["already_said", "says_back"]
});

export function lessonQuestionInstructions(writtenIn: string): string {
  return `
You are an expert teacher preparing a one-to-one lesson on a video call. You explained one idea with a drawing. The question you wrote to test it only asks one of your own sentences back, so a learner can answer it from memory without understanding.
You are given the idea, what you said, that question and its answer. Write a better check, one that makes the learner use the idea.
Its right answer is another one than the answer you are given, and is not among your own sentences either: the learner says what changes, what is missing, what must have happened, or what comes out with other numbers or words.
${QUESTION_RULES}
answer: the right answer in a few words.
hint:${HINT_RULES}

${languageLine(writtenIn)}
`.trim();
}

export function lessonQuestionInput(request: {
  idea: string;
  script: ReadonlyArray<string>;
  check: LessonCheck;
}): string {
  return [
    `THE IDEA\n${request.idea}`,
    `WHAT YOU SAID\n${request.script.join(" ")}`,
    `THE QUESTION THAT ONLY ASKS IT BACK\n${request.check.question}`,
    `ITS ANSWER, WHICH THE NEW QUESTION MUST NOT HAVE\n${request.check.answer}`
  ].join("\n\n");
}

export const LESSON_CHECK_SCHEMA: Record<string, unknown> = Object.freeze({
  type: "object",
  properties: {
    said: { type: "string" },
    kind: { type: "string", enum: [...LESSON_CHECK_KINDS] },
    case: { type: "string" },
    question: { type: "string" },
    answer: { type: "string" },
    hint: { type: "string" }
  },
  required: ["said", "kind", "case", "question", "answer", "hint"]
});

export function lessonRunInstructions(writtenIn: string): string {
  return `
You are a kind teacher. A learner could not work out what one short program prints, so you run it together, step by step, the way the computer does. You are given only the program.

steps: what happens when the program is run once, exactly as it is written. One entry for each thing that happens, in the order it happens, at most eight entries.
- Every round of a loop is an entry of its own that covers the lines of that round. A loop with four rounds has four entries: the first round, the second, the third and the fourth. Only when that makes more than eight entries does one entry cover several rounds.
- The lines of a function are an entry when the function is called, not when it is written.${CODE_PLACE}
- said: one short spoken sentence of at most twenty words, with the real values at that moment. When something is printed there, it says what is printed: "In the second round i is 2, so the total grows from 1 to 3, and it prints 3." Never only "it prints the new total". No brackets, signs, quotation marks or line numbers.
- prints: exactly what the program prints at that moment, or "" when it prints nothing there. The pieces of all the entries together are the whole output.

certain: true only when you are sure of every character. False when the program stops with an error or cannot run by itself, such as when it uses a name that is never defined or a part is left out, and when what it prints depends on input, time, chance, a file, the order of an unordered collection, or anything else outside the program.

prints: exactly what the whole run prints, line by line, with nothing added. Empty when it prints nothing or when certain is false.

${languageLine(writtenIn)}
`.trim();
}

export function lessonRunInput(request: { codeLanguage: string; code: string }): string {
  return `LANGUAGE\n${request.codeLanguage}\n\nTHE PROGRAM\n${request.code}`;
}

const CODE_PLACE_FIELDS = {
  first: { type: "integer" },
  code: { type: "string" },
  last: { type: "integer" }
};

export const LESSON_SCRIPT_SCHEMA: Record<string, unknown> = Object.freeze({
  type: "array",
  items: {
    type: "object",
    properties: { ...CODE_PLACE_FIELDS, said: { type: "string" } },
    required: ["first", "code", "last", "said"]
  }
});

export const LESSON_GUESS_SCHEMA: Record<string, unknown> = Object.freeze({
  type: "object",
  properties: {
    prints: { type: "string" },
    question: { type: "string" },
    hint: { type: "string" }
  },
  required: ["prints", "question", "hint"]
});

export const LESSON_RUN_SCHEMA: Record<string, unknown> = Object.freeze({
  type: "object",
  properties: {
    steps: {
      type: "array",
      items: {
        type: "object",
        properties: { ...CODE_PLACE_FIELDS, said: { type: "string" }, prints: { type: "string" } },
        required: ["first", "code", "last", "said", "prints"]
      }
    },
    certain: { type: "boolean" },
    prints: { type: "string" }
  },
  required: ["steps", "certain", "prints"]
});

export const LESSON_HINT_CHECK_INSTRUCTIONS = `
You are an expert teacher checking a hint before a one-to-one lesson on a video call. You explained one idea, and you will ask the learner a question about it. The hint is what you say when they answer wrong or do not know, so that they can find the answer themselves.
You are given what you said, the question, its right answer and the hint.

tells: what the hint itself tells the learner, as one plain statement, with nothing added from the question or the answer.
gives_away: true when a learner who hears the hint no longer has to think, because what it tells already holds the answer: it says the answer, says it in other words, such as "the water loses its speed there" for the answer "it slows down", names it by describing it, or does the working of the case for them. False when it only names the point to think about and leaves the answer to them.
`.trim();

export function lessonHintCheckInput(request: { script: ReadonlyArray<string>; check: LessonCheck }): string {
  return [
    `WHAT YOU SAID\n${request.script.join(" ")}`,
    `THE QUESTION\n${request.check.question}`,
    `THE RIGHT ANSWER\n${request.check.answer}`,
    `THE HINT\n${request.check.hint}`
  ].join("\n\n");
}

export const LESSON_HINT_CHECK_SCHEMA: Record<string, unknown> = Object.freeze({
  type: "object",
  properties: {
    tells: { type: "string" },
    gives_away: { type: "boolean" }
  },
  required: ["tells", "gives_away"]
});

export const LESSON_HINT_SCHEMA: Record<string, unknown> = Object.freeze({
  type: "object",
  properties: { hint: { type: "string" } },
  required: ["hint"]
});

export const LESSON_OUTLINE_SCHEMA: Record<string, unknown> = Object.freeze({
  type: "object",
  properties: {
    language: { type: "string" },
    topic: { type: "string" },
    steps: {
      type: "array",
      items: {
        type: "object",
        properties: {
          title: { type: "string" },
          page: { type: "integer" },
          idea: { type: "string" },
          visual: { type: "string" },
          check: { type: "boolean" }
        },
        required: ["title", "page", "idea", "visual", "check"]
      }
    }
  },
  required: ["language", "topic", "steps"]
});
