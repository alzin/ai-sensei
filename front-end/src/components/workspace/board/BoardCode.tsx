import { Play } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { CodeBlock } from "@/lib/board/blocks";
import { canRun } from "@/lib/board/runCode";
import { cx, ui } from "@/lib/uiClasses";
import { revealCodeOutput } from "@/store/boardActions";
import {
  codeBody,
  codeCard,
  codeFoot,
  codeHead,
  codeLine,
  codeNumber,
  codeOutput,
  codeOutputLabel,
  codeOutputText
} from "@/styles/components/workspace/board";
import { Written } from "./Sketch";

const LINE_MS = 420;

export function BoardCode({ block }: { block: CodeBlock }) {
  const { t } = useTranslation();
  const [working, setWorking] = useState(false);
  const runnable = canRun(block.language);
  const sourceLines = block.code.split("\n");
  const revealed = block.output !== null;
  const empty = revealed && !block.output && block.problem === "none";

  const reveal = () => {
    setWorking(true);
    void revealCodeOutput(block).finally(() => setWorking(false));
  };

  return (
    <div className={codeCard} dir="ltr">
      <div className={codeHead}>
        <span>{block.language || t("board.code")}</span>
        <span aria-hidden>● ● ●</span>
      </div>
      <pre className={codeBody}>
        <code>
          {sourceLines.map((source, index) => (
            <span key={index} className={codeLine}>
              <span className={codeNumber} aria-hidden>
                {index + 1}
              </span>
              <Written text={source || " "} delayMs={index * LINE_MS} plain />
            </span>
          ))}
        </code>
      </pre>

      {revealed ? (
        <div className={codeOutput} role="status">
          <span className={codeOutputLabel}>{t(runnable ? "board.output" : "board.expectedOutput")}</span>
          {block.output ? <pre className={codeOutputText}>{block.output}</pre> : null}
          {empty ? <p className={cx(codeOutputText, "opacity-70")}>{t("board.noOutput")}</p> : null}
          {block.problem === "timeout" ? <p className={codeOutputText}>{t("board.stopped")}</p> : null}
          {block.problem === "unavailable" ? <p className={codeOutputText}>{t("board.cannotRun")}</p> : null}
        </div>
      ) : null}

      {!revealed && block.predict ? (
        <div className={codeFoot}>
          <button
            type="button"
            className={cx(ui.gameSunOnDark, "min-h-10! px-4! text-[0.92rem]!")}
            disabled={working}
            onClick={reveal}
          >
            <Play size={15} aria-hidden />
            {t(runnable ? "board.run" : "board.showOutput")}
          </button>
          <span className="text-[0.82rem] text-[oklch(0.75_0.03_277)]">{t("board.predictFirst")}</span>
        </div>
      ) : null}
    </div>
  );
}
