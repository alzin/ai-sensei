import { ArrowLeft } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cx } from "@/lib/uiClasses";
import { quietTool } from "@/styles/components/workspace/board";

interface BackButtonProps {
  onBack: () => void;
}

export function BackButton({ onBack }: BackButtonProps) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      className={cx(quietTool, "absolute start-3 top-3 z-30 w-8")}
      aria-label={t("workspace.backToDocuments")}
      title={t("workspace.backToDocuments")}
      onClick={onBack}
    >
      <ArrowLeft size={16} aria-hidden />
    </button>
  );
}
