import { compileFormula } from "./expression";
import { canRun } from "./runCode";
import { tidySketch } from "./sketchTidy";

export const BOARD_TOOL_WRITE = "board_write";
export const BOARD_TOOL_DIAGRAM = "board_diagram";
export const BOARD_TOOL_PATTERN = "board_pattern";
export const BOARD_TOOL_CODE = "board_code";
export const BOARD_TOOL_QUESTION = "board_question";
export const BOARD_TOOL_TABLE = "board_table";
export const BOARD_TOOL_MATH = "board_math";
export const BOARD_TOOL_GRAPH = "board_graph";
export const BOARD_TOOL_SKETCH = "board_sketch";

const BOARD_TOOLS: ReadonlySet<string> = new Set([
  BOARD_TOOL_WRITE,
  BOARD_TOOL_DIAGRAM,
  BOARD_TOOL_PATTERN,
  BOARD_TOOL_CODE,
  BOARD_TOOL_QUESTION,
  BOARD_TOOL_TABLE,
  BOARD_TOOL_MATH,
  BOARD_TOOL_GRAPH,
  BOARD_TOOL_SKETCH
]);

const LINES_KEPT = 6;
const LINE_CHARS = 110;
const HEADING_CHARS = 70;
const NODES_KEPT = 8;
const NODE_CHARS = 42;
const LINK_LABEL_CHARS = 28;
const PARTS_KEPT = 10;
const PART_CHARS = 32;
const EXAMPLES_KEPT = 3;
const CODE_LINES_KEPT = 24;
const CODE_CHARS = 1600;
const CHOICES_KEPT = 4;
const QUESTION_CHARS = 200;
const COLUMNS_KEPT = 4;
const ROWS_KEPT = 6;
const CELL_CHARS = 48;
const STEPS_KEPT = 6;
const MATH_CHARS = 160;
const POINTS_KEPT = 8;
const LABEL_CHARS = 18;
const AXIS_CHARS = 28;
const UNIT_CHARS = 8;
const DEFAULT_REACH = 5;
const SHAPES_KEPT = 24;
const CORNERS_KEPT = 8;
const SHAPE_TEXT_CHARS = 28;

export const SKETCH_WIDTH = 100;
export const SKETCH_HEIGHT = 60;

export type RunProblem = "none" | "error" | "timeout" | "unavailable";

export type NoteMark = "none" | "important" | "warning" | "tip";

export interface NoteBlock {
  kind: "note";
  id: string;
  heading: string;
  lines: string[];
  numbered: boolean;
  mark: NoteMark;
  big: boolean;
}

export interface DiagramLink {
  from: number;
  to: number;
  label: string;
}

export interface DiagramBlock {
  kind: "diagram";
  id: string;
  heading: string;
  nodes: string[];
  links: DiagramLink[];
  highlighted: number[];
}

export interface PatternPart {
  text: string;
  slot: boolean;
}

export interface PatternBlock {
  kind: "pattern";
  id: string;
  heading: string;
  parts: PatternPart[];
  examples: string[];
}

export interface LineSpan {
  first: number;
  last: number;
}

export interface CodeSentence extends LineSpan {
  said: string;
}

export interface WalkStep extends CodeSentence {
  prints: string;
}

export interface OutputGuess {
  prints: string;
  hint: string;
  walk: WalkStep[];
}

export type Guessing = "none" | "open" | "missed" | "walking" | "right" | "shown";

export interface CodeBlock {
  kind: "code";
  id: string;
  language: string;
  code: string;
  expectedOutput: string;
  predict: boolean;
  output: string | null;
  problem: RunProblem;
  explained: CodeSentence[];
  guess: OutputGuess | null;
  guessing: Guessing;
}

export interface QuestionBlock {
  kind: "question";
  id: string;
  prompt: string;
  choices: string[];
  correct: number | null;
  tried: number[];
}

export interface TableBlock {
  kind: "table";
  id: string;
  heading: string;
  columns: string[];
  rows: string[][];
  highlightedRow: number | null;
}

export interface MathStep {
  math: string;
  note: string;
}

export interface MathBlock {
  kind: "math";
  id: string;
  heading: string;
  steps: MathStep[];
}

export type GraphKind = "bar" | "line" | "function";

export interface GraphBlock {
  kind: "graph";
  id: string;
  heading: string;
  graph: GraphKind;
  labels: string[];
  values: number[];
  expression: string;
  from: number;
  to: number;
  xLabel: string;
  yLabel: string;
  unit: string;
  highlighted: number | null;
}

