import { GraduationCap, List, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { currentEntryIndex, sectionPages } from "@/lib/documentOutline";
import { cx, ui } from "@/lib/uiClasses";
import { useDocumentStore } from "@/store/documentStore";
import { useBoardStore } from "@/store/boardStore";
import { useOutlineStore } from "@/store/outlineStore";
import { useSessionStore } from "@/store/sessionStore";
import { drawer, drawerFoot, drawerHead, rowAction, scrim } from "@/styles/components/workspace/contents";
import { CONTENTS_BUTTON_ID } from "./ContentsButton";
import { ContentsList } from "./ContentsList";

interface ContentsPanelProps {
  visiblePage: number;
}

export function ContentsPanel({ visiblePage }: ContentsPanelProps) {
  const { t } = useTranslation();
  const entries = useOutlineStore((s) => s.entries);
  const source = useOutlineStore((s) => s.source);
  const panelOpen = useOutlineStore((s) => s.panelOpen);
  const closePanel = useOutlineStore((s) => s.closePanel);
  const pageCount = useDocumentStore((s) => s.loadedDocument?.document.pageCount ?? 0);
  const jumpToPage = useDocumentStore((s) => s.jumpToPage);
  const openPageDialogFor = useSessionStore((s) => s.openPageDialogFor);
  const shown = panelOpen && entries.length > 0;

  const close = () => {
    closePanel();
    document.getElementById(CONTENTS_BUTTON_ID)?.focus({ preventScroll: true });
  };

  useEscapeKey(close, shown);

  if (!shown) return null;

  const goTo = (index: number) => {
    useBoardStore.getState().show("page");
    jumpToPage(entries[index]!.page);
    close();
  };

  const learn = (index: number) => {
    closePanel();
    openPageDialogFor(sectionPages(entries, index, pageCount));
  };

  return (
    <div className="absolute inset-0 z-40">
      <button type="button" className={scrim} aria-label={t("contents.close")} tabIndex={-1} onClick={close} />
      <aside className={drawer} role="dialog" aria-modal="true" aria-labelledby="contents-title">
        <div className={drawerHead}>
          <div className={cx(ui.modalIcon, "h-8! w-8! border-[oklch(0.82_0.07_95)]! bg-[oklch(0.95_0.04_95)]! text-night!")} aria-hidden>
            <List size={16} />
          </div>
          <h2 id="contents-title" className={cx(ui.modalTitle, "flex-1 text-[1.02rem]!")}>
            {t("contents.title")}
          </h2>
          <button
            type="button"
            className={cx(ui.iconButton, "min-h-10!")}
            aria-label={t("contents.close")}
            title={t("contents.close")}
            autoFocus
            onClick={close}
          >
            <X size={17} aria-hidden />
          </button>
        </div>

        <ContentsList
          entries={entries}
          currentIndex={currentEntryIndex(entries, visiblePage)}
          onPick={goTo}
          renderAction={(index) => (
            <button
              type="button"
              className={rowAction}
              aria-label={t("contents.learn", { title: entries[index]!.title })}
              title={t("contents.learnShort")}
              onClick={() => learn(index)}
            >
              <GraduationCap size={17} aria-hidden />
            </button>
          )}
        />

        <p className={drawerFoot}>
          <GraduationCap size={14} className="shrink-0" aria-hidden />
          <span>{t(source === "headings" ? "contents.hintFromHeadings" : "contents.hint")}</span>
        </p>
      </aside>
    </div>
  );
}
