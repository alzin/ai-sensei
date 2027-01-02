import { Loader2, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cx, ui } from "@/lib/uiClasses";

interface AddBookCardProps {
  adding: string | null;
  onChoose: () => void;
}

export function AddBookCard({ adding, onChoose }: AddBookCardProps) {
  const { t } = useTranslation();
  const busy = adding !== null;
  return (
    <button
      type="button"
      disabled={busy}
      onClick={onChoose}
      className={cx(
        "group flex items-center gap-4 rounded-[28px] border-[2.5px] border-dashed border-accent bg-[oklch(0.955_0.028_154)] px-5 py-4 text-start transition-colors duration-150 hover:bg-[oklch(0.93_0.045_154)] disabled:opacity-80",
        "xl:flex-col xl:justify-center xl:gap-3.5 xl:px-6 xl:text-center",
        ui.focusAccent
      )}
    >
      <span className="grid h-13 w-13 flex-none place-items-center rounded-[18px] border-2 border-accent-ink bg-accent text-white shadow-[0_4px_0_var(--color-accent-ink)] transition-transform duration-150 group-hover:-translate-y-0.5 xl:mb-1.5 xl:h-16 xl:w-16">
        {busy ? <Loader2 size={28} className={ui.spin} aria-hidden /> : <Plus size={32} strokeWidth={2.6} aria-hidden />}
      </span>
      <span className="grid min-w-0 max-w-full gap-1">
        <b className="font-display text-[1.3rem] font-black leading-tight text-night xl:text-[1.45rem]">
          {t(busy ? "shelf.adding" : "shelf.add")}
        </b>
        <span className="min-w-0 text-[0.94rem] leading-snug text-[oklch(0.38_0.04_158)]">
          {busy ? (
            <span className="block truncate">{adding}</span>
          ) : (
            <>
              <span className="hidden any-pointer-fine:inline">{t("shelf.addHint")}</span>
              <span className="any-pointer-fine:hidden">{t("shelf.addHintTouch")}</span>
            </>
          )}
        </span>
      </span>
    </button>
  );
}
