import { Play } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useCodeWalk } from "@/hooks/useCodeWalk";
import type { CodeBlock } from "@/lib/board/blocks";
import { isGuessOpen } from "@/lib/board/outputGuess";
import { canRun } from "@/lib/board/runCode";
import { cx, ui } from "@/lib/uiClasses";
import { revealCodeOutput } from "@/store/boardActions";
import { codeCard, codeFoot, codeHead } from "@/styles/components/workspace/board";
import { CodeLines } from "./CodeLines";
import { CodeResult } from "./CodeResult";
import { CopyCode } from "./CopyCode";
import { GuessOutput } from "./GuessOutput";

function RevealOutput({ block }: { block: CodeBlock }) {
  const { t } = useTranslation();
  const [working, setWorking] = useState(false);

  const reveal = () => {
    setWorking(true);
    void revealCodeOutput(block).finally(() => setWorking(false));
  };

  return (
    <div className={codeFoot}>
      <button
        type="button"
        className={cx(ui.gameSunOnDark, "min-h-11! px-4! text-[0.92rem]!")}
        disabled={working}
        onClick={reveal}
      >
        <Play size={15} aria-hidden />
        {t(canRun(block.language) ? "board.run" : "board.showOutput")}
      </button>
      <span className="text-[0.82rem] text-[oklch(0.75_0.03_277)]">{t("board.predictFirst")}</span>
    </div>
  );
}

export function BoardCode({ block }: { block: CodeBlock }) {
  const { t } = useTranslation();
  const walk = useCodeWalk(block);

  return (
    <div className={codeCard} dir="ltr">
      <div className={codeHead}>
        <span>{block.language || t("board.code")}</span>
        <CopyCode code={block.code} />
      </div>
      <CodeLines block={block} lit={walk.lit} />
      <CodeResult block={block} walk={walk} />
      {isGuessOpen(block) ? <GuessOutput block={block} /> : null}
      {block.output === null && block.predict ? <RevealOutput block={block} /> : null}
    </div>
  );
}
