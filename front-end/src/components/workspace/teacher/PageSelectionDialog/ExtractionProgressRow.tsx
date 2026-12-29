import { Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cx, ui } from "@/lib/uiClasses";
import { readyRow } from "@/styles/components/workspace/teacher/pageSelectionDialog";

/** Shown while the first pages of a new document are being read. */
export function ExtractionProgressRow() {
  const { t } = useTranslation();

  return (
    <div className={readyRow} aria-live="polite">
      <Loader2
        size={13}
        className={cx(ui.spin, "shrink-0 text-accent")}
        data-extraction-spinner
        aria-hidden
      />
      <span>{t("dialogs.pages.readingFirst")}</span>
    </div>
  );
}
