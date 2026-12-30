import { Check, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { isSettled, type QuestionBlock } from "@/lib/board/blocks";
import { cx } from "@/lib/uiClasses";
import { answerBoardQuestion } from "@/store/boardActions";
import {
  choice as choiceClass,
  choiceLetter,
  choicePicked,
  choiceRest,
  choiceRight,
  choiceWrong,
  choices,
  handEdge,
  questionCard,
  questionHint,
  questionMark,
  questionPrompt
} from "@/styles/components/workspace/board";

const LETTERS = ["A", "B", "C", "D"];

function choiceState(block: QuestionBlock, index: number): string | false {
  const tried = block.tried.includes(index);
  if (block.correct === null) return tried ? choicePicked : isSettled(block) && choiceRest;
  if (tried) return block.correct === index ? choiceRight : choiceWrong;
  return isSettled(block) && choiceRest;
}

export function BoardQuestion({ block }: { block: QuestionBlock }) {
  const { t } = useTranslation();
  const settled = isSettled(block);
  return (
    <div className={cx(questionCard, handEdge)}>
      <div className="flex items-start gap-3">
        <span className={questionMark} aria-hidden>
          ?
        </span>
        <p dir="auto" className={questionPrompt}>
          {block.prompt}
        </p>
      </div>

      {block.choices.length > 0 ? (
        <div className={choices} role="group" aria-label={block.prompt}>
          {block.choices.map((text, index) => {
            const picked = block.tried.includes(index);
            const right = picked && block.correct === index;
            const wrong = picked && block.correct !== null && block.correct !== index;
            return (
              <button
                key={index}
                type="button"
                className={cx(choiceClass, choiceState(block, index))}
                disabled={settled || picked}
                aria-pressed={picked}
                onClick={() => answerBoardQuestion(block, index)}
              >
                <span className={choiceLetter} aria-hidden>
                  {LETTERS[index]}
                </span>
                <span dir="auto" className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                  {text}
                </span>
                {right ? <Check size={18} aria-label={t("board.right")} /> : null}
                {wrong ? <X size={18} aria-label={t("board.notYet")} /> : null}
              </button>
            );
          })}
        </div>
      ) : (
        <p className={questionHint}>{t("board.sayAnswer")}</p>
      )}
    </div>
  );
}
