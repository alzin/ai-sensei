import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { BOARD_TOOL_CODE, BOARD_TOOL_TABLE, type BoardBlock, type SketchShape } from "@/lib/board/blocks";
import { BOARD_TOOL_LAYOUT, layoutBlockFrom } from "@/lib/board/regionLayout";
import {
  BEGIN_PROMPT,
  NOT_STARTED,
  WELCOME_PROMPT,
  afterTheHint,
  chapterDoneNote,
  deliveryInstructions,
  drawingNotes,
  greetingPrompt,
  ideaToDraw,
  noSuchStepNote,
  openPlaceInstructions,
  placeToOpen,
  planUnderWay,
  saysTheAnswer,
  saysTheHint,
  plannedBlock,
  stepNotes,
  stepNumberOf,
  stepWithoutDrawingNote,
  topicPrompt,
  whileTheQuestionWaits,
  withLessonPlan,
  type LessonOutline,
  type LessonStep
} from "@/lib/lessonPlan";
import { LessonPlanBook, type LessonPlanSource } from "@/services/live/LessonPlanBook";
import type { LessonPlanRequest, LessonStepRequest } from "@/services/lessonPlanApi";
import { useBoardStore } from "@/store/boardStore";

const outline: LessonOutline = {
  language: "English",
  topic: "Today we follow a river from its spring to the sea.",
  steps: [
    { title: "Where a river starts", page: 3, idea: "A river starts at a spring.", visual: "A sketch.", check: false },
    { title: "How a river bends", page: 3, idea: "Fast water cuts the outer bank.", visual: "A table.", check: true },
    { title: "Where it ends", page: 4, idea: "A river ends in a delta.", visual: "A diagram.", check: false }
  ]
};

const bendCheck = { question: "Which bank is cut away?", answer: "The outer bank" };

const bendStep: LessonStep = {
  board: {
    tool: BOARD_TOOL_TABLE,
    args: {
      heading: "A river bend",
      columns: ["Bank", "Water", "Result"],
      rows: [
        { c1: "Outer bank", c2: "Fast", c3: "Cut away" },
        { c1: "Inner bank", c2: "Slow", c3: "Sand drops" }
      ]
    }
  },
  script: ["On the Outer bank the water is Fast, so the bank is Cut away.", "On the Inner bank it is Slow, so Sand drops."],
  check: bendCheck,
  quote: "Fast water cuts the outer bank."
};

function blockOf(step: LessonStep, learnerAnswers = true): BoardBlock {
  const { block } = plannedBlock(step, "b1", learnerAnswers);
  assert.ok(block);
  return block;
}

const boxes = (shapes: SketchShape[]) =>
  shapes.filter((shape): shape is Extract<SketchShape, { shape: "box" }> => shape.shape === "box");

