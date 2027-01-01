import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  BOARD_TOOL_DIAGRAM,
  BOARD_TOOL_GRAPH,
  BOARD_TOOL_MATH,
  BOARD_TOOL_QUESTION,
  BOARD_TOOL_SKETCH,
  BOARD_TOOL_TABLE,
  BOARD_TOOL_WRITE,
  boardBlockFromTool,
  writingDirection
} from "@/lib/board/blocks";
import { withSparingEmphasis } from "@/lib/board/emphasis";
import { compileFormula, writtenFormula } from "@/lib/board/expression";
import { curveSegments, heightsWorthShowing, niceScale, sampleFormula } from "@/lib/board/graphLayout";
import { inkParts, plainInk } from "@/lib/board/ink";
import { sketchBand, sketchLabels } from "@/lib/board/sketchLayout";
import { firstWords, pieceCues, piecesHeard, pieceTexts, spokenWordCount } from "@/lib/board/pieces";
import { BOARD_SHOWN, mathShownNote } from "@/lib/board/teacherNotes";

const draft = (tool: string, args: unknown) => boardBlockFromTool(tool, JSON.stringify(args), "b1");

describe("emphasis the teacher can ask for", () => {
  it("reads highlights and readings out of a line", () => {
    assert.deepEqual(inkParts("Rain **fills** the {川|かわ} again"), [
      { text: "Rain ", marked: false, reading: "" },
      { text: "fills", marked: true, reading: "" },
      { text: " the ", marked: false, reading: "" },
      { text: "川", marked: false, reading: "かわ" },
      { text: " again", marked: false, reading: "" }
    ]);
    assert.equal(plainInk("Rain **fills** the {川|かわ} again"), "Rain fills the 川 again");
  });

  it("keeps a note's mark and size, and ignores marks it does not know", () => {
    const warned = draft(BOARD_TOOL_WRITE, { lines: ["Tides are not waves"], mark: "warning", big: true }).block;
    assert.equal(warned?.kind === "note" && warned.mark, "warning");
    assert.equal(warned?.kind === "note" && warned.big, true);
    const crowded = draft(BOARD_TOOL_WRITE, { lines: ["Tides rise", "Tides fall"], big: true }).block;
    assert.equal(crowded?.kind === "note" && crowded.big, false);
    const plain = draft(BOARD_TOOL_WRITE, { lines: ["Tides are not waves"], mark: "shouting" }).block;
    assert.equal(plain?.kind === "note" && plain.mark, "none");
    assert.equal(plain?.kind === "note" && plain.big, false);
  });

  it("lets a mark through only when the last drawings had none", () => {
    const marked = (id: string) => boardBlockFromTool(BOARD_TOOL_WRITE, JSON.stringify({ lines: ["Rivers bend"], mark: "tip" }), id).block!;
    const plain = draft(BOARD_TOOL_WRITE, { lines: ["Banks erode"] }).block!;
    const kept = withSparingEmphasis(marked("b2"), [plain, plain]);
    assert.equal(kept.kind === "note" && kept.mark, "tip");
    const dropped = withSparingEmphasis(marked("b3"), [marked("b1"), plain]);
    assert.equal(dropped.kind === "note" && dropped.mark, "none");
    assert.equal(withSparingEmphasis(plain, [marked("b1")]), plain);
  });

  it("joins a box the teacher forgot to link to the one before it", () => {
    const { block } = draft(BOARD_TOOL_DIAGRAM, {
      nodes: ["Spring", "Stream", "River", "Sea"],
      links: [{ from: 1, to: 2 }]
    });
    assert.deepEqual(
      block?.kind === "diagram" && block.links.map((link) => [link.from, link.to]),
      [
        [0, 1],
        [1, 2],
        [2, 3]
      ]
    );
  });

  it("colours only boxes that exist", () => {
    const { block } = draft(BOARD_TOOL_DIAGRAM, {
      nodes: ["Spring", "Stream", "River"],
      links: [{ from: 1, to: 2 }],
      important: [3, 9, 0]
    });
    assert.deepEqual(block?.kind === "diagram" && block.highlighted, [2]);
  });
});

