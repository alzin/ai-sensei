import { BookOpen, Check, Phone, X } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { VoiceGuideBubble } from "@/components/guide/VoiceGuideBubble";
import { ContentsList } from "@/components/workspace/contents/ContentsList";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { MAX_LESSON_PAGES } from "@/lib/constants";
import { currentEntryIndex, sectionIndexForPages, sectionLastPage, sectionPages } from "@/lib/documentOutline";
import { normalizePageSelection, pageStatus } from "@/lib/pageSelection";
import { cx, ui } from "@/lib/uiClasses";
import { useOutlineStore } from "@/store/outlineStore";
import { useSessionStore } from "@/store/sessionStore";
import { dialogContents, tab, tabActive, tabs } from "@/styles/components/workspace/contents";
import { counter, fade, grid, iconOverride, scrollBody } from "@/styles/components/workspace/teacher/pageSelectionDialog";
import type { ExtractionState } from "@/types";
import { parsePageDialogCommand, toGuideLanguage } from "@/voice-guide/commands";
import { useGuideStep } from "@/voice-guide/useGuideStep";
import { ExtractionProgressRow } from "./ExtractionProgressRow";
import { BrainPicker } from "./BrainPicker";
import { LessonModePicker } from "./LessonModePicker";
import { PageButton } from "./PageButton";
import { TeacherPicker } from "./TeacherPicker";

interface PageSelectionDialogProps {
  pageCount: number;
  selectedPages: number[];
  callMode: boolean;
  extraction?: ExtractionState;
  onConfirm: (pages: number[]) => void;
  onCancel: () => void;
}

type PickerView = "contents" | "pages";
const PICKER_VIEWS: PickerView[] = ["contents", "pages"];

