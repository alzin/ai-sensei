import { List } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cx } from "@/lib/uiClasses";
import { useOutlineStore } from "@/store/outlineStore";
import { quietTool } from "@/styles/components/workspace/board";

export const CONTENTS_BUTTON_ID = "contents-button";

export function ContentsButton() {
  const { t } = useTranslation();
  const available = useOutlineStore((s) => s.entries.length > 0);
  const openPanel = useOutlineStore((s) => s.openPanel);

  if (!available) return null;

  return (
    <button
      id={CONTENTS_BUTTON_ID}
      type="button"
      className={cx(quietTool, "relative w-8")}
      aria-label={t("contents.open")}
      title={t("contents.open")}
      onClick={openPanel}
    >
      <List size={16} aria-hidden />
    </button>
  );
}
