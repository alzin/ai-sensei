import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { CodeWalk } from "@/hooks/useCodeWalk";
import type { CodeBlock } from "@/lib/board/blocks";
import { outputSoFar } from "@/lib/board/outputGuess";
import { canRun } from "@/lib/board/runCode";
import { cx } from "@/lib/uiClasses";
import { codeOutput, codeOutputLabel, codeOutputText, guessedRight } from "@/styles/components/workspace/board";

function Result({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className={codeOutput} role="status">
      <span className={codeOutputLabel}>{label}</span>
      {children}
    </div>
  );
}

export function CodeResult({ block, walk }: { block: CodeBlock; walk: CodeWalk }) {
  const { t } = useTranslation();

  if (block.guessing === "walking" && block.guess) {
    const printed = outputSoFar(block.guess.walk, walk.reached, block.guess.prints);
    return (
      <Result label={t("board.output")}>
        <pre className={cx(codeOutputText, "min-h-[1.6em]")}>{printed}</pre>
      </Result>
    );
  }

  if (block.output === null) return null;
  const known = canRun(block.language) || block.guess !== null;
  return (
    <Result
      label={
        <>
          {t(known ? "board.output" : "board.expectedOutput")}
          {block.guessing === "right" ? (
            <span className={guessedRight}>
              <Check size={13} strokeWidth={3} aria-hidden />
              {t("board.right")}
            </span>
          ) : null}
        </>
      }
    >
      {block.output ? <pre className={codeOutputText}>{block.output}</pre> : null}
      {!block.output && block.problem === "none" ? (
        <p className={cx(codeOutputText, "opacity-70")}>{t("board.noOutput")}</p>
      ) : null}
      {block.problem === "timeout" ? <p className={codeOutputText}>{t("board.stopped")}</p> : null}
      {block.problem === "unavailable" ? <p className={codeOutputText}>{t("board.cannotRun")}</p> : null}
    </Result>
  );
}
