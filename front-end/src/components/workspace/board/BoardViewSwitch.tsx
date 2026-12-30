import { FileText, PenLine } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { DESKTOP_QUERY } from "@/hooks/workspace/useWorkspaceState";
import { cx } from "@/lib/uiClasses";
import { useBoardStore } from "@/store/boardStore";
import { toolButton } from "@/styles/components/workspace/board";

export function BoardViewSwitch() {
  const { t } = useTranslation();
  const hasBlocks = useBoardStore((s) => s.blocks.length > 0);
  const view = useBoardStore((s) => s.view);
  const show = useBoardStore((s) => s.show);
  const isDesktop = useMediaQuery(DESKTOP_QUERY);

  if (!hasBlocks) return null;

  const onBoard = view === "board";
  const label = t(onBoard ? "board.showPage" : "board.showBoard");
  const Icon = onBoard ? FileText : PenLine;
  return (
    <button
      type="button"
      className={cx(toolButton, isDesktop ? "gap-2 px-3.5" : "w-10 justify-center", !onBoard && "bg-sun!")}
      aria-label={label}
      title={label}
      onClick={() => show(onBoard ? "page" : "board")}
    >
      <Icon size={isDesktop ? 16 : 18} aria-hidden />
      {isDesktop ? <span>{t(onBoard ? "board.page" : "board.title")}</span> : null}
    </button>
  );
}
