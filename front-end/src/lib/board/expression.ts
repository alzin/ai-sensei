export type Formula = (x: number) => number;

type Token = { kind: "number"; value: number } | { kind: "name"; value: string } | { kind: "symbol"; value: string };

const FUNCTIONS: Record<string, (value: number) => number> = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  sqrt: Math.sqrt,
  abs: Math.abs,
  ln: Math.log,
  log: Math.log10,
  exp: Math.exp
};

const CONSTANTS: Record<string, number> = { pi: Math.PI, e: Math.E };

const SPELLINGS: Array<[RegExp, string]> = [
  [/^\s*(y|f\s*\(\s*x\s*\))\s*=/i, ""],
  [/[×·]/g, "*"],
  [/÷/g, "/"],
  [/[−–]/g, "-"],
  [/²/g, "^2"],
  [/³/g, "^3"],
  [/π/g, "pi"],
  [/√/g, "sqrt"],
  [/\*\*/g, "^"]
];

function tokens(source: string): Token[] | null {
  const found: Token[] = [];
  const pattern = /\s*(?:(\d+\.?\d*|\.\d+)|([a-zA-Z]+)|([-+*/^()]))/y;
  let position = 0;
  while (position < source.length) {
    pattern.lastIndex = position;
    const match = pattern.exec(source);
    if (!match) return source.slice(position).trim() ? null : found;
    position = pattern.lastIndex;
    if (match[1] !== undefined) found.push({ kind: "number", value: Number(match[1]) });
    else if (match[2] !== undefined) found.push({ kind: "name", value: match[2].toLowerCase() });
    else found.push({ kind: "symbol", value: match[3]! });
  }
  return found;
}

class Reader {
  private position = 0;

  constructor(private readonly list: Token[]) {}

  get done(): boolean {
    return this.position >= this.list.length;
  }

  peek(): Token | undefined {
    return this.list[this.position];
  }

  take(): Token | undefined {
    return this.list[this.position++];
  }

  takeSymbol(value: string): boolean {
    const next = this.peek();
    if (next?.kind !== "symbol" || next.value !== value) return false;
    this.position++;
    return true;
  }

  startsFactor(): boolean {
    const next = this.peek();
    return !!next && (next.kind !== "symbol" || next.value === "(");
  }
}

function sum(reader: Reader): Formula {
  let left = product(reader);
  for (;;) {
    const before = left;
    if (reader.takeSymbol("+")) {
      const right = product(reader);
      left = (x) => before(x) + right(x);
    } else if (reader.takeSymbol("-")) {
      const right = product(reader);
      left = (x) => before(x) - right(x);
    } else return left;
  }
}

function product(reader: Reader): Formula {
  let left = signed(reader);
  for (;;) {
    const before = left;
    if (reader.takeSymbol("*")) {
      const right = signed(reader);
      left = (x) => before(x) * right(x);
    } else if (reader.takeSymbol("/")) {
      const right = signed(reader);
      left = (x) => before(x) / right(x);
    } else if (reader.startsFactor()) {
      const right = power(reader);
      left = (x) => before(x) * right(x);
    } else return left;
  }
}

function signed(reader: Reader): Formula {
  if (reader.takeSymbol("-")) {
    const inner = signed(reader);
    return (x) => -inner(x);
  }
  if (reader.takeSymbol("+")) return signed(reader);
  return power(reader);
}

function power(reader: Reader): Formula {
  const base = factor(reader);
  if (!reader.takeSymbol("^")) return base;
  const exponent = signed(reader);
  return (x) => base(x) ** exponent(x);
}

function bracketed(reader: Reader): Formula {
  if (!reader.takeSymbol("(")) throw new Error("bracket");
  const inner = sum(reader);
  if (!reader.takeSymbol(")")) throw new Error("bracket");
  return inner;
}

function factor(reader: Reader): Formula {
  const next = reader.peek();
  if (!next) throw new Error("end");
  if (next.kind === "number") {
    reader.take();
    return () => next.value;
  }
  if (next.kind === "symbol") return bracketed(reader);
  reader.take();
  if (next.value === "x") return (x) => x;
  const apply = FUNCTIONS[next.value];
  if (apply) {
    const inner = bracketed(reader);
    return (x) => apply(inner(x));
  }
  const constant = CONSTANTS[next.value];
  if (constant === undefined) throw new Error("name");
  return () => constant;
}

export function writtenFormula(expression: string): string {
  return `y = ${expression.replace(/^\s*(y|f\s*\(\s*x\s*\))\s*=\s*/i, "")}`
    .replace(/\*\*/g, "^")
    .replace(/\^2(?![\d.])/g, "²")
    .replace(/\^3(?![\d.])/g, "³")
    .replace(/\s*\*\s*/g, " · ")
    .replace(/-/g, "−");
}

export function compileFormula(expression: string): Formula | null {
  const spelled = SPELLINGS.reduce((text, [from, to]) => text.replace(from, to), expression);
  const list = tokens(spelled);
  if (!list || list.length === 0) return null;
  try {
    const reader = new Reader(list);
    const formula = sum(reader);
    return reader.done ? formula : null;
  } catch {
    return null;
  }
}
