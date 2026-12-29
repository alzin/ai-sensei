import { ArrowLeft } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cx } from "@/lib/uiClasses";

interface BackButtonProps {
  isDesktop: boolean;
  onBack: () => void;
}

export function BackButton({ isDesktop, onBack }: BackButtonProps) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      className={cx(
        "absolute start-4 top-4 z-30 inline-flex h-10 items-center rounded-xl text-[0.85rem] font-semibold tracking-[0.01em]",
        "border-2 border-night bg-paper-strong text-night shadow-[0_3px_0_var(--color-night)]",
        "transition-[transform,box-shadow] duration-100 ease-out",
        "[&:active:not(:disabled)]:translate-y-[3px] [&:active:not(:disabled)]:shadow-none",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
        isDesktop ? "gap-2 px-4" : "w-10 justify-center"
      )}
      aria-label={t("workspace.backToDocuments")}
      title={t("workspace.backToDocuments")}
      onClick={onBack}
    >
      <ArrowLeft size={isDesktop ? 16 : 18} aria-hidden />
    </button>
  );
}