export type SketchTone = "normal" | "important" | "faint";

export type SketchShape =
  | { shape: "line" | "arrow"; x: number; y: number; x2: number; y2: number; text: string; tone: SketchTone }
  | { shape: "box"; x: number; y: number; width: number; height: number; text: string; tone: SketchTone }
  | { shape: "circle"; x: number; y: number; radius: number; text: string; tone: SketchTone }
  | { shape: "polygon"; corners: Array<[number, number]>; tone: SketchTone }
  | { shape: "text"; x: number; y: number; text: string; tone: SketchTone };

export interface SketchBlock {
  kind: "sketch";
  id: string;
  heading: string;
  shapes: SketchShape[];
}

export type BoardBlock =
  | NoteBlock
  | DiagramBlock
  | PatternBlock
  | CodeBlock
  | QuestionBlock
  | TableBlock
  | MathBlock
  | GraphBlock
  | SketchBlock;

export type BoardDraft =
  | { block: BoardBlock; problem?: undefined }
  | { block?: undefined; problem: string };

type Fields = Record<string, unknown>;

export function isBoardTool(name: string): boolean {
  return BOARD_TOOLS.has(name);
}

function clean(value: unknown, limit: number): string {
  if (typeof value !== "string" && typeof value !== "number") return "";
  return String(value).replace(/\s+/g, " ").trim().slice(0, limit);
}

const DANGLING_WORD = /\s+(?:and|or|to|of|the|a|an|in|on|for|with|from|by|into|that)$/i;

function wholeWords(text: string, limit: number): string {
  if (text.length <= limit) return text;
  const cut = text.slice(0, limit + 1);
  const lastSpace = cut.lastIndexOf(" ");
  if (lastSpace <= 0) return text.slice(0, limit);
  let kept = cut.slice(0, lastSpace);
  while (DANGLING_WORD.test(kept)) kept = kept.replace(DANGLING_WORD, "");
  return kept;
}

function withoutStrayBracket(text: string): string {
  const opened = text.split("(").length - 1;
  const closed = text.split(")").length - 1;
  if (opened > closed) return text.replace(/\(([^()]*)$/, "$1").replace(/\s+/g, " ").trim();
  if (closed > opened) return text.replace(/^([^()]*)\)/, "$1").trim();
  return text;
}

function cleanList(value: unknown, kept: number, limit: number): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => clean(item, limit))
    .filter(Boolean)
    .slice(0, kept);
}

function fieldsOf(value: unknown): Fields {
  return value && typeof value === "object" ? (value as Fields) : {};
}

const NOTE_MARKS: NoteMark[] = ["important", "warning", "tip"];

function noteFrom(id: string, input: Fields): BoardDraft {
  const lines = cleanList(input.lines, LINES_KEPT, LINE_CHARS);
  const heading = clean(input.heading, HEADING_CHARS);
  if (lines.length === 0 && !heading) return { problem: "Nothing to write: give a heading or lines." };
  return {
    block: {
      kind: "note",
      id,
      heading,
      lines,
      numbered: input.numbered === true,
      mark: NOTE_MARKS.find((mark) => mark === input.mark) ?? "none",
      big: input.big === true && lines.length === 1
    }
  };
}

function positionsIn(value: unknown, count: number): number[] {
  const positions = (Array.isArray(value) ? value : [value])
    .map(Number)
    .filter((position) => Number.isInteger(position) && position >= 1 && position <= count)
    .map((position) => position - 1);
  return [...new Set(positions)];
}

function nodeIndex(value: unknown, nodes: string[]): number {
  const position = Number(value);
  if (Number.isInteger(position) && position >= 1 && position <= nodes.length) return position - 1;
  const label = clean(value, NODE_CHARS).toLowerCase();
  return label ? nodes.findIndex((node) => node.toLowerCase() === label) : -1;
}

function diagramFrom(id: string, input: Fields): BoardDraft {
  const nodes = cleanList(input.nodes, NODES_KEPT, NODE_CHARS);
  if (nodes.length < 2) return { problem: "A diagram needs at least two nodes." };
  const seen = new Set<string>();
  const links: DiagramLink[] = [];
  for (const raw of Array.isArray(input.links) ? input.links : []) {
    const link = fieldsOf(raw);
    const from = nodeIndex(link.from, nodes);
    const to = nodeIndex(link.to, nodes);
    const key = `${from}>${to}`;
    if (from < 0 || to < 0 || from === to || seen.has(key)) continue;
    seen.add(key);
    links.push({ from, to, label: wholeWords(clean(link.label, 80), LINK_LABEL_CHARS) });
  }
  nodes.forEach((_, node) => {
    const linked = links.some((link) => link.from === node || link.to === node);
    if (node > 0 && !linked) links.push({ from: node - 1, to: node, label: "" });
  });
  return {
    block: {
      kind: "diagram",
      id,
      heading: clean(input.heading, HEADING_CHARS),
      nodes,
      links,
      highlighted: positionsIn(input.important, nodes.length)
    }
  };
}

