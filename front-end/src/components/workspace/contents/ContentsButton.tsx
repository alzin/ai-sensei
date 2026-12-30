import { List } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { DESKTOP_QUERY } from "@/hooks/workspace/useWorkspaceState";
import { cx } from "@/lib/uiClasses";
import { useOutlineStore } from "@/store/outlineStore";
import { openButton } from "@/styles/components/workspace/contents";

export const CONTENTS_BUTTON_ID = "contents-button";

export function ContentsButton() {
  const { t } = useTranslation();
  const available = useOutlineStore((s) => s.entries.length > 0);
  const openPanel = useOutlineStore((s) => s.openPanel);
  const isDesktop = useMediaQuery(DESKTOP_QUERY);

  if (!available) return null;

  return (
    <button
      id={CONTENTS_BUTTON_ID}
      type="button"
      className={cx(openButton, isDesktop ? "start-[76px] gap-2 px-3.5" : "start-[64px] w-10 justify-center")}
      aria-label={t("contents.open")}
      title={t("contents.open")}
      onClick={openPanel}
    >
      <List size={isDesktop ? 16 : 18} aria-hidden />
      {isDesktop ? <span>{t("contents.title")}</span> : null}
    </button>
  );
}
