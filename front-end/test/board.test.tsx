import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  BOARD_TOOL_CODE,
  BOARD_TOOL_DIAGRAM,
  BOARD_TOOL_PATTERN,
  BOARD_TOOL_QUESTION,
  BOARD_TOOL_WRITE,
  boardBlockFromTool,
  isBoardTool,
  isRightToLeft,
  isSettled,
  type QuestionBlock
} from "@/lib/board/blocks";
import { layoutDiagram } from "@/lib/board/diagramLayout";
import { codeShownNote, learnerChoseNote } from "@/lib/board/teacherNotes";

const draft = (tool: string, args: unknown) => boardBlockFromTool(tool, JSON.stringify(args), "b1");

describe("board blocks from the teacher's tool calls", () => {
  it("knows which tools belong to the board", () => {
    assert.equal(isBoardTool(BOARD_TOOL_WRITE), true);
    assert.equal(isBoardTool("show_on_page"), false);
  });

  it("builds a note and trims what would not fit", () => {
    const { block } = draft(BOARD_TOOL_WRITE, {
      heading: "  How a   river bends ",
      numbered: true,
      lines: ["Fast water cuts the outer bank", "", "Slow water drops sand", 4, "a", "b", "c", "d"]
    });
    assert.equal(block?.kind, "note");
    if (block?.kind !== "note") return;
    assert.equal(block.heading, "How a river bends");
    assert.equal(block.numbered, true);
    assert.equal(block.lines.length, 6);
    assert.equal(block.lines[2], "4");
  });

  it("refuses an empty note and broken arguments", () => {
    assert.ok(draft(BOARD_TOOL_WRITE, { lines: [] }).problem);
    assert.ok(boardBlockFromTool(BOARD_TOOL_WRITE, "{not json", "b1").problem);
    assert.ok(draft("board_unknown", {}).problem);
  });

  it("links diagram nodes by position or by name and drops broken links", () => {
    const { block } = draft(BOARD_TOOL_DIAGRAM, {
      nodes: ["Spring", "Stream", "River", "Sea"],
      links: [
        { from: 1, to: 2, label: "flows down the long green valley slowly" },
        { from: "stream", to: "River" },
        { from: 3, to: 9 },
        { from: 2, to: 2 },
        { from: 1, to: 2 }
      ]
    });
    assert.equal(block?.kind, "diagram");
    if (block?.kind !== "diagram") return;
    assert.deepEqual(block.links, [
      { from: 0, to: 1, label: "flows down the long green" },
      { from: 1, to: 2, label: "" }
    ]);
  });

  it("needs two nodes for a diagram", () => {
    assert.ok(draft(BOARD_TOOL_DIAGRAM, { nodes: ["Tide"] }).problem);
  });

  it("builds a sentence pattern with slots", () => {
    const { block } = draft(BOARD_TOOL_PATTERN, {
      parts: [{ text: "The" }, { text: "bridge", slot: true }, { text: "" }, { text: "crosses the river." }],
      examples: ["The stone bridge crosses the river."]
    });
    assert.equal(block?.kind, "pattern");
    if (block?.kind !== "pattern") return;
    assert.deepEqual(
      block.parts.map((part) => part.slot),
      [false, true, false]
    );
  });

  it("keeps code layout and hides output until it is settled", () => {
    const { block } = draft(BOARD_TOOL_CODE, {
      language: "JavaScript",
      code: "let tide = 2;\r\n  console.log(tide);\n\n",
      learner_predicts: true
    });
    assert.equal(block?.kind, "code");
    if (block?.kind !== "code") return;
    assert.equal(block.code, "let tide = 2;\n  console.log(tide);");
    assert.equal(block.language, "javascript");
    assert.equal(block.output, null);
    assert.match(codeShownNote(block, "", "none", false), /predict/);
  });

  it("tells the teacher what ran", () => {
    const { block } = draft(BOARD_TOOL_CODE, { language: "javascript", code: "console.log(3)" });
    if (block?.kind !== "code") return assert.fail("expected a code block");
    assert.match(codeShownNote(block, "3", "none", true), /Output:\n3/);
    assert.match(codeShownNote(block, "", "timeout", true), /too long/);
  });

  it("marks a question settled only on the right choice", () => {
    const { block } = draft(BOARD_TOOL_QUESTION, {
      question: "What wears a river bank away?",
      choices: ["Erosion", "Evaporation"],
      correct: 1
    });
    if (block?.kind !== "question") return assert.fail("expected a question block");
    assert.equal(block.correct, 0);
    assert.equal(isSettled(block), false);
    const wrong: QuestionBlock = { ...block, tried: [1] };
    assert.equal(isSettled(wrong), false);
    assert.match(learnerChoseNote(wrong, 1), /not correct.*hint/);
    const right: QuestionBlock = { ...block, tried: [1, 0] };
    assert.equal(isSettled(right), true);
    assert.match(learnerChoseNote(right, 0), /correct choice/);
  });

  it("settles an open question on any tap", () => {
    const { block } = draft(BOARD_TOOL_QUESTION, { question: "Which is your river?", choices: ["Near", "Far"] });
    if (block?.kind !== "question") return assert.fail("expected a question block");
    assert.equal(block.correct, null);
    assert.equal(isSettled({ ...block, tried: [1] }), true);
  });

  it("spots right-to-left text", () => {
    assert.equal(isRightToLeft("نهر"), true);
    assert.equal(isRightToLeft("river"), false);
  });
});

