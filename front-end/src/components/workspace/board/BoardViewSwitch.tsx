import { FileText, PenLine } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cx } from "@/lib/uiClasses";
import { useBoardStore } from "@/store/boardStore";
import { quietTool, quietToolCalling } from "@/styles/components/workspace/board";

export function BoardViewSwitch() {
  const { t } = useTranslation();
  const hasBlocks = useBoardStore((s) => s.blocks.length > 0);
  const view = useBoardStore((s) => s.view);
  const show = useBoardStore((s) => s.show);

  if (!hasBlocks) return null;

  const onBoard = view === "board";
  const label = t(onBoard ? "board.showPage" : "board.showBoard");
  const Icon = onBoard ? FileText : PenLine;
  return (
    <button
      type="button"
      className={cx(quietTool, "relative gap-1.5 px-3", !onBoard && quietToolCalling)}
      aria-label={label}
      title={label}
      onClick={() => show(onBoard ? "page" : "board")}
    >
      <Icon size={15} aria-hidden />
      <span>{t(onBoard ? "board.page" : "board.title")}</span>
    </button>
  );
}