describe("question cards", () => {
  it("takes the right answer by its words before its position", () => {
    const choices = ["Protocol", "Host name", "Port"];
    const named = draft(BOARD_TOOL_QUESTION, { question: "Which part picks the service?", choices, answer: "port", correct: 2 });
    assert.equal(named.block?.kind === "question" && named.block.correct, 2);
    const counted = draft(BOARD_TOOL_QUESTION, { question: "Which part picks the service?", choices, correct: 3 });
    assert.equal(counted.block?.kind === "question" && counted.block.correct, 2);
    const open = draft(BOARD_TOOL_QUESTION, { question: "Which part picks the service?", choices, answer: "the gateway" });
    assert.equal(open.block?.kind === "question" && open.block.correct, null);
  });
});

describe("tables", () => {
  it("fits every row to the columns", () => {
    const { block } = draft(BOARD_TOOL_TABLE, {
      heading: "Two kinds of bridge",
      columns: ["", "Arch", "Suspension"],
      rows: [
        ["Carries load by", "pushing down"],
        "Best span | short | very long | extra",
        { c1: "Built from", c2: "stone", c3: "steel cable", c4: "extra" },
        { c1: "alone" },
        7,
        []
      ],
      important_row: 2
    });
    assert.equal(block?.kind, "table");
    if (block?.kind !== "table") return;
    assert.deepEqual(block.columns, ["", "Arch", "Suspension"]);
    assert.deepEqual(block.rows, [
      ["Carries load by", "pushing down", ""],
      ["Best span", "short", "very long"],
      ["Built from", "stone", "steel cable"]
    ]);
    assert.equal(block.highlightedRow, 1);
  });

  it("leaves out a column the teacher named but never filled", () => {
    const { block } = draft(BOARD_TOOL_TABLE, {
      columns: ["Port", "Use", "Security", ""],
      rows: [
        { c1: "80", c2: "plain pages" },
        { c1: "443", c2: "pages sent through a locked tunnel that nobody on the way can open or read" }
      ]
    });
    assert.deepEqual(block?.kind === "table" && block.columns, ["Port", "Use"]);
    assert.deepEqual(block?.kind === "table" && block.rows[1], ["443", "pages sent through a locked tunnel that nobody"]);
  });

  it("drops a bracket that lost its partner and keeps a whole pair", () => {
    const { block } = draft(BOARD_TOOL_TABLE, {
      columns: ["Bank", "Water", "Result"],
      rows: [
        { c1: "Outer bank", c2: "Fast (deep", c3: "Cut away)" },
        { c1: "Inner bank", c2: "Slow (shallow)", c3: "Sand drops" }
      ]
    });
    assert.deepEqual(block?.kind === "table" && block.rows, [
      ["Outer bank", "Fast deep", "Cut away"],
      ["Inner bank", "Slow (shallow)", "Sand drops"]
    ]);
  });

  it("tells the teacher what is missing", () => {
    assert.match(draft(BOARD_TOOL_TABLE, { columns: ["Only one"], rows: [["a"]] }).problem ?? "", /two columns/);
    assert.match(draft(BOARD_TOOL_TABLE, { columns: ["A", "B"], rows: [] }).problem ?? "", /rows/);
    const scattered = { columns: ["Port", "Use", "Traffic"], rows: ["80 | plain web", "No", "HTTP"] };
    assert.match(draft(BOARD_TOOL_TABLE, scattered).problem ?? "", /two rows/);
  });
});

describe("equations", () => {
  it("keeps LaTeX commands that would be lost in the teacher's JSON", () => {
    const raw = '{"steps":[{"math":"$v = \\frac{d}{t}$","note":"speed"},"\\\\sqrt{16} = 4"]}';
    const { block } = boardBlockFromTool(BOARD_TOOL_MATH, raw, "b1");
    assert.equal(block?.kind, "math");
    if (block?.kind !== "math") return;
    assert.deepEqual(block.steps, [
      { math: "v = \\frac{d}{t}", note: "speed" },
      { math: "\\sqrt{16} = 4", note: "" }
    ]);
  });

  it("refuses an empty solution and reports steps it could not draw", () => {
    assert.match(draft(BOARD_TOOL_MATH, { steps: [{ note: "nothing" }] }).problem ?? "", /math/);
    assert.equal(mathShownNote([]), BOARD_SHOWN);
    assert.match(mathShownNote([2]), /step 2 could not be drawn/);
  });
});

