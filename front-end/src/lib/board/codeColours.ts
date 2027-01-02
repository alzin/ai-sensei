import type { createLowlight } from "lowlight";

type Painted = ReturnType<ReturnType<typeof createLowlight>["highlight"]>["children"][number];
type PaintedElement = Extract<Painted, { type: "element" }>;

export type CodeTone = "plain" | "word" | "name" | "text" | "value" | "note";

export interface CodePiece {
  text: string;
  tone: CodeTone;
}

export type CodeColourer = (code: string, language: string) => CodePiece[][];

const TONES: Readonly<Record<string, CodeTone>> = {
  "hljs-keyword": "word",
  "hljs-operator": "plain",
  "hljs-selector-tag": "word",
  "hljs-tag": "word",
  "hljs-meta": "word",
  "hljs-built_in": "name",
  "hljs-title": "name",
  "hljs-name": "name",
  "hljs-type": "name",
  "hljs-section": "name",
  "hljs-attr": "name",
  "hljs-attribute": "name",
  "hljs-selector-class": "name",
  "hljs-selector-id": "name",
  "hljs-string": "text",
  "hljs-regexp": "text",
  "hljs-char": "text",
  "hljs-addition": "text",
  "hljs-number": "value",
  "hljs-literal": "value",
  "hljs-symbol": "value",
  "hljs-bullet": "value",
  "hljs-comment": "note",
  "hljs-quote": "note",
  "hljs-deletion": "note",
  "hljs-subst": "plain"
};

const OTHER_NAMES: Readonly<Record<string, string>> = { node: "javascript", nodejs: "javascript" };

function toneOf(element: PaintedElement, around: CodeTone): CodeTone {
  const names = element.properties.className;
  const known = Array.isArray(names) ? names.find((name) => String(name) in TONES) : undefined;
  return known === undefined ? around : TONES[String(known)]!;
}

function piecesOf(nodes: ReadonlyArray<Painted>, around: CodeTone): CodePiece[] {
  return nodes.flatMap((node) => {
    if (node.type === "text") return [{ text: node.value, tone: around }];
    return node.type === "element" ? piecesOf(node.children, toneOf(node, around)) : [];
  });
}

export function inLines(pieces: CodePiece[]): CodePiece[][] {
  const lines: CodePiece[][] = [[]];
  for (const { text, tone } of pieces) {
    text.split("\n").forEach((part, index) => {
      if (index > 0) lines.push([]);
      if (part) lines.at(-1)!.push({ text: part, tone });
    });
  }
  return lines;
}

export const withoutColours: CodeColourer = (code) => inLines([{ text: code, tone: "plain" }]);

let loading: Promise<CodeColourer> | null = null;

export function codeColourer(): Promise<CodeColourer> {
  loading ??= import("lowlight")
    .then(({ common, createLowlight }): CodeColourer => {
      const highlighter = createLowlight(common);
      return (code, language) => {
        const name = OTHER_NAMES[language] ?? language;
        if (!highlighter.registered(name)) return withoutColours(code, language);
        return inLines(piecesOf(highlighter.highlight(name, code).children, "plain"));
      };
    })
    .catch(() => {
      loading = null;
      return withoutColours;
    });
  return loading;
}
