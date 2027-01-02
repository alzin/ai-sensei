import { useTranslation } from "react-i18next";
import { cx, ui } from "@/lib/uiClasses";
import type { StarterCard } from "@/types";

const link = cx("font-bold text-night underline underline-offset-2", ui.focusAccent);

export function StarterCredit({ card, className }: { card: StarterCard; className?: string }) {
  const { t } = useTranslation();
  return (
    <div className={cx("border-t border-line px-2.5 py-1.5 text-[0.75rem] leading-snug text-muted", className)}>
      <p dir="auto" className="m-0 truncate [text-align:match-parent]" title={card.author}>
        {t("shelf.credit", { author: card.author })}
      </p>
      <p className="m-0 flex flex-wrap gap-x-2.5">
        <a href={card.licenseUrl} target="_blank" rel="license noreferrer" className={link}>
          <bdi>{card.license}</bdi>
        </a>
        <a href={card.sourceUrl} target="_blank" rel="noreferrer" className={link}>
          {t("shelf.original")}
        </a>
        <span title={t("shelf.adaptedHow")}>{t("shelf.adapted")}</span>
      </p>
    </div>
  );
}