export function PageSelectionDialog({
  pageCount,
  selectedPages,
  callMode,
  extraction,
  onConfirm,
  onCancel
}: PageSelectionDialogProps) {

  const { t, i18n } = useTranslation();
  const draft = useSessionStore((s) => s.pageDialogDraft);
  const outline = useOutlineStore((s) => s.entries);
  const [chosen, setChosen] = useState<number[]>(() => normalizePageSelection(draft ?? selectedPages, pageCount));
  const [pickedView, setPickedView] = useState<PickerView | null>(null);
  const view = pickedView ?? (outline.length > 0 ? "contents" : "pages");

  useEscapeKey(onCancel);

  const selected = chosen;

  const atLimit = selected.length >= MAX_LESSON_PAGES;
  const pages = Array.from({ length: pageCount }, (_, i) => i + 1);
  const showProgress = extraction !== undefined && !extraction.done;

  const toggle = (page: number) => {
    setChosen(() => {
      if (selected.includes(page)) return selected.filter((p) => p !== page);
      if (selected.length >= MAX_LESSON_PAGES) return selected;
      return [...selected, page].sort((a, b) => a - b);
    });
  };

  const pickSection = (index: number) => setChosen(sectionPages(outline, index, pageCount));

  const pickedSection = sectionIndexForPages(outline, selected, pageCount);
  const sectionEnd = pickedSection >= 0 ? sectionLastPage(outline, pickedSection, pageCount) : 0;
  const sectionCutShort = sectionEnd > (selected[selected.length - 1] ?? 0);
  const markedEntry = pickedSection >= 0 ? pickedSection : currentEntryIndex(outline, selected[0] ?? 0);
  const showContents = view === "contents";

  const confirm = () => onConfirm(selected.length > 0 ? selected : [1]);

  const guideLanguage = toGuideLanguage(i18n.resolvedLanguage ?? i18n.language);
  useGuideStep({
    active: !callMode,
    line: "pickPages",
    onHeard: (transcripts) => {
      const command = parsePageDialogCommand(transcripts, guideLanguage, pageCount);
      if (!command) return null;
      if (command.kind === "cancel") return { then: onCancel };
      const pages = command.kind === "pages" ? command.pages : selected.length > 0 ? selected : [1];
      if (command.kind === "pages") setChosen(pages);
      return { say: "starting", then: () => onConfirm(pages) };
    }
  });

  const titleFor = (page: number, status: ReturnType<typeof pageStatus>, active: boolean) => {
    if (status === "extracting") return t("dialogs.pages.pageExtracting", { page });
    if (!active && atLimit) return t("dialogs.pages.pageAtMost", { max: MAX_LESSON_PAGES });
    if (status === "unread") return t("dialogs.pages.pageUnread", { page });
    if (status === "failed") return t("dialogs.pages.pageFailed");
    return t("dialogs.pages.pageLabel", { page });
  };

  return (
    <div className={ui.modalBackdrop} onClick={onCancel}>
      <div
        className={cx(ui.modalCard, "flex! max-h-[88dvh] flex-col gap-3! overflow-hidden")}
        role="dialog"
        aria-modal="true"
        aria-labelledby="pages-title"
        aria-describedby="pages-body"
        onClick={(event) => event.stopPropagation()}
      >
        <div className={cx(ui.modalHead, "shrink-0 gap-2.5")}>
          <div className={cx(ui.modalIcon, iconOverride)} aria-hidden>
            <BookOpen size={17} />
          </div>
          <div>
            <h3 id="pages-title" className={cx(ui.modalTitle, "text-[0.98rem]!")}>
              {t("dialogs.pages.title")}
            </h3>
            <p id="pages-body" className={cx(ui.modalBody, "text-[0.8rem]! leading-snug!")}>
              {t("dialogs.pages.body", { max: MAX_LESSON_PAGES })}
            </p>
          </div>
        </div>

        <div className={scrollBody}>
          <VoiceGuideBubble />

          {showProgress ? (
            <ExtractionProgressRow />
          ) : null}

          <div className={counter} aria-live="polite">
            <span>
              {t("dialogs.pages.selected", { count: selected.length, max: MAX_LESSON_PAGES })}
            </span>
            {selected.length > 0 ? (
              <span className="font-medium text-muted">
                {t("dialogs.pages.teaching", { pages: selected.join(", ") })}
              </span>
            ) : null}
          </div>

          {sectionCutShort ? (
            <p className="m-0 text-[0.78rem] leading-snug text-muted" role="status">
              {t("dialogs.pages.sectionLonger", { end: sectionEnd, max: MAX_LESSON_PAGES })}
            </p>
          ) : null}

          {outline.length > 0 ? (
            <div className={tabs} role="tablist" aria-label={t("dialogs.pages.pickBy")}>
              {PICKER_VIEWS.map((option) => (
                <button
                  key={option}
                  type="button"
                  role="tab"
                  aria-selected={view === option}
                  className={cx(tab, view === option && tabActive)}
                  onClick={() => setPickedView(option)}
                >
                  {t(option === "contents" ? "dialogs.pages.byContents" : "dialogs.pages.byNumbers")}
                </button>
              ))}
            </div>
          ) : null}

          {showContents ? (
            <div className={dialogContents}>
              <ContentsList
                entries={outline}
                currentIndex={markedEntry}
                onPick={pickSection}
              />
            </div>
          ) : null}

          <div className={cx("relative -mx-1 flex min-h-[96px] shrink! flex-col", showContents && "hidden")}>
            <div className={grid}>
              {pages.map((page) => {
                const status = pageStatus(page, extraction);
                const active = selected.includes(page);
                return (
                  <PageButton
                    key={page}
                    page={page}
                    status={status}
                    active={active}
                    disabled={!active && atLimit}
                    label={t("dialogs.pages.pageLabel", { page })}
                    title={titleFor(page, status, active)}
                    onToggle={toggle}
                  />
                );
              })}
            </div>

            <div className={fade} aria-hidden />
          </div>

          <TeacherPicker />

          {callMode ? null : <LessonModePicker />}

          {callMode ? null : <BrainPicker />}
        </div>

        <div className={cx(ui.modalActions, "mt-0! shrink-0")}>
          <button className={ui.button} type="button" onClick={onCancel}>
            <X size={16} aria-hidden />
            {t("common.cancel")}
          </button>
          <button
            className={cx(ui.button, ui.buttonPrimary)}
            type="button"
            onClick={confirm}
            disabled={selected.length === 0}
            autoFocus
          >
            {callMode ? <Check size={16} aria-hidden /> : <Phone size={16} aria-hidden />}
            {callMode ? t("dialogs.pages.updatePages") : t("dialogs.pages.startLesson")}
          </button>
        </div>
      </div>
    </div>
  );
}
