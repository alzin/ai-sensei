import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { LanguageSwitcher } from "@/components/common/LanguageSwitcher";
import { BrandMark } from "@/components/common/BrandMark";
import { VoiceGuideToggle } from "@/components/guide/VoiceGuideToggle";
import { MinutesChip } from "@/components/minutes/MinutesChip";

export function AppHeader({ children }: { children?: ReactNode }) {
  const { t } = useTranslation();

  return (
    <header className="group/header flex flex-none items-center max-md:flex-wrap gap-x-4 gap-y-2.5 border-b-2 border-night/10 bg-paper-strong px-[clamp(12px,4vw,56px)] py-2.5">
      <div className="flex min-w-0 flex-1 items-center gap-3 md:min-w-max">
        <BrandMark size={38} className="flex-none" />
        <h1 className="m-0 truncate max-[480px]:group-has-[[data-minutes]]/header:sr-only font-display text-[1.25rem] font-black leading-[1.15] tracking-tight text-night">
          {t("header.title")}
        </h1>
      </div>
      {children ? <div className="order-last w-full min-w-0 md:order-none md:w-[min(44vw,520px)]">{children}</div> : null}
      <div className="flex flex-none items-center justify-end gap-2 lg:min-w-max lg:flex-1">
        <MinutesChip />
        <VoiceGuideToggle />
        <LanguageSwitcher />
      </div>
    </header>
  );
}
