export const BOARD_TOOL_WRITE = "board_write";
export const BOARD_TOOL_DIAGRAM = "board_diagram";
export const BOARD_TOOL_PATTERN = "board_pattern";
export const BOARD_TOOL_CODE = "board_code";
export const BOARD_TOOL_QUESTION = "board_question";

const BOARD_TOOLS: ReadonlySet<string> = new Set([
  BOARD_TOOL_WRITE,
  BOARD_TOOL_DIAGRAM,
  BOARD_TOOL_PATTERN,
  BOARD_TOOL_CODE,
  BOARD_TOOL_QUESTION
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

export type RunProblem = "none" | "error" | "timeout" | "unavailable";

export interface NoteBlock {
  kind: "note";
  id: string;
  heading: string;
  lines: string[];
  numbered: boolean;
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

export interface CodeBlock {
  kind: "code";
  id: string;
  language: string;
  code: string;
  expectedOutput: string;
  predict: boolean;
  output: string | null;
  problem: RunProblem;
}

export interface QuestionBlock {
  kind: "question";
  id: string;
  prompt: string;
  choices: string[];
  correct: number | null;
  tried: number[];
}

export type BoardBlock = NoteBlock | DiagramBlock | PatternBlock | CodeBlock | QuestionBlock;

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

function wholeWords(text: string, limit: number): string {
  if (text.length <= limit) return text;
  const cut = text.slice(0, limit + 1);
  const lastSpace = cut.lastIndexOf(" ");
  return lastSpace > 0 ? cut.slice(0, lastSpace) : text.slice(0, limit);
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

function noteFrom(id: string, input: Fields): BoardDraft {
  const lines = cleanList(input.lines, LINES_KEPT, LINE_CHARS);
  const heading = clean(input.heading, HEADING_CHARS);
  if (lines.length === 0 && !heading) return { problem: "Nothing to write: give a heading or lines." };
  return { block: { kind: "note", id, heading, lines, numbered: input.numbered === true } };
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
  return { block: { kind: "diagram", id, heading: clean(input.heading, HEADING_CHARS), nodes, links } };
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

function codeFrom(id: string, input: Fields): BoardDraft {
  const source = typeof input.code === "string" ? input.code.replace(/\r\n/g, "\n").trimEnd() : "";
  const code = source.split("\n").slice(0, CODE_LINES_KEPT).join("\n").slice(0, CODE_CHARS);
  if (!code.trim()) return { problem: "No code was given." };
  const expected = typeof input.expected_output === "string" ? input.expected_output.trim() : "";
  return {
    block: {
      kind: "code",
      id,
      language: clean(input.language, 20).toLowerCase(),
      code,
      expectedOutput: expected.slice(0, CODE_CHARS),
      predict: input.learner_predicts === true,
      output: null,
      problem: "none"
    }
  };
}

function questionFrom(id: string, input: Fields): BoardDraft {
  const prompt = clean(input.question, QUESTION_CHARS);
  if (!prompt) return { problem: "No question was given." };
  const choices = cleanList(input.choices, CHOICES_KEPT, LINE_CHARS);
  const position = Number(input.correct);
  const correct = Number.isInteger(position) && position >= 1 && position <= choices.length ? position - 1 : null;
  return { block: { kind: "question", id, prompt, choices, correct, tried: [] } };
}

export function boardBlockFromTool(name: string, argumentsJson: string, id: string): BoardDraft {
  let input: Fields;
  try {
    input = fieldsOf(JSON.parse(argumentsJson));
  } catch {
    return { problem: "The arguments were not valid JSON." };
  }
  if (name === BOARD_TOOL_WRITE) return noteFrom(id, input);
  if (name === BOARD_TOOL_DIAGRAM) return diagramFrom(id, input);
  if (name === BOARD_TOOL_PATTERN) return patternFrom(id, input);
  if (name === BOARD_TOOL_CODE) return codeFrom(id, input);
  if (name === BOARD_TOOL_QUESTION) return questionFrom(id, input);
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