describe("formulas for curves", () => {
  const at = (expression: string, x: number) => compileFormula(expression)?.(x);

  it("works out school formulas the way they are written", () => {
    assert.equal(at("x^2 - 4", 3), 5);
    assert.equal(at("y = 2x + 1", 4), 9);
    assert.equal(at("3(x+1)", 2), 9);
    assert.equal(at("-x^2", 3), -9);
    assert.equal(at("2^3^2", 0), 512);
    assert.equal(at("sqrt(x) + abs(-2)", 9), 5);
    assert.equal(at("x² − 1", 4), 15);
    assert.ok(Math.abs((at("sin(pi/2)", 0) ?? 0) - 1) < 1e-9);
  });

  it("writes a formula the way a teacher would", () => {
    assert.equal(writtenFormula("x^2 - 4"), "y = x² − 4");
    assert.equal(writtenFormula("y = 2*x + 1"), "y = 2 · x + 1");
    assert.equal(writtenFormula("x^20"), "y = x^20");
  });

  it("refuses anything that is not a formula in x", () => {
    for (const expression of ["", "alert(1)", "x +", "window.location", "2 ** ", "(x", "y + 1"]) {
      assert.equal(compileFormula(expression), null, expression);
    }
  });
});

describe("graphs", () => {
  it("pairs labels with numbers and drops what has no number", () => {
    const { block } = draft(BOARD_TOOL_GRAPH, {
      kind: "bar",
      labels: ["Spring", "Summer", "Autumn", "Winter"],
      values: [40, "12", "lots", 55],
      unit: "mm",
      important: 3
    });
    assert.equal(block?.kind, "graph");
    if (block?.kind !== "graph") return;
    assert.deepEqual(block.labels, ["Spring", "Summer", "Winter"]);
    assert.deepEqual(block.values, [40, 12, 55]);
    assert.equal(block.highlighted, 2);
  });

  it("takes a curve from its formula and checks it first", () => {
    const { block } = draft(BOARD_TOOL_GRAPH, { kind: "function", expression: "x^2 - 4", x_from: 6, x_to: 2 });
    assert.equal(block?.kind === "graph" && block.graph, "function");
    assert.deepEqual(block?.kind === "graph" && [block.from, block.to], [-5, 5]);
    assert.match(draft(BOARD_TOOL_GRAPH, { kind: "function", expression: "fetch(x)" }).problem ?? "", /could not be read/);
    assert.match(draft(BOARD_TOOL_GRAPH, { kind: "bar", labels: ["One"], values: [1] }).problem ?? "", /two labels/);
  });

  it("chooses round numbers for the side of the graph", () => {
    assert.deepEqual(niceScale(0, 55, 4).ticks, [0, 20, 40, 60]);
    for (const flat of [3, 0, -40]) {
      const scale = niceScale(flat, flat);
      assert.ok(scale.min < flat && scale.max > flat, String(flat));
    }
  });

  it("breaks a curve where the formula has no value", () => {
    const formula = compileFormula("1/x");
    assert.ok(formula);
    const points = sampleFormula(formula, -2, 2);
    const worth = heightsWorthShowing(points);
    assert.ok(worth);
    const segments = curveSegments(points, niceScale(worth[0], worth[1]));
    assert.ok(segments.length >= 2);
    assert.ok(segments.every((segment) => segment.every((point) => Number.isFinite(point.y))));
  });
});

describe("writing direction", () => {
  it("follows the first letter of what is written", () => {
    assert.equal(writingDirection(["", "\u0646\u0647\u0631 river"]), "rtl");
    assert.equal(writingDirection(["River \u0646\u0647\u0631"]), "ltr");
    assert.equal(writingDirection(["12", ""]), "ltr");
  });
});

describe("graph labels", () => {
  it("shortens a long label at a word, not in the middle of one", () => {
    const { block } = draft(BOARD_TOOL_GRAPH, {
      graph: "bar",
      labels: ["Rain measured upstream", "Dry"],
      values: [40, 3]
    });
    assert.deepEqual(block?.kind === "graph" && block.labels, ["Rain measured", "Dry"]);
  });
});

