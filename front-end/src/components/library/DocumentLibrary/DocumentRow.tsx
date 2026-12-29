import { Check, FileText, GraduationCap, Loader2, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cx, ui } from "@/lib/uiClasses";
import type { DocumentSummary } from "@/types";
import { formatMeta } from "@/lib/formatMeta";

interface DocumentRowProps {
  doc: DocumentSummary;
  isActive: boolean;
  isDeleting: boolean;
  onSelect: (id: string) => void;
  onRequestDelete?: (id: string) => void;
}

export function DocumentRow({
  doc,
  isActive,
  isDeleting,
  onSelect,
  onRequestDelete
}: DocumentRowProps) {
  const { t } = useTranslation();
  const label = doc.title || doc.fileName || t("library.untitled");

  return (
    <li>
      <div
        className={cx(
          "group relative flex w-full items-stretch gap-1 rounded-2xl border-2 border-line bg-paper-strong transition-[background,border-color] duration-140 ease-out",
          "hover:border-night",
          isActive && "border-night bg-[oklch(0.97_0.05_95)]",
          isDeleting && "opacity-60"
        )}
      >
        <button
          type="button"
          role="option"
          aria-selected={isActive}
          disabled={isDeleting}
          onClick={() => onSelect(doc.id)}
          className={cx(
            "flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-s-2xl px-3 py-2.5 text-start",
            ui.focusAccent,
            "disabled:cursor-not-allowed"
          )}
        >
          <span
            className={cx(
              "grid h-10 w-10 flex-none place-items-center rounded-xl border-2 border-night bg-sun text-night",
              isActive && "bg-night text-sun"
            )}
            aria-hidden
          >
            <FileText size={18} />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-[0.98rem] font-bold leading-tight text-night">
              {label}
            </span>
            <span className="mt-0.5 truncate text-[0.78rem] text-muted">
              {formatMeta(doc, t)}
            </span>
          </span>
          {isActive ? (
            <Check size={18} className="flex-none text-accent" aria-label={t("library.currentlyOpen")} />
          ) : null}
        </button>

        <button
          type="button"
          aria-label={t("library.startLessonAria", { name: label })}
          disabled={isDeleting}
          onClick={() => onSelect(doc.id)}
          className={cx(
            ui.gameGo,
            "mb-3 me-1.5 mt-1.5 !min-h-11 min-w-11 flex-none self-center !rounded-xl !px-3.5 !text-[0.86rem] !shadow-[0_4px_0_var(--color-accent-ink)] active:!translate-y-1 active:!shadow-none max-sm:!px-0",
            "disabled:cursor-not-allowed disabled:opacity-60"
          )}
        >
          <GraduationCap size={16} aria-hidden />
          <span className="max-sm:sr-only">
            {isActive ? t("library.resumeLesson") : t("library.startLesson")}
          </span>
        </button>

        {onRequestDelete ? (
          <button
            type="button"
            title={t("library.deleteDocument")}
            aria-label={t("library.deleteAria", { name: label })}
            disabled={isDeleting}
            onClick={() => onRequestDelete(doc.id)}
            className={cx(
              "my-1.5 me-1.5 grid h-11 w-11 flex-none place-items-center self-center rounded-md text-muted transition-colors hover:bg-[oklch(0.96_0.04_28)] hover:text-danger",
              ui.focusAccent,
              "disabled:cursor-not-allowed"
            )}
          >
            {isDeleting ? (
              <Loader2 className={ui.spin} size={16} aria-hidden />
            ) : (
              <Trash2 size={16} aria-hidden />
            )}
          </button>
        ) : null}

      </div>
    </li>
  );
}
