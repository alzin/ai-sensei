import assert from "node:assert/strict";
import { test } from "node:test";
import { PrepareLessonStepUseCase } from "@/application/use-cases/live/prepare-lesson-step.use-case";
import { lessonMoveInstructions, lessonMoveSchema } from "@/config/duplex-lesson.config";
import {
  LESSON_GUESS_SCHEMA,
  LESSON_RUN_SCHEMA,
  LESSON_SCRIPT_SCHEMA,
  lessonStepInstructions
} from "@/config/lesson-plan.config";
import type { LessonOutline, OutputGuess } from "@/domain/entities/lesson-plan";
import {
  linesOfSentences,
  sameOutput,
  spanInCode,
  spokenOutput,
  walkThrough,
  worthGuessing
} from "@/domain/logic/code-walk";
import { languageOfCode } from "@/domain/logic/code-language";
import { lessonMoveFrom } from "@/domain/logic/lesson-move";
import type { AiUsage } from "@/domain/services/ai-usage";
import type { LessonStepRequest, PlannedLessonStep } from "@/domain/services/lesson-planner";
import type { Logger } from "@/domain/services/logger";
import { strictSchema } from "@/infrastructure/services/ai/strict-json-schema";

const APPLES = ["apples = 2", "for day in range(3):", "    apples = apples + 1", "    print(apples)"];
const PRINTS = "3\n4\n5";
const usage: AiUsage = { model: "planner", inputTokens: 100, outputTokens: 20, cachedInputTokens: 0 };
const silent = {
  info: () => undefined,
  warn: () => undefined,
  error: () => undefined,
  detail: () => undefined,
  scope: () => silent
} as unknown as Logger;

const outline: LessonOutline = {
  language: "English",
  topic: "Today we count apples with a loop.",
  steps: [{ title: "Counting", page: 1, idea: "A loop repeats its lines.", visual: "Code.", check: true }]
};

const taught: PlannedLessonStep = {
  board: { tool: "board_code", args: { language: "python", code: APPLES.join("\n") } },
  script: ["We start with two apples.", "Then the loop runs three times."],
  lines: [
    { first: 1, last: 1 },
    { first: 2, last: 4 }
  ],
  guess: {
    prints: PRINTS,
    question: "What does this program print?",
    hint: "Think about how many apples there are before the loop starts."
  },
  check: null,
  quote: null
};

const ran: OutputGuess = {
  prints: PRINTS,
  walk: [{ first: 1, last: 1, said: "We start with two apples.", prints: "" }]
};

function preparing(run: () => Promise<{ value: OutputGuess | null; usage: AiUsage }>, strayQuestion?: string) {
  const asked: LessonStepRequest[] = [];
  const unexpected = async (): Promise<never> => {
    throw new Error("not expected");
  };
  const planner = {
    step: async (request: LessonStepRequest) => {
      asked.push(request);
      const check = strayQuestion ? { question: strayQuestion, answer: "3, 4, 5", hint: "" } : null;
      return { value: { ...taught, check }, usage };
    },
    run,
    questionSaysBack: unexpected,
    question: unexpected,
    hintGivesAway: async () => ({ value: false, usage }),
    hint: unexpected
  };
  const materials = { load: async () => ({ documentId: "doc-1", selectedPages: [1], text: "A loop." }) };
  const useCase = new PrepareLessonStepUseCase(true, materials, planner, { track: async () => undefined }, silent);
  const prepare = (teacherAsks?: boolean) =>
    useCase.execute({
      userId: "user-1",
      documentId: "doc-1",
      selectedPages: [1],
      language: "",
      outline,
      step: 1,
      teacherAsks
    });
  return { prepare, asked };
}

test("a sentence lights the line it copied, even when its number was miscounted", () => {
  assert.deepEqual(spanInCode({ first: 2, last: 2, code: "apples = 2" }, APPLES), { first: 1, last: 1 });
  assert.deepEqual(spanInCode({ first: 3, last: 4, code: "  apples = apples + 1 " }, APPLES), { first: 3, last: 4 });
  assert.deepEqual(spanInCode({ first: 3, last: 9, code: "" }, APPLES), { first: 3, last: 4 });
});

test("a line that is written twice is the one nearest to its number", () => {
  const code = ["print(1)", "x = 2", "print(1)"];
  assert.deepEqual(spanInCode({ first: 3, last: 3, code: "print(1)" }, code), { first: 3, last: 3 });
});

test("a sentence about the whole program, or about a line that is not there, lights nothing", () => {
  const nothing = { first: 0, last: 0 };
  assert.deepEqual(spanInCode({ first: 0, last: 0, code: "" }, APPLES), nothing);
  assert.deepEqual(spanInCode({ first: 12, last: 12, code: "pears = 1" }, APPLES), nothing);
  assert.deepEqual(spanInCode({}, APPLES), nothing);
});

