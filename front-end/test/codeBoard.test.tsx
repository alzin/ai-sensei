import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import { BOARD_TOOL_CODE, type CodeBlock } from "@/lib/board/blocks";
import { codeColourer, withoutColours } from "@/lib/board/codeColours";
import { followSentences } from "@/lib/board/following";
import { isGuessOpen, isRightGuess, judgeGuess, openGuessOn, outputSoFar, walkKey } from "@/lib/board/outputGuess";
import { withProvenOutput } from "@/lib/board/provenOutput";
import { missedGuessNote, rightGuessNote, walkThroughNote } from "@/lib/board/teacherNotes";
import { plannedBlock, type LessonStep } from "@/lib/lessonPlan";
import { stepContext } from "@/lib/duplexLesson";
import { SpokenBoardPacer } from "@/services/live/SpokenBoardPacer";
import { settleOpenGuesses } from "@/store/boardCode";
import { useBoardStore } from "@/store/boardStore";

const APPLES = "apples = 2\nfor day in range(3):\n    apples = apples + 1  # one more\n    print(apples)";

const step: LessonStep = {
  board: { tool: BOARD_TOOL_CODE, args: { language: "python", code: APPLES } },
  script: [
    "We begin with two apples in the basket.",
    "Next, the loop repeats its two lines three times.",
    "Every time around, one more apple goes in.",
    "And then it shows how many there are."
  ],
  lines: [
    { first: 1, last: 1 },
    { first: 2, last: 2 },
    { first: 3, last: 3 },
    { first: 4, last: 4 }
  ],
  guess: {
    prints: "3\n4\n5",
    walk: [
      { first: 1, last: 1, said: "We start with two apples.", prints: "" },
      { first: 4, last: 4, said: "In the first round there are three, so it prints 3.", prints: "3" },
      { first: 4, last: 4, said: "Then it prints 4, and last it prints 5.", prints: "4\n5" }
    ]
  },
  check: { question: "What does it print?", answer: "3, 4, 5", hint: "Think about how many apples there are at the start." },
  quote: null
};

function codeOf(learnerAnswers: boolean): CodeBlock {
  const { block } = plannedBlock(step, "code-1", learnerAnswers);
  assert.ok(block?.kind === "code");
  return block;
}

function onBoard(): CodeBlock {
  const block = useBoardStore.getState().blocks.find(({ id }) => id === "code-1");
  assert.ok(block?.kind === "code");
  return block;
}

function openGuess() {
  const block = openGuessOn(useBoardStore.getState().blocks);
  assert.ok(block);
  return block;
}

describe("colours in the code", () => {
  it("keeps every character and every line", async () => {
    const colour = await codeColourer();
    for (const language of ["python", "javascript", "rust", "a language nobody knows"]) {
      const lines = colour(APPLES, language);
      assert.equal(lines.map((pieces) => pieces.map(({ text }) => text).join("")).join("\n"), APPLES);
    }
  });

  it("tells words, values and notes apart", async () => {
    const lines = (await codeColourer())(APPLES, "python");
    const toneOf = (text: string) => lines.flat().find((piece) => piece.text.trim() === text)?.tone;
    assert.equal(toneOf("for"), "word");
    assert.equal(toneOf("2"), "value");
    assert.equal(toneOf("print"), "name");
    assert.equal(toneOf("# one more"), "note");
  });

  it("carries a text over several lines", async () => {
    const lines = (await codeColourer())('note = """one\ntwo"""', "python");
    assert.equal(lines.length, 2);
    assert.equal(lines[1]![0]!.tone, "text");
  });

  it("shows plain code until the colours are there", () => {
    assert.deepEqual(withoutColours("a\n\nb", "python"), [
      [{ text: "a", tone: "plain" }],
      [],
      [{ text: "b", tone: "plain" }]
    ]);
  });
});

describe("lighting the line she is explaining", () => {
  const heard = (words: string[], sentences = step.script) => {
    const following = followSentences(sentences);
    let said = "";
    let shown = 1;
    return words.map((part) => {
      said += part;
      shown = following.reached(said, shown);
      return shown;
    });
  };

  it("moves on when the next sentence begins, and not before", () => {
    assert.deepEqual(
      heard([
        "We begin with two apples ",
        "in the basket. ",
        "Next, the loop ",
        "repeats its two lines three times. ",
        "Every time around, one more ",
        "apple goes in. And then it ",
        "shows how many there are."
      ]),
      [1, 1, 2, 2, 3, 4, 4]
    );
  });

  it("finds its place again when she leaves a sentence out", () => {
    assert.equal(heard(["We begin with two apples in the basket. Every time around, one more apple goes in."]).at(-1), 3);
  });

  it("does not stay behind for ever when she uses her own words", () => {
    const own = "So picture a basket, and somebody has already put a pair of fruits inside before anything else happens here at all, okay. ";
    assert.ok(heard([own, own, own]).at(-1)! >= 2);
  });

  it("follows a language without spaces", () => {
    const sentences = ["最初にりんごは二つあります。", "次に、ループが三回くり返します。", "最後に数を表示します。"];
    assert.deepEqual(
      heard(["最初にりんごは二つあります。", "次に、ループが三回", "くり返します。最後に数を表示します。"], sentences),
      [1, 2, 3]
    );
  });

  it("lights nothing at the end, once everything is said", () => {
    mock.timers.enable({ apis: ["setInterval"] });
    let clock = 0;
    const shown: number[] = [];
    const pacer = new SpokenBoardPacer((_, pieces) => shown.push(pieces), () => clock);
    pacer.follow("code-1", step.script, step.script.join(" "), followSentences(step.script));
    for (; clock < 8000; clock += 140) mock.timers.tick(140);
    assert.deepEqual(shown, []);
    for (; clock < 10000; clock += 140) mock.timers.tick(140);
    assert.deepEqual(shown, [step.script.length + 1]);
    mock.timers.reset();
  });
});