describe("free sketches", () => {
  it("keeps shapes it can draw and holds them on the board", () => {
    const { block } = draft(BOARD_TOOL_SKETCH, {
      shapes: [
        { shape: "polygon", points: [20, 50, 80, 50, 80, 10], tone: "important" },
        { shape: "text", x: 50, y: 56, text: "river bank" },
        { shape: "arrow", x: 10, y: 10, x2: 400, y2: 10 },
        { shape: "box", x: 90, y: 50, width: 40, height: 40, text: "dam" },
        { shape: "circle", x: 30, y: 30 },
        { shape: "spiral", x: 1, y: 1 },
        { shape: "line", x: 5, y: 5, x2: 5, y2: 5 }
      ]
    });
    assert.equal(block?.kind, "sketch");
    if (block?.kind !== "sketch") return;
    assert.deepEqual(
      block.shapes.map((shape) => shape.shape),
      ["polygon", "text", "arrow", "box"]
    );
    const [polygon, , arrow, box] = block.shapes;
    assert.equal(polygon?.tone, "important");
    assert.equal(arrow?.shape === "arrow" && arrow.x2, 100);
    assert.deepEqual(box?.shape === "box" && [box.width, box.height], [10, 10]);
  });

  it("writes a polygon's name above it", () => {
    const { block } = draft(BOARD_TOOL_SKETCH, {
      shapes: [
        { shape: "polygon", points: [40, 30, 60, 30, 50, 45], text: "delta", tone: "important" },
        { shape: "line", x: 10, y: 50, x2: 90, y2: 50, text: "coast" }
      ]
    });
    assert.equal(block?.kind, "sketch");
    if (block?.kind !== "sketch") return;
    assert.deepEqual(block.shapes[1], { shape: "text", x: 50, y: 27, text: "delta", tone: "important" });
  });

  it("keeps every drawn shape when many polygons are named", () => {
    const polygons = Array.from({ length: 12 }, (_, index) => ({
      shape: "polygon",
      points: [index * 8, 10, index * 8 + 6, 10, index * 8 + 3, 20],
      text: `reed ${index + 1}`
    }));
    const { block } = draft(BOARD_TOOL_SKETCH, {
      shapes: [...polygons, { shape: "line", x: 5, y: 50, x2: 95, y2: 50, text: "shore" }]
    });
    assert.equal(block?.kind, "sketch");
    if (block?.kind !== "sketch") return;
    assert.equal(block.shapes.filter((shape) => shape.shape === "polygon").length, 12);
    assert.equal(block.shapes.at(-1)?.shape, "line");
  });

  it("uses only as much height as the shapes need", () => {
    const { block } = draft(BOARD_TOOL_SKETCH, {
      shapes: [
        { shape: "box", x: 6, y: 20, width: 22, height: 16, text: "Mill" },
        { shape: "circle", x: 50, y: 28, radius: 9, text: "Wheel" },
        { shape: "text", x: 50, y: 48, text: "the river turns it" }
      ]
    });
    assert.deepEqual(block?.kind === "sketch" && sketchBand(block.shapes), { top: 14, height: 43 });
  });

  it("drops shapes that only decorate a named one, and text that repeats a label", () => {
    const { block } = draft(BOARD_TOOL_SKETCH, {
      shapes: [
        { shape: "circle", x: 36, y: 16, radius: 9, text: "pond" },
        { shape: "circle", x: 30, y: 14, radius: 7, tone: "faint" },
        { shape: "circle", x: 43, y: 13, radius: 7, tone: "faint" },
        { shape: "arrow", x: 36, y: 26, x2: 36, y2: 44, text: "overflow" },
        { shape: "text", x: 36, y: 50, text: "Overflow" },
        { shape: "circle", x: 80, y: 40, radius: 5 }
      ]
    });
    assert.deepEqual(
      block?.kind === "sketch" && block.shapes.map((shape) => [shape.shape, "text" in shape ? shape.text : ""]),
      [
        ["circle", "pond"],
        ["arrow", "overflow"],
        ["circle", ""]
      ]
    );
  });

  it("keeps unnamed shapes that cross each other, such as two sets that share a part", () => {
    const { block } = draft(BOARD_TOOL_SKETCH, {
      shapes: [
        { shape: "circle", x: 40, y: 30, radius: 12 },
        { shape: "circle", x: 56, y: 30, radius: 12 },
        { shape: "text", x: 48, y: 30, text: "both" }
      ]
    });
    assert.equal(block?.kind === "sketch" && block.shapes.length, 3);
  });

  it("keeps the name of a box that was given no size", () => {
    const { block } = draft(BOARD_TOOL_SKETCH, {
      shapes: [
        { shape: "box", x: 20, y: 44, width: 0, height: 0, text: "silt" },
        { shape: "arrow", x: 20, y: 20, x2: 20, y2: 40, text: "settles" }
      ]
    });
    assert.deepEqual(block?.kind === "sketch" && block.shapes[0], { shape: "text", x: 20, y: 44, text: "silt", tone: "normal" });
  });

  it("stops an arrow at the edge of the named shapes it joins", () => {
    const { block } = draft(BOARD_TOOL_SKETCH, {
      shapes: [
        { shape: "box", x: 10, y: 20, width: 20, height: 10, text: "mill" },
        { shape: "circle", x: 70, y: 25, radius: 8, text: "pond" },
        { shape: "arrow", x: 20, y: 25, x2: 70, y2: 25, text: "feeds" }
      ]
    });
    const arrow = block?.kind === "sketch" ? block.shapes[2] : null;
    assert.deepEqual(arrow?.shape === "arrow" && [arrow.x, arrow.y, arrow.x2, arrow.y2], [30, 25, 62, 25]);
  });

  it("leaves an arrow alone inside an area that holds other things", () => {
    const { block } = draft(BOARD_TOOL_SKETCH, {
      shapes: [
        { shape: "box", x: 10, y: 10, width: 40, height: 40, text: "harbour" },
        { shape: "text", x: 20, y: 30, text: "boat" },
        { shape: "arrow", x: 24, y: 30, x2: 70, y2: 30, text: "sails" }
      ]
    });
    const arrow = block?.kind === "sketch" ? block.shapes[2] : null;
    assert.deepEqual(arrow?.shape === "arrow" && [arrow.x, arrow.x2], [24, 70]);
  });

  it("drops an unnamed line drawn inside a named shape", () => {
    const { block } = draft(BOARD_TOOL_SKETCH, {
      shapes: [
        { shape: "box", x: 46, y: 42, width: 8, height: 10, text: "weir" },
        { shape: "line", x: 50, y: 44, x2: 50, y2: 52 },
        { shape: "arrow", x: 20, y: 47, x2: 44, y2: 47, text: "flow" }
      ]
    });
    assert.deepEqual(
      block?.kind === "sketch" && block.shapes.map((shape) => shape.shape),
      ["box", "arrow"]
    );
  });

  it("writes a name beside a shape that is too small to hold it", () => {
    const [small, large] = sketchLabels([
      { shape: "circle", x: 20, y: 20, radius: 2, text: "pebble", tone: "normal" },
      { shape: "circle", x: 60, y: 20, radius: 9, text: "Wheel", tone: "normal" }
    ]);
    assert.equal(small?.onPaper, true);
    assert.ok((small?.y ?? 0) > 22);
    assert.deepEqual(large, { x: 60, y: 20, text: "Wheel", onPaper: false });
  });

  it("writes a label once when its twin would sit on top of it", () => {
    const labels = sketchLabels([
      { shape: "text", x: 30, y: 30, text: "mist", tone: "normal" },
      { shape: "text", x: 31, y: 30, text: "Mist", tone: "normal" },
      { shape: "text", x: 70, y: 30, text: "mist", tone: "normal" }
    ]);
    assert.deepEqual(
      labels.map((label) => label?.text ?? null),
      ["mist", null, "mist"]
    );
  });

  it("moves a label clear of a different one, and further on a narrow screen", () => {
    const shapes = [
      { shape: "text", x: 30, y: 30, text: "rain", tone: "normal" },
      { shape: "text", x: 31, y: 30, text: "snow", tone: "normal" }
    ] as const;
    const [rain, snow] = sketchLabels([...shapes]);
    assert.equal(rain?.y, 30);
    assert.ok((snow?.y ?? 0) - 30 > 3);
    const [, onAPhone] = sketchLabels([...shapes], 3);
    assert.ok((onAPhone?.y ?? 0) > (snow?.y ?? 0));
  });

  it("keeps an arrow's label off the arrow next to it", () => {
    const [rain, snow] = sketchLabels([
      { shape: "arrow", x: 30, y: 20, x2: 30, y2: 40, text: "rain", tone: "normal" },
      { shape: "arrow", x: 34, y: 20, x2: 34, y2: 40, text: "snow", tone: "normal" }
    ]);
    assert.ok((rain?.x ?? 99) < 30);
    assert.ok((snow?.x ?? 0) > 34);
  });

  it("writes a box's name on its top edge when a line runs through the middle", () => {
    const [crossed] = sketchLabels([
      { shape: "box", x: 40, y: 14, width: 20, height: 30, text: "reed", tone: "normal" },
      { shape: "arrow", x: 50, y: 44, x2: 50, y2: 20, text: "", tone: "normal" }
    ]);
    const [untouched] = sketchLabels([
      { shape: "box", x: 40, y: 14, width: 20, height: 30, text: "reed", tone: "normal" },
      { shape: "arrow", x: 10, y: 29, x2: 40, y2: 29, text: "", tone: "normal" }
    ]);
    assert.deepEqual([crossed?.y, crossed?.onPaper], [14, true]);
    assert.deepEqual([untouched?.y, untouched?.onPaper], [29, false]);
  });

  it("makes room for a label that was moved below the shapes", () => {
    const shapes = [
      { shape: "circle", x: 20, y: 40, radius: 2, text: "pebble", tone: "normal" },
      { shape: "arrow", x: 40, y: 20, x2: 60, y2: 20, text: "", tone: "normal" }
    ] as const;
    const labels = sketchLabels([...shapes]);
    assert.ok(sketchBand([...shapes], labels).height > sketchBand([...shapes]).height);
  });

  it("tells the teacher when nothing could be drawn", () => {
    assert.match(draft(BOARD_TOOL_SKETCH, { shapes: [{ shape: "box" }] }).problem ?? "", /100 by 60/);
  });

  it("asks for more than a single shape", () => {
    const lonely = { shapes: [{ shape: "box", x: 10, y: 20, width: 70, height: 30, text: "Mill" }] };
    assert.match(draft(BOARD_TOOL_SKETCH, lonely).problem ?? "", /two shapes/);
  });
});