test("lines are left out when no sentence is about a place in the code", () => {
  const start = { first: 1, last: 1, code: "apples = 2", said: "We start." };
  const overall = { first: 0, last: 0, code: "", said: "This counts apples." };
  assert.deepEqual(linesOfSentences([overall, start], APPLES), [
    { first: 0, last: 0 },
    { first: 1, last: 1 }
  ]);
  assert.equal(linesOfSentences([overall], APPLES), undefined);
});

test("code that is not really JavaScript never carries its name", () => {
  const javascript = "const tall = [4, 9].filter((height) => height > 6);\nconsole.log(tall);";
  assert.equal(languageOfCode("JavaScript", javascript), "javascript");
  assert.equal(languageOfCode("javascript", 'import { rope } from "./bag.js";\nconst data = await rope();'), "javascript");
  assert.equal(languageOfCode("javascript", APPLES.join("\n")), "python");
  assert.equal(languageOfCode("javascript", 'fn main() {\n    println!("{}", 3);\n}'), "");
  assert.equal(languageOfCode("Rust", "let x = 1;"), "rust");
});

test("the output appears piece by piece only when the pieces add up to all of it", () => {
  const steps = [
    { first: 1, last: 1, code: "apples = 2", said: "We start with two.", prints: "" },
    { first: 4, last: 4, code: "print(apples)", said: "It prints three.", prints: "3\n" },
    { first: 4, last: 4, code: "print(apples)", said: "Then four and five.", prints: "4\n5" }
  ];
  assert.deepEqual(walkThrough(steps, PRINTS, APPLES).map(({ prints }) => prints), ["", "3", "4\n5"]);
  assert.deepEqual(walkThrough(steps.slice(0, 2), PRINTS, APPLES).map(({ prints }) => prints), ["", ""]);
});

test("only a short output that a learner can work out is asked for", () => {
  assert.equal(worthGuessing(PRINTS), true);
  assert.equal(worthGuessing(" \n"), false);
  assert.equal(worthGuessing("1\n2\n3\n4\n5\n6\n7"), false);
  assert.equal(worthGuessing("a".repeat(200)), false);
});

test("two outputs are the same when only the space around the lines differs", () => {
  assert.equal(sameOutput("3\r\n4 \n", "3\n4"), true);
  assert.equal(sameOutput("3\n4", "3\n5"), false);
  assert.equal(spokenOutput("3\n4\n"), "3, 4");
});

test("the learner is asked for the output when it was worked out the same way twice", async () => {
  const { prepare, asked } = preparing(async () => ({ value: ran, usage }));
  const step = await prepare();
  assert.equal(asked[0]!.mayAskForOutput, true);
  assert.deepEqual(step.guess, ran);
  assert.deepEqual(step.check, {
    question: "What does this program print?",
    answer: "3, 4, 5",
    hint: "Think about how many apples there are before the loop starts."
  });
});

test("the output is not asked for when the second answer differs, is unsure or fails", async () => {
  const answers = [
    async () => ({ value: { ...ran, prints: "2\n3\n4" }, usage }),
    async () => ({ value: null, usage }),
    async (): Promise<never> => {
      throw new Error("timed out");
    }
  ];
  for (const answer of answers) {
    const step = await preparing(answer, "What does it print?").prepare();
    assert.equal("guess" in step, false);
    assert.equal(step.check, null);
    assert.deepEqual(step.lines, taught.lines);
  }
});

test("a teacher who asks nothing does not ask for an output", async () => {
  const { prepare, asked } = preparing(async () => ({ value: ran, usage }));
  await prepare(false);
  assert.equal(asked[0]!.mayAskForOutput, false);
  assert.match(lessonStepInstructions("English", false, false), /^guess: null\.$/m);
  assert.match(lessonStepInstructions("English", false, true), /never says what the program prints/);
});

test("going through the program is offered only while its output is the open question", () => {
  assert.equal(lessonMoveFrom({ move: "walk" }, 4, true).kind, "walk");
  assert.equal(lessonMoveFrom({ move: "walk" }, 4, false).kind, "reply");
  assert.match(lessonMoveInstructions("English", true), /"walk": go through the program/);
  assert.doesNotMatch(lessonMoveInstructions("English", false), /"walk"/);
  assert.doesNotMatch(JSON.stringify(lessonMoveSchema(false)), /walk/);
});

test("the new answers can be asked for in strict form", () => {
  for (const schema of [LESSON_GUESS_SCHEMA, LESSON_SCRIPT_SCHEMA, LESSON_RUN_SCHEMA]) {
    assert.doesNotThrow(() => strictSchema(schema));
  }
});