describe("guessing what the code prints", () => {
  beforeEach(() => useBoardStore.getState().clear());
  afterEach(() => useBoardStore.getState().clear());

  it("asks only in a lesson with questions", () => {
    assert.equal(codeOf(true).guessing, "open");
    assert.equal(codeOf(true).explained.length, step.script.length + 1);
    assert.equal(codeOf(false).guess, null);
    assert.equal(codeOf(false).expectedOutput, "3\n4\n5");
    assert.equal(codeOf(false).explained.length, step.script.length);
  });

  it("accepts the same output written in another way, and nothing else", () => {
    for (const right of ["3\n4\n5", "3 4 5", " 3, 4, 5 ", "３、4, 5".replace("、", ", ")]) {
      assert.equal(isRightGuess(right, "3\n4\n5"), true, right);
    }
    for (const wrong of ["345", "3 4", "3 4 5 6", "5 4 3", ""]) assert.equal(isRightGuess(wrong, "3\n4\n5"), false, wrong);
    assert.equal(isRightGuess("hello, sam", "Hello, Sam!"), false);
    assert.equal(isRightGuess("-3", "3"), false);
    assert.equal(isRightGuess("[1, 2]", "[1, 2]"), true);
    assert.equal(isRightGuess("()", "[]"), false);
  });

  it("shows the output after a right guess", () => {
    useBoardStore.getState().add(codeOf(true), false);
    assert.equal(judgeGuess(openGuess(), "3 4 5"), "right");
    useBoardStore.getState().settleGuess("code-1", "right");
    assert.equal(onBoard().guessing, "right");
    assert.equal(onBoard().output, "3\n4\n5");
  });

  it("keeps the output hidden after the first miss and goes through the program after the second", () => {
    useBoardStore.getState().add(codeOf(true), false);
    assert.equal(judgeGuess(openGuess(), "2 3 4"), "firstMiss");
    useBoardStore.getState().missGuess("code-1");
    assert.equal(onBoard().output, null);
    assert.equal(judgeGuess(openGuess(), "1 2 3"), "secondMiss");
    useBoardStore.getState().walkThrough("code-1");
    assert.equal(onBoard().guessing, "walking");
  });

  it("ignores an empty guess", () => {
    useBoardStore.getState().add(codeOf(true), false);
    assert.equal(judgeGuess(openGuess(), "  "), "empty");
  });

  it("lets the output grow while she goes through the program", () => {
    useBoardStore.getState().add(codeOf(true), false);
    useBoardStore.getState().walkThrough("code-1");
    assert.equal(onBoard().guessing, "walking");
    assert.equal(useBoardStore.getState().shown[walkKey("code-1")], 1);
    const { walk, prints } = step.guess!;
    assert.deepEqual([1, 2, 3, 4].map((reached) => outputSoFar(walk, reached, prints)), ["", "3", prints, prints]);
  });

  it("shows every output that was left open when the lesson moves on", () => {
    useBoardStore.getState().add(codeOf(true), false);
    assert.equal(settleOpenGuesses(), true);
    assert.equal(onBoard().guessing, "shown");
    assert.equal(settleOpenGuesses(), false);
  });

  it("never asks for an output that the browser's own run does not print", async () => {
    const counting = (prints: string): LessonStep => ({
      ...step,
      board: { tool: BOARD_TOOL_CODE, args: { language: "javascript", code: "console.log(1 + 1);" } },
      guess: { prints, walk: [{ first: 1, last: 1, said: "One and one.", prints }] }
    });
    const printsTwo = async () => ({ output: "2", problem: "none" as const });
    const cannotRun = async () => ({ output: "", problem: "unavailable" as const });
    const fails = async () => ({ output: "2", problem: "error" as const });
    assert.ok((await withProvenOutput(counting("2"), printsTwo)).guess);
    assert.ok((await withProvenOutput(counting("2"), cannotRun)).guess);
    assert.ok((await withProvenOutput(step, printsTwo)).guess);
    for (const untrue of [await withProvenOutput(counting("3"), printsTwo), await withProvenOutput(counting("2"), fails)]) {
      assert.equal(untrue.guess, undefined);
      assert.equal(untrue.check, null);
    }
  });

  it("tells the teacher what happened without letting a miss spoil the output", () => {
    const block = codeOf(true);
    assert.ok(isGuessOpen(block));
    assert.match(rightGuessNote("3 4 5"), /That is right/);
    assert.match(missedGuessNote(block, "2"), /do not say it or any part of it/);
    assert.match(missedGuessNote(block, "2"), /how many apples there are at the start/);
    assert.match(walkThroughNote(block), /We start with two apples\. In the first round/);
  });

  it("keeps the rule about the hidden output even when the program is long", () => {
    const long = { ...step, board: { ...step.board, args: { language: "python", code: "total = total + 1234567\n".repeat(24) } } };
    const { block } = plannedBlock(long, "code-1", true);
    const context = stepContext({
      number: 1,
      outline: {
        language: "English",
        topic: "Apples.",
        steps: [{ title: "Counting", page: 1, idea: "A loop repeats.", visual: "Code.", check: true }]
      },
      step: long,
      block: block!,
      teacherAsks: true,
      feedbackOwed: null
    });
    assert.match(context, /Never tell the learner the output/);
    assert.match(context, /last idea of these pages/);
  });
});
