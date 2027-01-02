import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import type { DiagramBlock } from "@/lib/board/blocks";
import {
  chapterDoneWords,
  drawingContext,
  drawingWords,
  joinedSpeech,
  mostlySaid,
  openingPlaceWords,
  stepContext,
  stepWords,
  tokensIn,
  typedByLearner,
  withinAppendBudget,
  wordsInParts
} from "@/lib/duplexLesson";
import type { LessonOutline, LessonStep } from "@/lib/lessonPlan";
import { videoTeacherOffered } from "@/lib/teacherVideo";
import { SpeakingWatch } from "@/services/live/SpeakingWatch";
import { SpokenBoardPacer } from "@/services/live/SpokenBoardPacer";

const RIVER: DiagramBlock = {
  kind: "diagram",
  id: "b1",
  heading: "How a river starts",
  nodes: ["Spring", "Stream", "Mouth"],
  links: [],
  highlighted: []
};

const OUTLINE: LessonOutline = {
  language: "English",
  topic: "How rivers work",
  steps: [
    { title: "How a river starts", page: 2, idea: "A river begins small.", visual: "diagram", check: true },
    { title: "Why a river bends", page: 3, idea: "Fast water cuts the outer bank.", visual: "sketch", check: false }
  ]
};

const STEP: LessonStep = {
  board: { tool: "board_diagram", args: {} },
  script: ["Look at the Spring.", "Water runs down as a Stream.", "It ends at the Mouth."],
  check: { question: "Where does the water end up?", answer: "At the mouth", hint: "Follow the last arrow." },
  quote: null
};