describe("the messages that open a planned lesson", () => {
  it("asks for a hello and nothing else while the pages open", () => {
    assert.match(WELCOME_PROMPT, /^START THE CALL\./);
    assert.match(WELCOME_PROMPT, /call no tool/);
  });

  it("has the teacher say what the lesson is about before the first drawing", () => {
    assert.match(greetingPrompt(outline.topic), /Say hello warmly in one short sentence, then tell the learner/);
    assert.match(topicPrompt(outline.topic), /Without greeting again/);
    for (const prompt of [greetingPrompt(outline.topic), topicPrompt(outline.topic)]) {
      assert.ok(prompt.includes(`"${outline.topic}"`));
      assert.match(prompt, /call no tool\.$/);
    }
  });

  it("hands over the plan once the first drawing is already on the board", () => {
    const plan = planUnderWay(outline);
    assert.match(plan, /^You have the learner's pages open now\./);
    assert.match(plan, /1\. Where a river starts \(page 3\): A river starts at a spring\./);
    assert.match(plan, /3\. Where it ends \(page 4\)/);
    assert.match(plan, /You have called teach_step for step 1\./);
    assert.doesNotMatch(plan, /A sketch\./);
  });

  it("leaves a prompt alone when there is no plan", () => {
    assert.equal(withLessonPlan(BEGIN_PROMPT, null, NOT_STARTED, "begin"), BEGIN_PROMPT);
  });

  it("starts at step one, silently when the lesson begins", () => {
    assert.match(withLessonPlan(BEGIN_PROMPT, outline, NOT_STARTED, "begin"), /Call teach_step for step 1 now, and say nothing before it\.$/);
    assert.match(withLessonPlan("The pages changed.", outline, NOT_STARTED, "teaching"), /Begin with step 1: call teach_step for it\.$/);
  });
});

describe("picking a planned lesson up again", () => {
  const resume = (started: number, finished: number, unanswered = NOT_STARTED.unanswered) =>
    withLessonPlan("The call is back.", outline, { started, finished, unanswered }, "teaching");

  it("teaches a step again when the call dropped in the middle of it", () => {
    assert.match(resume(2, 1), /You were in the middle of step 2: call teach_step for step 2 again/);
  });

  it("goes on to the next step when the last one was finished", () => {
    assert.match(resume(2, 2), /You have finished step 2\. Step 3 is next/);
  });

  it("asks an open question again before anything else", () => {
    const brief = resume(2, 2, bendCheck);
    assert.match(brief, /asked the learner: "Which bank is cut away\?"/);
    assert.match(brief, /"The outer bank"/);
    assert.match(brief, /ask it again in a few words and wait for their answer\. Only later, when they have replied/);
    assert.match(brief, /Never say the hint before they have replied\.$/);
    assert.doesNotMatch(brief, /Step 3 is next/);
  });

  it("does not teach past the last step", () => {
    assert.match(resume(3, 3), /You have taught every step\./);
  });
});

describe("the teacher's notes for a prepared step", () => {
  const notes = (overrides: Partial<Parameters<typeof stepNotes>[0]> = {}) =>
    stepNotes({ number: 2, outline, step: bendStep, block: blockOf(bendStep), teacherAsks: true, asked: null, ...overrides });

  it("says what the learner sees, then the prepared words, then the question", () => {
    const [seen, lead, words, ending] = notes().split("\n");
    assert.match(seen!, /^The drawing for "How a river bends" \(page 3\) is on the board now\./);
    assert.match(seen!, /a table titled "A river bend" with the columns "Bank", "Water", "Result"/);
    assert.match(seen!, /"Outer bank \| Fast \| Cut away", "Inner bank \| Slow \| Sand drops"/);
    assert.match(lead!, /^Now say the words below to the learner\./);
    assert.match(lead!, /Begin with the first sentence, with nothing before it\.$/);
    assert.equal(words, `"${bendStep.script.join(" ")}"`);
    assert.match(ending!, /^Then ask this and stop: "Which bank is cut away\?"/);
    assert.match(ending!, /"The outer bank"\. Any reply with that meaning is right/);
  });

  it("keeps a prepared hint for a wrong reply, after the same question", () => {
    const hinted = { ...bendStep, check: { ...bendCheck, hint: " Think about where the water runs fastest. " } };
    const ending = notes({ step: hinted }).split("\n").at(-1)!;
    assert.match(ending, /^Then ask this and stop: "Which bank is cut away\?"/);
    assert.match(ending, /say this hint: "Think about where the water runs fastest\." Then ask the same question again/);
    assert.match(ending, /Say the hint that one time only: when they miss again after it, tell them the right answer kindly/);
    assert.match(ending, /When they ask you something instead of answering, say in one or two sentences only what they asked about, without saying "The outer bank" or anything that means it, and ask your question again\./);
    assert.match(ending, /Never say the hint before they have replied\.$/);
  });

  it("notes for the teacher that the hint is used and what a miss after it gets", () => {
    const note = afterTheHint(bendCheck);
    assert.match(note, /^\[Teacher's note\] About your question "Which bank is cut away\?": the learner has now had your hint/);
    assert.match(note, /do not say the hint again/);
    assert.match(note, /tell them the right answer kindly, "The outer bank", and say why in one or two sentences/);
    assert.doesNotMatch(note, /tool/);
    assert.match(note, /When their next reply is right, go on as usual\.$/);
  });

  it("tells the teacher how to help while her question still waits", () => {
    const note = whileTheQuestionWaits(bendCheck);
    assert.match(note, /^\[Teacher's note\] Your question "Which bank is cut away\?" is still waiting/);
    assert.match(note, /do not say "The outer bank" or anything that means it/);
    assert.match(note, /with a different case, one with other things and names, then ask your question again in the same words and stop/);
    assert.match(note, /Do not ask whether to go on\.$/);
  });

  it("hears the hint when most of its words are said", () => {
    const hinted = { ...bendCheck, hint: "Think about where the water runs fastest." };
    assert.equal(saysTheHint("Not quite, have another look. Think about where the water runs fastest. Which bank is cut away?", hinted), true);
    assert.equal(saysTheHint("No problem. Think about where the water runs the fastest!", hinted), true);
    assert.equal(saysTheHint("By the bank I mean the edge of the river, where the land begins.", hinted), false);
    assert.equal(saysTheHint("Look at the drawing once more, piece by piece, and think about what each piece does.", bendCheck), true);
  });

  it("does not hear a hint in words scattered through an example", () => {
    const hinted = { ...bendCheck, hint: "Think about where the water runs fastest." };
    const example =
      "Let me think of another case that runs the same way. A cyclist who leans into a curve is pushed to the outside, where the road wears down fastest. So, about that river: which bank is cut away where the water meets the bend?";
    assert.equal(saysTheHint(example, hinted), false);
    assert.equal(saysTheHint(`${example} Think about where the water runs fastest.`, hinted), true);
  });

  it("hears an answer only as whole words", () => {
    assert.equal(saysTheAnswer("Yes, the outer bank. Well done!", " The outer bank. "), true);
    assert.equal(saysTheAnswer("Look at the outer edge of the bank.", "The outer bank"), false);
    assert.equal(saysTheAnswer("The tide is lowest at noon.", "low"), false);
    assert.equal(saysTheAnswer("Anything at all", " "), false);
  });

  it("gives a hint that tells nothing when none was prepared", () => {
    for (const check of [bendCheck, { ...bendCheck, hint: " " }]) {
      const ending = notes({ step: { ...bendStep, check } }).split("\n").at(-1)!;
      assert.match(ending, /say this hint: "Look at the drawing once more, piece by piece, and think about what each piece does\."/);
    }
  });

  it("never numbers the step, so the teacher cannot say it aloud", () => {
    assert.doesNotMatch(notes(), /step 2|Step 2| of 3/);
  });

  it("opens with feedback when the learner's answer has not had any yet", () => {
    const asked = { question: "Where does a river start?", answer: "At a spring" };
    const lead = notes({ asked }).split("\n")[1]!;
    assert.match(lead, /^You asked the learner "Where does a river start\?" and the right answer is "At a spring"\./);
    assert.match(lead, /If they said something else, such as asking to go on, begin with the first prepared sentence/);
    assert.match(lead, /such as "Yes, exactly: At a spring\."/);
    assert.match(lead, /Never speak of an expected answer/);
    assert.match(lead, /Then say the words below to the learner\./);
    assert.doesNotMatch(lead, /with nothing before it/);
  });

  it("hands over with a soft question where the step has no test", () => {
    const untested = { ...bendStep, check: null };
    const ending = notes({ step: untested }).split("\n").at(-1)!;
    assert.match(ending, /^Then end with ONE short yes-or-no question of your own/);
    assert.match(ending, /never end with a question about the content: no test question yet, and no question you asked before\.$/);
  });

  it("asks nothing when the learner only listens", () => {
    assert.match(notes({ teacherAsks: false }).split("\n").at(-1)!, /^Then stop\. Do not ask anything\.$/);
  });

  it("tells the teacher when the pages are done", () => {
    const last = notes({ number: 3, step: { ...bendStep, check: null } }).split("\n").at(-1)!;
    assert.match(last, /This is the last step of these pages/);
    assert.match(last, /call teach_step with the next step number and the app turns to the next pages of the book\.$/);
  });
});

describe("drawings the learner asked for", () => {
  it("reads what to draw from the teacher's request", () => {
    assert.deepEqual(ideaToDraw('{"idea":" Why deltas fan out ","show":"a delta with three arms"}'), {
      idea: "Why deltas fan out",
      show: "a delta with three arms"
    });
    assert.deepEqual(ideaToDraw('{"show":"a delta"}'), { idea: "a delta", show: "a delta" });
    assert.equal(ideaToDraw('{"idea":"  "}'), null);
    assert.equal(ideaToDraw("not json"), null);
  });

  it("gives notes that end by going back to the lesson", () => {
    const lines = drawingNotes({ ...bendStep, check: null }, blockOf(bendStep)).split("\n");
    assert.match(lines[0]!, /^The drawing is on the board now\. The learner sees a table/);
    assert.equal(lines[2], `"${bendStep.script.join(" ")}"`);
    assert.match(lines[3]!, /whether that helps, and go back to the lesson/);
  });

  it("goes back to an open question after an extra drawing, without its answer", () => {
    const lines = drawingNotes({ ...bendStep, check: null }, blockOf(bendStep), bendCheck).split("\n");
    assert.match(lines[3]!, /keep its answer, "The outer bank", to yourself/);
    assert.match(lines[3]!, /ask it again in the same words and stop: "Which bank is cut away\?"$/);
    assert.doesNotMatch(lines[3]!, /go back to the lesson/);
  });
});

describe("the instruction for saying the prepared words", () => {
  const spoken = deliveryInstructions(["notes for the bend", "notes for the delta"]);

  it("carries the notes themselves, so they are never out of reach", () => {
    assert.match(spoken, /YOUR NOTES\nnotes for the bend\n\nnotes for the delta$/);
  });

  it("asks for the words in full, at once, and in the language of the call", () => {
    assert.match(spoken, /every one, in the same order and almost word for word/);
    assert.match(spoken, /Start speaking at once, with no preamble/);
    assert.match(spoken, /Speak the language you have been speaking with the learner on this call/);
    assert.match(spoken, /never mention your notes, an expected answer, steps, a plan/);
  });
});

describe("what the teacher asked for when she teaches a step", () => {
  it("reads the step number and refuses anything else", () => {
    assert.equal(stepNumberOf('{"step":4}'), 4);
    assert.equal(stepNumberOf('{"step":"2"}'), 2);
    assert.equal(stepNumberOf('{"step":1.5}'), 0);
    assert.equal(stepNumberOf("{}"), 0);
    assert.equal(stepNumberOf("nope"), 0);
  });

  it("says when a step is not in the plan", () => {
    assert.match(noSuchStepNote(0, outline), /^Not shown\. There is no step 0\. The plan has steps 1 to 3\.$/);
  });

  it("asks before going on when a chapter is finished", () => {
    const note = chapterDoneNote(3, "Rivers", "Tides");
    assert.match(note, /^Not shown\. You have taught all 3 steps, and that was the last page of "Rivers"\./);
    assert.match(note, /say that "Tides" comes next in the book, and ask whether to go on to it\./);
    assert.match(note, /When they agree, call teach_step with step 4 again and the app opens it\.$/);
  });

  it("says so when the book is finished", () => {
    const note = chapterDoneNote(3, "", null);
    assert.match(note, /the last page of this part of the book\. It is also the end of the book\./);
    assert.doesNotMatch(note, /call teach_step/);
  });

  it("reads where the learner wants to go", () => {
    assert.equal(placeToOpen('{"topic":" the chapter on tides "}'), "the chapter on tides");
    assert.equal(placeToOpen('{"topic":7}'), "");
    assert.equal(placeToOpen("not json"), "");
  });

  it("announces the place in one sentence", () => {
    assert.match(openPlaceInstructions("Tides", 20), /^Say exactly one short sentence telling the learner that you are opening "Tides" now/);
    assert.match(openPlaceInstructions("", 20), /that you are opening page 20 now/);
  });

  it("lets her draw a step herself when its drawing is not ready", () => {
    const note = stepWithoutDrawingNote(2, outline.steps[1]!);
    assert.match(note, /"How a river bends" on page 3\. Fast water cuts the outer bank\./);
    assert.match(note, /Call ONE board tool to draw it \(A table\.\)/);
  });
});

describe("drawings made from a prepared step", () => {
  const code: LessonStep = {
    board: { tool: BOARD_TOOL_CODE, args: { language: "javascript", code: "console.log(2 + 3);", learner_predicts: true } },
    script: ["This line adds 2 and 3."],
    check: null,
    quote: null
  };

  it("lets the learner guess the output only in a lesson with questions", () => {
    const guessed = blockOf(code, true);
    const shown = blockOf(code, false);
    assert.ok(guessed.kind === "code" && guessed.predict);
    assert.ok(shown.kind === "code" && !shown.predict);
  });

  it("lays a picture of named areas out without any positions from the planner", () => {
    const layout: LessonStep = {
      board: {
        tool: BOARD_TOOL_LAYOUT,
        args: {
          heading: "Water in a harbour",
          caption: "high tide and low tide",
          important: "Sea",
          regions: [
            { title: "Harbour", holds: [{ text: "Boat", parts: ["Hull", "Mast"] }, { text: "Quay" }] },
            { title: "Sea", holds: [{ text: "", parts: ["T", "I", "D", "E"], across: true }] }
          ],
          arrows: [{ from: "Boat", to: "Sea", label: "sails out" }]
        }
      },
      script: ["The Boat sits in the Harbour."],
      check: null,
      quote: null
    };
    const block = blockOf(layout);
    assert.ok(block.kind === "sketch");
    assert.equal(block.heading, "Water in a harbour");
    assert.deepEqual(block.shapes[0], { shape: "text", x: 50, y: 4, text: "high tide and low tide", tone: "normal" });

    const drawn = boxes(block.shapes);
    const named = drawn.map((box) => box.text);
    for (const text of ["Harbour", "Sea", "Boat", "Hull", "Mast", "Quay", "T", "I", "D", "E"]) {
      assert.ok(named.includes(text), text);
    }
    assert.ok(drawn.every((box) => box.x >= 0 && box.x + box.width <= 100 && box.y >= 0));
    assert.equal(drawn.find((box) => box.text === "Sea")!.tone, "important");
    assert.equal(drawn.find((box) => box.text === "Harbour")!.tone, "normal");

    const harbour = drawn.find((box) => box.text === "Harbour")!;
    const sea = drawn.find((box) => box.text === "Sea")!;
    assert.ok(harbour.x + harbour.width < sea.x);

    const arrow = block.shapes.find((shape) => shape.shape === "arrow");
    assert.ok(arrow && arrow.shape === "arrow");
    assert.equal(arrow.text, "sails out");
    assert.ok(arrow.x < arrow.x2);
  });

  it("refuses a picture that holds nothing", () => {
    assert.ok(layoutBlockFrom("b1", { heading: "Empty", regions: [{ title: "Sea", holds: [] }] }).problem);
    assert.ok(layoutBlockFrom("b1", { regions: "none" }).problem);
  });
});

function planSource(options: { slowOutlineMs?: number; failStepOnce?: number } = {}) {
  const asked = { outlines: [] as LessonPlanRequest[], steps: [] as number[] };
  let failed = false;
  const source: LessonPlanSource = {
    outline: async (request) => {
      asked.outlines.push(request);
      if (options.slowOutlineMs) await new Promise((resolve) => setTimeout(resolve, options.slowOutlineMs));
      return outline;
    },
    step: async (request: LessonStepRequest) => {
      asked.steps.push(request.step);
      if (options.failStepOnce === request.step && !failed) {
        failed = true;
        return null;
      }
      return { ...bendStep, check: null };
    }
  };
  return { source, asked };
}

const riverPages: LessonPlanRequest = { documentId: "doc-1", selectedPages: [3, 4], language: "", teacherAsks: true };
const settled = () => new Promise((resolve) => setTimeout(resolve, 5));

describe("the book that holds a lesson's plan", () => {
  it("fetches the outline once and prepares the first two drawings ahead", async () => {
    const { source, asked } = planSource();
    const book = new LessonPlanBook(source);
    book.open(riverPages, true);
    assert.equal(book.outlineIfReady(), null);
    assert.equal(await book.outlineWithin(200), outline);
    await settled();
    assert.deepEqual(asked.steps, [1, 2]);

    book.open(riverPages, false);
    assert.equal(book.outlineIfReady(), outline);
    assert.equal(asked.outlines.length, 1);
    assert.equal(book.givenOutline(), outline);
  });

  it("does not wait for a slow outline longer than it is given", async () => {
    const { source } = planSource({ slowOutlineMs: 60 });
    const book = new LessonPlanBook(source);
    book.open(riverPages, true);
    assert.equal(await book.outlineWithin(10), null);
    assert.equal(book.givenOutline(), null);
    assert.equal(await book.outlineWithin(200), outline);
  });

  it("prepares the step after the one being taught", async () => {
    const { source, asked } = planSource();
    const book = new LessonPlanBook(source);
    book.open(riverPages, true);
    await book.outlineWithin(200);
    await settled();
    book.start(2);
    assert.ok(await book.stepWithin(2, 200));
    await settled();
    assert.deepEqual(asked.steps, [1, 2, 3]);
    assert.equal(await book.stepWithin(9, 50), null);
  });

  it("asks again for a drawing that could not be made", async () => {
    const { source, asked } = planSource({ failStepOnce: 1 });
    const book = new LessonPlanBook(source);
    book.open(riverPages, true);
    await book.outlineWithin(200);
    await settled();
    assert.ok(await book.stepWithin(1, 200));
    assert.equal(asked.steps.filter((step) => step === 1).length, 2);
  });

  it("knows which step was started, which was finished and which drawing belongs to it", async () => {
    const { source } = planSource();
    const book = new LessonPlanBook(source);
    book.open(riverPages, true);
    await book.outlineWithin(200);
    assert.deepEqual(book.progress(), NOT_STARTED);

    book.start(1);
    book.drew(1, "block-a");
    assert.deepEqual(book.progress(), { started: 1, finished: 0, unanswered: null });
    book.finish(1);
    assert.deepEqual(book.progress(), { started: 1, finished: 1, unanswered: null });
    assert.equal(book.drawingOf(1), "block-a");
    assert.equal(book.drawingOf(2), undefined);
  });

  it("keeps progress through a dropped call and forgets it for a new lesson or other pages", async () => {
    const { source, asked } = planSource();
    const book = new LessonPlanBook(source);
    book.open(riverPages, true);
    await book.outlineWithin(200);
    book.start(2);
    book.finish(2);
    book.drew(2, "block-b");

    book.open(riverPages, false);
    assert.equal(book.progress().started, 2);
    assert.equal(book.drawingOf(2), "block-b");

    book.open(riverPages, true);
    assert.deepEqual(book.progress(), NOT_STARTED);
    assert.equal(book.drawingOf(2), undefined);

    book.start(1);
    book.open({ ...riverPages, selectedPages: [5] }, false);
    assert.deepEqual(book.progress(), NOT_STARTED);
    assert.equal(asked.outlines.length, 2);
  });

  it("owes feedback when the learner has spoken and the teacher goes on without a word", async () => {
    const { source } = planSource();
    const book = new LessonPlanBook(source);
    book.open(riverPages, true);
    await book.outlineWithin(200);

    book.ask(bendCheck);
    book.teacherSpoke();
    assert.equal(book.feedbackOwedOn(), null);
    book.learnerSpoke();
    assert.equal(book.feedbackOwedOn(), bendCheck);
    book.teacherSpoke();
    assert.equal(book.feedbackOwedOn(), null);
  });

  it("tells the teacher when the hint is used, and settles a question once she has replied after it", async () => {
    const { source } = planSource();
    const book = new LessonPlanBook(source);
    book.open(riverPages, true);
    await book.outlineWithin(200);
    const hinted = { ...bendCheck, hint: "Think about where the water runs fastest." };
    const hint = "Not quite, have another look. Think about where the water runs fastest. Which bank is cut away?";

    book.ask(hinted);
    assert.equal(book.hintJustSaid(hint), null);
    book.teacherSpoke();

    book.learnerSpoke();
    assert.equal(book.hintJustSaid("By the bank I mean the edge of the river. Which bank is cut away?"), null);
    book.teacherSpoke();
    assert.equal(book.stillAsked(), hinted);

    book.learnerSpoke();
    assert.equal(book.hintJustSaid(hint), hinted);
    book.teacherSpoke();
    assert.equal(book.stillAsked(), hinted);

    book.learnerSpoke();
    assert.equal(book.hintJustSaid("It is the one on the outside of the bend. Shall we go on?"), null);
    book.teacherSpoke();
    assert.equal(book.stillAsked(), null);
  });

  it("settles a question when the teacher says its answer, and keeps nothing for a step without one", async () => {
    const { source } = planSource();
    const book = new LessonPlanBook(source);
    book.open(riverPages, true);
    await book.outlineWithin(200);

    book.ask(bendCheck);
    book.learnerSpoke();
    assert.equal(book.hintJustSaid("Yes, the outer bank. Shall we go on?"), null);
    assert.equal(book.stillAsked(), null);

    book.ask(bendCheck);
    assert.equal(book.stillAsked(), bendCheck);
    book.ask(null);
    book.learnerSpoke();
    assert.equal(book.hintJustSaid("Shall we go on?"), null);
    assert.equal(book.stillAsked(), null);
  });

  it("still owes feedback on a second try after a hint", async () => {
    const { source } = planSource();
    const book = new LessonPlanBook(source);
    book.open(riverPages, true);
    await book.outlineWithin(200);

    book.ask(bendCheck);
    book.teacherSpoke();
    book.learnerSpoke();
    book.teacherSpoke();
    book.learnerSpoke();
    assert.equal(book.feedbackOwedOn(), bendCheck);

    book.ask(null);
    book.learnerSpoke();
    assert.equal(book.feedbackOwedOn(), null);
  });

  it("asks an unanswered question again after a dropped call, but not one it has replied to", async () => {
    const { source } = planSource();
    const book = new LessonPlanBook(source);
    book.open(riverPages, true);
    await book.outlineWithin(200);

    book.ask(bendCheck);
    book.teacherSpoke();
    book.askAgain();
    book.teacherSpoke();
    assert.equal(book.progress().unanswered, bendCheck);

    book.learnerSpoke();
    book.teacherSpoke();
    book.askAgain();
    assert.equal(book.progress().unanswered, null);
  });
});

describe("the board when a step is taught a second time", () => {
  it("takes the first drawing away so the step is not shown twice", () => {
    const board = useBoardStore.getState();
    board.clear();
    board.add({ ...blockOf(bendStep), id: "first" });
    board.add({ ...blockOf(bendStep), id: "second" });
    useBoardStore.getState().remove("first");
    assert.deepEqual(
      useBoardStore.getState().blocks.map((block) => block.id),
      ["second"]
    );
    useBoardStore.getState().clear();
  });
});