function patternFrom(id: string, input: Fields): BoardDraft {
  const parts: PatternPart[] = (Array.isArray(input.parts) ? input.parts : [])
    .map((raw) => {
      const part = fieldsOf(raw);
      return { text: clean(part.text, PART_CHARS), slot: part.slot === true };
    })
    .filter((part) => part.text)
    .slice(0, PARTS_KEPT);
  if (parts.length === 0) return { problem: "A pattern needs parts." };
  return {
    block: {
      kind: "pattern",
      id,
      heading: clean(input.heading, HEADING_CHARS),
      parts,
      examples: cleanList(input.examples, EXAMPLES_KEPT, LINE_CHARS)
    }
  };
}

function withCodeQuotes(line: string): string {
  const hasCodeQuotes = /['"]/.test(line);
  return hasCodeQuotes ? line : line.replace(/[‘’‚‛]/g, "'").replace(/[“”„‟]/g, '"');
}

export function hasKnownOutput({ language, expectedOutput }: Pick<CodeBlock, "language" | "expectedOutput">): boolean {
  return canRun(language) || expectedOutput !== "";
}

function codeFrom(id: string, input: Fields): BoardDraft {
  const source = typeof input.code === "string" ? input.code.replace(/\r\n/g, "\n").trimEnd() : "";
  const code = source.split("\n").slice(0, CODE_LINES_KEPT).map(withCodeQuotes).join("\n").slice(0, CODE_CHARS);
  if (!code.trim()) return { problem: "No code was given." };
  const expected = typeof input.expected_output === "string" ? input.expected_output.trim() : "";
  const language = clean(input.language, 20).toLowerCase();
  const expectedOutput = expected.slice(0, CODE_CHARS);
  return {
    block: {
      kind: "code",
      id,
      language,
      code,
      expectedOutput,
      predict: input.learner_predicts === true && hasKnownOutput({ language, expectedOutput }),
      output: null,
      problem: "none",
      explained: [],
      guess: null,
      guessing: "none"
    }
  };
}

function questionFrom(id: string, input: Fields): BoardDraft {
  const prompt = clean(input.question, QUESTION_CHARS);
  if (!prompt) return { problem: "No question was given." };
  const choices = cleanList(input.choices, CHOICES_KEPT, LINE_CHARS);
  const answer = clean(input.answer, LINE_CHARS).toLowerCase();
  const named = answer ? choices.findIndex((choice) => choice.toLowerCase() === answer) : -1;
  const position = Number(input.correct);
  const counted = Number.isInteger(position) && position >= 1 && position <= choices.length ? position - 1 : null;
  return { block: { kind: "question", id, prompt, choices, correct: named >= 0 ? named : counted, tried: [] } };
}

const CELL_FIELDS = ["c1", "c2", "c3", "c4"];

function cellsOf(row: unknown): unknown[] {
  if (Array.isArray(row)) return row;
  if (typeof row === "string") return row.split("|");
  const fields = fieldsOf(row);
  return Array.isArray(fields.cells) ? fields.cells : CELL_FIELDS.map((field) => fields[field]);
}

function tableFrom(id: string, input: Fields): BoardDraft {
  const titles = (Array.isArray(input.columns) ? input.columns : [])
    .slice(0, COLUMNS_KEPT)
    .map((title) => clean(title, CELL_CHARS));
  if (titles.filter(Boolean).length < 2) return { problem: "A table needs at least two columns." };
  const filled = (Array.isArray(input.rows) ? input.rows : [])
    .map(cellsOf)
    .map((row) => titles.map((_, column) => withoutStrayBracket(wholeWords(clean(row[column], 120), CELL_CHARS))))
    .filter((row) => row.filter(Boolean).length >= 2)
    .slice(0, ROWS_KEPT);
  if (filled.length < 2) {
    return { problem: "A table needs at least two rows, and each row needs c1 and c2: one cell under each column." };
  }
  const used = titles.map((_, column) => filled.some((row) => row[column]));
  const columns = titles.filter((_, column) => used[column]);
  const rows = filled.map((row) => row.filter((_, column) => used[column]));
  return {
    block: {
      kind: "table",
      id,
      heading: clean(input.heading, HEADING_CHARS),
      columns,
      rows,
      highlightedRow: positionsIn(input.important_row, rows.length)[0] ?? null
    }
  };
}

function withoutMathFences(source: string): string {
  return source
    .replace(/^\s*(\$\$?|\\\(|\\\[)/, "")
    .replace(/(\$\$?|\\\)|\\\])\s*$/, "")
    .trim();
}

function mathFrom(id: string, input: Fields): BoardDraft {
  const steps: MathStep[] = (Array.isArray(input.steps) ? input.steps : [])
    .map((raw) => {
      const step = typeof raw === "string" ? { math: raw } : fieldsOf(raw);
      return { math: withoutMathFences(clean(step.math, MATH_CHARS)), note: clean(step.note, LINE_CHARS) };
    })
    .filter((step) => step.math)
    .slice(0, STEPS_KEPT);
  if (steps.length === 0) return { problem: "No math was given: each step needs math." };
  return { block: { kind: "math", id, heading: clean(input.heading, HEADING_CHARS), steps } };
}

function finite(value: unknown, fallback: number): number {
  const number = typeof value === "string" && value.trim() === "" ? Number.NaN : Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function graphFrom(id: string, input: Fields): BoardDraft {
  const expression = clean(input.expression, MATH_CHARS);
  const graph: GraphKind = input.kind === "line" ? "line" : input.kind === "function" || expression ? "function" : "bar";
  const shared = {
    kind: "graph" as const,
    id,
    heading: clean(input.heading, HEADING_CHARS),
    graph,
    xLabel: clean(input.x_label, AXIS_CHARS),
    yLabel: clean(input.y_label, AXIS_CHARS),
    unit: clean(input.unit, UNIT_CHARS)
  };
  if (graph === "function") {
    if (!compileFormula(expression)) {
      return {
        problem:
          "The expression could not be read. Write it in x with + - * / ^ and sin, cos, tan, sqrt, abs, ln, log, exp, such as x^2 - 3*x."
      };
    }
    const from = finite(input.x_from, -DEFAULT_REACH);
    const to = finite(input.x_to, DEFAULT_REACH);
    const ordered = from < to;
    return {
      block: {
        ...shared,
        labels: [],
        values: [],
        expression,
        from: ordered ? from : -DEFAULT_REACH,
        to: ordered ? to : DEFAULT_REACH,
        highlighted: null
      }
    };
  }
  const labels = Array.isArray(input.labels) ? input.labels : [];
  const numbers = Array.isArray(input.values) ? input.values : [];
  const points = numbers
    .map((value, index) => ({ label: wholeWords(clean(labels[index], 60), LABEL_CHARS), value: finite(value, Number.NaN) }))
    .filter((point) => point.label && Number.isFinite(point.value))
    .slice(0, POINTS_KEPT);
  if (points.length < 2) {
    return { problem: "A graph needs at least two labels with a number for each, in labels and values." };
  }
  return {
    block: {
      ...shared,
      labels: points.map((point) => point.label),
      values: points.map((point) => point.value),
      expression: "",
      from: 0,
      to: 0,
      highlighted: positionsIn(input.important, points.length)[0] ?? null
    }
  };
}

const SKETCH_TONES: SketchTone[] = ["important", "faint"];

function onGrid(value: unknown, size: number): number | null {
  const number = finite(value, Number.NaN);
  return Number.isFinite(number) ? Math.min(size, Math.max(0, number)) : null;
}

function shapeFrom(raw: unknown): SketchShape | null {
  const input = fieldsOf(raw);
  const tone = SKETCH_TONES.find((candidate) => candidate === input.tone) ?? "normal";
  const text = clean(input.text, SHAPE_TEXT_CHARS);
  const x = onGrid(input.x, SKETCH_WIDTH);
  const y = onGrid(input.y, SKETCH_HEIGHT);
  if (input.shape === "polygon") {
    const numbers = Array.isArray(input.points) ? input.points : [];
    const corners: Array<[number, number]> = [];
    for (let index = 0; index + 1 < numbers.length && corners.length < CORNERS_KEPT; index += 2) {
      const cornerX = onGrid(numbers[index], SKETCH_WIDTH);
      const cornerY = onGrid(numbers[index + 1], SKETCH_HEIGHT);
      if (cornerX !== null && cornerY !== null) corners.push([cornerX, cornerY]);
    }
    return corners.length >= 3 ? { shape: "polygon", corners, tone } : null;
  }
  if (x === null || y === null) return null;
  if (input.shape === "line" || input.shape === "arrow") {
    const x2 = onGrid(input.x2, SKETCH_WIDTH);
    const y2 = onGrid(input.y2, SKETCH_HEIGHT);
    if (x2 === null || y2 === null || (x2 === x && y2 === y)) return null;
    return { shape: input.shape, x, y, x2, y2, text, tone };
  }
  if (input.shape === "box") {
    const width = Math.min(finite(input.width, 0), SKETCH_WIDTH - x);
    const height = Math.min(finite(input.height, 0), SKETCH_HEIGHT - y);
    if (width > 0 && height > 0) return { shape: "box", x, y, width, height, text, tone };
    return text ? { shape: "text", x, y, text, tone } : null;
  }
  if (input.shape === "circle") {
    const radius = finite(input.radius, 0);
    return radius > 0 ? { shape: "circle", x, y, radius: Math.min(radius, SKETCH_HEIGHT / 2), text, tone } : null;
  }
  if (input.shape === "text") return text ? { shape: "text", x, y, text, tone } : null;
  return null;
}

const NAME_ABOVE_A_POLYGON = 3;

function withItsName(raw: unknown): SketchShape[] {
  const shape = shapeFrom(raw);
  if (!shape) return [];
  const text = clean(fieldsOf(raw).text, SHAPE_TEXT_CHARS);
  if (shape.shape !== "polygon" || !text) return [shape];
  const across = shape.corners.map(([x]) => x);
  const top = Math.min(...shape.corners.map(([, y]) => y));
  const x = (Math.min(...across) + Math.max(...across)) / 2;
  return [shape, { shape: "text", x, y: Math.max(0, top - NAME_ABOVE_A_POLYGON), text, tone: shape.tone }];
}

function sketchFrom(id: string, input: Fields): BoardDraft {
  const drawn = (Array.isArray(input.shapes) ? input.shapes : [])
    .map(withItsName)
    .filter((shapes) => shapes.length > 0)
    .slice(0, SHAPES_KEPT)
    .flat();
  const shapes = tidySketch(drawn);
  if (shapes.length < 2) {
    return {
      problem:
        "A sketch needs at least two shapes: one for every thing you will name and an arrow or line between them. " +
        "Each shape needs its shape name and its numbers on the 100 by 60 grid."
    };
  }
  return { block: { kind: "sketch", id, heading: clean(input.heading, HEADING_CHARS), shapes } };
}

function unescapedCommands(argumentsJson: string): string {
  return argumentsJson.replace(/(?<!\\)\\(?=[a-zA-Z])/g, "\\\\");
}

export function boardBlockFromTool(name: string, argumentsJson: string, id: string): BoardDraft {
  let input: Fields;
  try {
    input = fieldsOf(JSON.parse(name === BOARD_TOOL_MATH ? unescapedCommands(argumentsJson) : argumentsJson));
  } catch {
    return { problem: "The arguments were not valid JSON." };
  }
  if (name === BOARD_TOOL_WRITE) return noteFrom(id, input);
  if (name === BOARD_TOOL_DIAGRAM) return diagramFrom(id, input);
  if (name === BOARD_TOOL_PATTERN) return patternFrom(id, input);
  if (name === BOARD_TOOL_CODE) return codeFrom(id, input);
  if (name === BOARD_TOOL_QUESTION) return questionFrom(id, input);
  if (name === BOARD_TOOL_TABLE) return tableFrom(id, input);
  if (name === BOARD_TOOL_MATH) return mathFrom(id, input);
  if (name === BOARD_TOOL_GRAPH) return graphFrom(id, input);
  if (name === BOARD_TOOL_SKETCH) return sketchFrom(id, input);
  return { problem: "Unknown board tool." };
}

export function isSettled(block: QuestionBlock): boolean {
  const last = block.tried.at(-1);
  if (last === undefined) return false;
  return block.correct === null || last === block.correct;
}

export function isRightToLeft(text: string): boolean {
  return /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/.test(text);
}

export type WritingDirection = "rtl" | "ltr";

export function writingDirection(texts: string[]): WritingDirection {
  const firstLetter = texts.join(" ").match(/\p{L}/u)?.[0] ?? "";
  return isRightToLeft(firstLetter) ? "rtl" : "ltr";
}