describe("what the teacher is told about a prepared step", () => {
  it("describes the drawing and keeps the answer and the hint for her alone", () => {
    const context = stepContext({
      number: 1,
      outline: OUTLINE,
      step: STEP,
      block: RIVER,
      teacherAsks: true,
      feedbackOwed: null
    });
    assert.match(context, /The drawing for "How a river starts" \(page 2\)/);
    assert.match(context, /"Spring", "Stream", "Mouth"/);
    assert.match(context, /which you keep to yourself: "At the mouth"/);
    assert.match(context, /"Follow the last arrow\."/);
    assert.doesNotMatch(context, /last idea of these pages/);
  });

  it("says the step's words and ends with its question", () => {
    assert.deepEqual(stepWords(STEP, true), [
      "Look at the Spring. Water runs down as a Stream. It ends at the Mouth. Where does the water end up?"
    ]);
  });

  it("asks nothing when the learner only listens", () => {
    const context = stepContext({
      number: 2,
      outline: OUTLINE,
      step: STEP,
      block: RIVER,
      teacherAsks: false,
      feedbackOwed: null
    });
    assert.match(context, /Ask nothing\./);
    assert.match(context, /last idea of these pages/);
    assert.doesNotMatch(context, /At the mouth/);
    assert.deepEqual(stepWords(STEP, false), ["Look at the Spring. Water runs down as a Stream. It ends at the Mouth."]);
  });

  it("owes feedback when she moved on without giving it", () => {
    const context = stepContext({
      number: 2,
      outline: OUTLINE,
      step: { ...STEP, check: null },
      block: RIVER,
      teacherAsks: true,
      feedbackOwed: STEP.check
    });
    assert.match(context, /you have not told them how they did/);
    assert.match(context, /whether that makes sense or whether to go on/);
  });

  it("brings an open question back after an extra drawing", () => {
    assert.match(drawingContext(RIVER, STEP.check), /still waiting for the learner's answer/);
    assert.equal(drawingWords(STEP, STEP.check)[0]!.endsWith("Where does the water end up?"), true);
    assert.match(drawingContext(RIVER, null), /whether that helps/);
  });
});

describe("keeping each message to the teacher within its size limit", () => {
  it("counts wide scripts as more than Latin ones", () => {
    assert.ok(tokensIn("潮".repeat(10)) > tokensIn("tide tides!"));
  });

  it("splits long words between sentences, never inside one", () => {
    const sentences = Array.from({ length: 12 }, (_, at) => `The tide rises along bank number ${at + 1}.`);
    const parts = wordsInParts(sentences, 40);
    assert.ok(parts.length > 1);
    assert.equal(parts.join(" "), sentences.join(" "));
    parts.forEach((part) => assert.ok(tokensIn(part) <= 40));
  });

  it("cuts a single message that is too long", () => {
    const cut = withinAppendBudget("bridge ".repeat(400), 50);
    assert.ok(tokensIn(cut) <= 52);
    assert.match(cut, /\[…\]$/);
    assert.equal(withinAppendBudget("a short note", 50), "a short note");
    assert.match(typedByLearner("what is a delta?"), /typed this message instead of saying it: "what is a delta\?"/);
  });

  it("puts a space between two things she says, not inside one", () => {
    const greeting = joinedSpeech("", " Welcome back.");
    const twoTurns = joinedSpeech(greeting, "Today we follow a river.");
    assert.equal(twoTurns, "Welcome back. Today we follow a river.");
    assert.equal(joinedSpeech(joinedSpeech("The tide", " rises,"), " then falls."), "The tide rises, then falls.");
    assert.equal(joinedSpeech("潮が満ちる。", "そして引く。"), "潮が満ちる。そして引く。");
  });

  it("knows when most of a step has been said", () => {
    const script = STEP.script.join(" ");
    assert.equal(mostlySaid("That's right!", script), false);
    assert.equal(mostlySaid("Look at the Spring. Water runs down as a Stream.", script), true);
  });
});

describe("offering the video teacher", () => {
  it("offers her in both conversation styles, not when taking turns", () => {
    const offer = { videoTeacherAvailable: true, liveAvailable: true, liveOnly: false };
    assert.equal(videoTeacherOffered({ ...offer, lessonMode: "duplex" }, true), true);
    assert.equal(videoTeacherOffered({ ...offer, lessonMode: "live" }, true), true);
    assert.equal(videoTeacherOffered({ ...offer, lessonMode: "classic" }, true), false);
  });
});

describe("telling when the teacher is speaking from her words", () => {
  beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
  afterEach(() => mock.timers.reset());

  it("calls her quiet only after a real pause", () => {
    const changes: boolean[] = [];
    const watch = new SpeakingWatch(1400, (speaking) => changes.push(speaking));
    watch.heard();
    mock.timers.tick(1000);
    watch.heard();
    mock.timers.tick(1300);
    assert.deepEqual(changes, [true]);
    assert.equal(watch.turnsFinished(), 0);
    mock.timers.tick(200);
    assert.deepEqual(changes, [true, false]);
    assert.equal(watch.turnsFinished(), 1);
    assert.equal(watch.isSpeaking(), false);
  });
});

describe("drawing while her words arrive as she says them", () => {
  let clock = 0;
  let shown: number[] = [];
  let pacer: SpokenBoardPacer;

  const pass = (ms: number) => {
    for (let waited = 0; waited < ms; waited += 20) {
      clock += 20;
      mock.timers.tick(20);
    }
  };

  beforeEach(() => {
    mock.timers.enable({ apis: ["setInterval"] });
    clock = 0;
    shown = [];
    pacer = new SpokenBoardPacer(
      (_, pieces) => shown.push(pieces),
      () => clock
    );
  });

  afterEach(() => {
    pacer.finish();
    mock.timers.reset();
  });

  it("shows each piece the moment she names it", () => {
    pacer.follow("b1", RIVER.nodes, STEP.script.join(" "));
    pacer.words("Look at the Spring. ");
    pass(1000);
    assert.deepEqual(shown, []);
    pacer.words("Water runs down as a Stream. ");
    assert.deepEqual(shown, [2]);
    pass(600);
    pacer.words("It ends at the Mouth.");
    assert.deepEqual(shown, [2, 3]);
  });

  it("holds the drawing still while she has not started on it", () => {
    pacer.follow("b1", RIVER.nodes, STEP.script.join(" "));
    pass(3500);
    assert.deepEqual(shown, []);
  });

  it("finishes the drawing once she has gone quiet", () => {
    pacer.follow("b1", RIVER.nodes, STEP.script.join(" "));
    pacer.words("Here is how it begins. ");
    pass(2400);
    assert.deepEqual(shown, []);
    pass(1000);
    assert.deepEqual(shown, [2, 3]);
  });

  it("moves on without a cue when her words never name the piece", () => {
    pacer.follow("b1", ["Old Mill", "Stone Arch", "High Span"], "Three crossings stand on this reach.");
    for (let said = 0; said < 8; said++) {
      pacer.words("and so it goes on ");
      pass(400);
    }
    assert.deepEqual(shown, [2]);
  });
});

describe("moving through the book in a natural conversation", () => {
  it("asks before going on when a chapter is finished", () => {
    assert.equal(
      chapterDoneWords("Rivers", "Tides"),
      'That was the last idea of "Rivers". Next in the book comes "Tides". Shall we go on to it?'
    );
  });

  it("says so when the book is finished", () => {
    assert.match(chapterDoneWords("", null), /^That was the last idea of this part of the book\. That is the end of the book\./);
  });

  it("names the place it opens, by title or by page", () => {
    assert.equal(openingPlaceWords("Tides", 20), 'Now we open "Tides".');
    assert.equal(openingPlaceWords("", 20), "Now we open page 20.");
  });
});