describe("following the teacher's voice", () => {
  const cycle = ["Evaporation", "Condensation", "Rain", "Rivers and sea"];

  it("listens for the words that belong to one piece only", () => {
    const cues = pieceCues(["Warm **water** rises", "Cold water sinks", "The tide turns"]);
    assert.deepEqual(cues, [["warm", "rises"], ["cold", "sinks"], ["tide", "turns"]]);
  });

  it("does not listen for a word two pieces share a root with", () => {
    const cues = pieceCues(["Laptop", "Router", "Internet provider", "Routers in internet", "Server"]);
    assert.deepEqual(cues, [["laptop"], [], ["provider"], [], ["server"]]);
  });

  it("shows a piece when she reaches its word, in order", () => {
    const cues = pieceCues(cycle);
    assert.equal(piecesHeard(cues, "First the sun warms the sea, that is", 1), 1);
    assert.equal(piecesHeard(cues, "The vapour cools: condensing into clouds", 1), 2);
    assert.equal(piecesHeard(cues, "condensing into clouds, and then rain falls", 2), 3);
  });

  it("does not jump far ahead on a word said early", () => {
    const cues = pieceCues(["Spring", "Stream", "River", "Delta", "Ocean"]);
    assert.equal(piecesHeard(cues, "Everything ends in the ocean", 1), 1);
    assert.equal(piecesHeard(cues, "It becomes a river", 1), 3);
  });

  it("does not mistake part of a number or term for the whole", () => {
    const cues = pieceCues(["3x + 5 = 26", "3x = 21", "x = 21 / 3"]);
    assert.equal(piecesHeard(cues, "So we have 3x", 1), 1);
    assert.equal(piecesHeard(cues, "divide by 3", 1), 3);
  });

  it("follows languages written without spaces", () => {
    const cues = pieceCues(["{雨|あめ}", "{川|かわ}", "{海|うみ}"]);
    assert.equal(piecesHeard(cues, "雨が降って、川になります", 1), 2);
  });

  it("measures how much of her sentence has been spoken", () => {
    assert.equal(spokenWordCount("Rain fills the river"), 4);
    assert.equal(firstWords("Rain fills the river again", 2), "Rain fills");
    assert.equal(firstWords("Rain fills", 9), "Rain fills");
    assert.ok(spokenWordCount("雨が降る") < 4);
  });

  it("knows which drawings come in pieces", () => {
    const table = draft(BOARD_TOOL_TABLE, { columns: ["Arch", "Beam"], rows: [["stone", "steel"], ["old", "new"]] }).block;
    assert.equal(table?.kind, "table");
    assert.deepEqual(table && pieceTexts(table), ["stone steel", "old new"]);
    const curve = draft(BOARD_TOOL_GRAPH, { kind: "function", expression: "x^2" }).block;
    assert.equal(curve && pieceTexts(curve), null);
  });
});
