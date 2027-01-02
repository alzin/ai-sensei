import { Script } from "node:vm";

const JAVASCRIPT: ReadonlySet<string> = new Set(["javascript", "js", "node", "nodejs"]);
const MODULE_LINE = /^\s*(import|export)\b.*$/gm;
const PYTHON_CALL = /^\s*print\(/m;
const PYTHON_BLOCK = /^\s*(def|class|if|elif|else|for|while|with|try|except)\b.*:\s*(#.*)?$/m;

function parsesAsJavaScript(code: string): boolean {
  try {
    new Script(`(async () => {\n${code.replace(MODULE_LINE, "")}\n})`);
    return true;
  } catch {
    return false;
  }
}

export function languageOfCode(named: string, code: string): string {
  const language = named.trim().toLowerCase();
  if (!JAVASCRIPT.has(language) || parsesAsJavaScript(code)) return language;
  return PYTHON_BLOCK.test(code) || PYTHON_CALL.test(code) ? "python" : "";
}
