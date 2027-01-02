import { useId, useState, type FormEvent, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import type { GuessedCode } from "@/lib/board/outputGuess";
import { cx, ui } from "@/lib/uiClasses";
import { goThroughCode, guessOutput } from "@/store/boardActions";
import { codeQuiet, guessField, guessForm, guessHint, guessLabel } from "@/styles/components/workspace/board";

export function GuessOutput({ block }: { block: GuessedCode }) {
  const { t, i18n } = useTranslation();
  const [typed, setTyped] = useState("");
  const field = useId();
  const lines = block.guess.prints.split("\n").length;
  const missed = block.guessing === "missed";

  const check = (event?: FormEvent) => {
    event?.preventDefault();
    guessOutput(block, typed);
  };

  const checkOnEnter = (event: KeyboardEvent) => {
    if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
    if (lines > 1 && !event.ctrlKey && !event.metaKey) return;
    check(event);
  };

  return (
    <form className={guessForm} dir={i18n.dir()} onSubmit={check}>
      <label htmlFor={field} className={guessLabel}>
        {t("board.whatWillItPrint")}
      </label>
      <textarea
        id={field}
        className={guessField}
        rows={lines}
        value={typed}
        dir={typed ? "auto" : undefined}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        placeholder={t("board.typeOrSay")}
        aria-describedby={missed ? `${field}-hint` : undefined}
        onChange={(event) => setTyped(event.target.value)}
        onKeyDown={checkOnEnter}
      />
      <p id={`${field}-hint`} className={guessHint} role="status" dir="auto" hidden={!missed}>
        {missed ? (
          <>
            <strong>{t("board.notYet")}.</strong> {block.guess.hint}
          </>
        ) : null}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          className={cx(ui.gameSunOnDark, "min-h-11! px-4! text-[0.92rem]!")}
          disabled={!typed.trim()}
        >
          {t("board.checkGuess")}
        </button>
        <button type="button" className={codeQuiet} onClick={() => goThroughCode(block)}>
          {t("board.showMe")}
        </button>
      </div>
    </form>
  );
}
