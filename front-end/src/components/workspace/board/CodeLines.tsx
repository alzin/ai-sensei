import { useCodeColours } from "@/hooks/useCodeColours";
import type { CodeBlock, LineSpan } from "@/lib/board/blocks";
import { startAfter } from "@/lib/board/timing";
import { cx } from "@/lib/uiClasses";
import { codeBody, codeLine, codeLineLit, codeLineUnlit, codeNumber, codeTone } from "@/styles/components/workspace/board";

const LINE_MS = 300;

function isLit(number: number, lit: LineSpan | null): boolean {
  return lit !== null && number >= lit.first && number <= lit.last;
}

export function CodeLines({ block, lit }: { block: CodeBlock; lit: LineSpan | null }) {
  const lines = useCodeColours(block.code, block.language);
  return (
    <pre className={codeBody}>
      <code className="block w-max min-w-full">
        {lines.map((pieces, index) => (
          <span key={index} className={cx(codeLine, isLit(index + 1, lit) ? codeLineLit : codeLineUnlit)}>
            <span className={codeNumber} aria-hidden>
              {index + 1}
            </span>
            <span className="inline-block animate-board-write" style={startAfter(index * LINE_MS)}>
              {pieces.length === 0
                ? " "
                : pieces.map(({ text, tone }, place) => (
                    <span key={place} className={codeTone[tone]}>
                      {text}
                    </span>
                  ))}
            </span>
          </span>
        ))}
      </code>
    </pre>
  );
}
