import { useTranslation } from "react-i18next";
import { useDocumentStore } from "@/store/documentStore";
import { LanguageSwitcher } from "@/components/common/LanguageSwitcher";
import { BrandMark } from "@/components/common/BrandMark";
import { VoiceGuideToggle } from "@/components/guide/VoiceGuideToggle";

export function AppHeader() {
  const loadedDocument = useDocumentStore((s) => s.loadedDocument);
  const { t } = useTranslation();

  return (
    <header className="flex min-h-16 items-center justify-between gap-3 border-b-2 border-night/10 bg-paper-strong px-[clamp(12px,3vw,34px)] py-2.5 sm:py-3">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <BrandMark size={38} className="flex-none" />
        <div className="min-w-0">
          <h1 className="m-0 truncate font-display text-[1.2rem] font-black leading-[1.15] tracking-tight text-night">
            {t("header.title")}
          </h1>
          <p className="mb-0 mt-[3px] truncate text-[0.82rem] text-muted">
            {loadedDocument ? loadedDocument.document.title : t("header.subtitle")}
          </p>
        </div>
      </div>
      <div className="flex flex-none items-center justify-end gap-2">
        <VoiceGuideToggle />
        <LanguageSwitcher />
      </div>
    </header>
  );
}