describe("diagram layout", () => {
  const chain = [
    { from: 0, to: 1, label: "" },
    { from: 1, to: 2, label: "" }
  ];
  const overlaps = (a: { x: number; y: number; width: number; height: number }, b: typeof a) =>
    a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

  it("lays a chain left to right when there is room", () => {
    const layout = layoutDiagram(3, chain, 680);
    assert.ok(layout.boxes[0]!.x < layout.boxes[1]!.x && layout.boxes[1]!.x < layout.boxes[2]!.x);
    assert.equal(layout.boxes[0]!.y, layout.boxes[1]!.y);
  });

  it("stacks a chain top to bottom on a narrow board", () => {
    const layout = layoutDiagram(3, chain, 300);
    assert.ok(layout.boxes[0]!.y < layout.boxes[1]!.y && layout.boxes[1]!.y < layout.boxes[2]!.y);
  });

  it("puts a cycle on a ring", () => {
    const ring = [...chain, { from: 2, to: 3, label: "" }, { from: 3, to: 0, label: "" }];
    const layout = layoutDiagram(4, ring, 680);
    assert.ok(layout.boxes[0]!.y < layout.boxes[2]!.y);
    assert.ok(layout.boxes[3]!.x < layout.boxes[1]!.x);
  });

  for (const width of [300, 420, 680]) {
    it(`keeps boxes inside a ${width}px board without overlap`, () => {
      const fan = [
        { from: 0, to: 1, label: "" },
        { from: 0, to: 2, label: "" },
        { from: 0, to: 3, label: "" },
        { from: 3, to: 4, label: "" },
        { from: 4, to: 0, label: "" }
      ];
      const layout = layoutDiagram(5, fan, width);
      layout.boxes.forEach((box, index) => {
        assert.ok(box.x >= 0 && box.x + box.width <= width, `box ${index} leaves the board`);
        assert.ok(box.y >= 0 && box.y + box.height <= layout.height);
        layout.boxes.slice(index + 1).forEach((other) => assert.equal(overlaps(box, other), false));
      });
    });
  }

  for (const count of [3, 6, 8]) {
    it(`keeps a ring of ${count} apart on a phone-width board`, () => {
      const ring = Array.from({ length: count }, (_, node) => ({ from: node, to: (node + 1) % count, label: "" }));
      const layout = layoutDiagram(count, ring, 300);
      layout.boxes.forEach((box, index) => {
        assert.ok(box.x >= 0 && box.x + box.width <= 300);
        layout.boxes.slice(index + 1).forEach((other) => assert.equal(overlaps(box, other), false));
      });
    });
  }

  for (const width of [300, 600]) {
    it(`leaves room for the arrows of an eight-step ring on a ${width}px board`, () => {
      const ring = Array.from({ length: 8 }, (_, node) => ({ from: node, to: (node + 1) % 8, label: "" }));
      const layout = layoutDiagram(8, ring, width);
      layout.arrows.forEach((arrow) => {
        assert.ok(Math.hypot(arrow.x2 - arrow.x1, arrow.y2 - arrow.y1) >= 24);
      });
      assert.ok(layout.height <= 480);
    });
  }

  it("ends arrows outside the boxes they join", () => {
    const layout = layoutDiagram(3, chain, 680);
    const arrow = layout.arrows[0]!;
    assert.ok(arrow.x1 > layout.boxes[0]!.x + layout.boxes[0]!.width);
    assert.ok(arrow.x2 < layout.boxes[1]!.x);
  });
});
