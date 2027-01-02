import { hasKnownOutput, type CodeBlock, type RunProblem } from "@/lib/board/blocks";
import { canRun, runJavaScript } from "@/lib/board/runCode";
import { useBoardStore } from "./boardStore";

export interface CodeOutcome {
  output: string;
  problem: RunProblem;
  ran: boolean;
}

export async function settleCodeOutput(block: CodeBlock): Promise<CodeOutcome> {
  if (!hasKnownOutput(block)) return { output: "", problem: "none", ran: false };
  if (!canRun(block.language)) {
    useBoardStore.getState().setOutput(block.id, block.expectedOutput, "none");
    return { output: block.expectedOutput, problem: "none", ran: false };
  }
  const result = await runJavaScript(block.code);
  useBoardStore.getState().setOutput(block.id, result.output, result.problem);
  return { ...result, ran: true };
}
