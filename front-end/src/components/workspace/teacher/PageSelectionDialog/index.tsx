import { BookOpen, Check, History, Phone, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { VoiceGuideBubble } from "@/components/guide/VoiceGuideBubble";
import { StartMinutes } from "@/components/minutes/StartMinutes";
import { ContentsList } from "@/components/workspace/contents/ContentsList";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { currentEntryIndex, sectionIndexForPages } from "@/lib/documentOutline";
import {
  chapterIndexes,
  firstChapterToTeach,
  partFrom,
  placeAt,
  placeOfEntry,
  type LessonPlace,
  type LessonRoute
} from "@/lib/lessonRoute";
import { cx, ui } from "@/lib/uiClasses";
import { useDocumentStore } from "@/store/documentStore";
import { describeOpenBook } from "@/store/lessonPlace";
import { useOutlineStore } from "@/store/outlineStore";
import { useSessionStore } from "@/store/sessionStore";
import { dialogContents } from "@/styles/components/workspace/contents";
import {
  counter,
  iconOverride,
  pageField,
  pageRow,
  quietNote,
  scrollBody,
  sectionLabel,
  teacherCard,
  teacherCardActive,
  teacherCardIdle
} from "@/styles/components/workspace/teacher/pageSelectionDialog";
import type { ExtractionState } from "@/types";
import { parsePageDialogCommand, toGuideLanguage, type PageDialogCommand } from "@/voice-guide/commands";
import { useGuideStep } from "@/voice-guide/useGuideStep";
import { BrainPicker } from "./BrainPicker";
import { ExtractionProgressRow } from "./ExtractionProgressRow";
import { LessonModePicker } from "./LessonModePicker";
import { TeacherPicker } from "./TeacherPicker";

interface PageSelectionDialogProps {
  pageCount: number;
  selectedPages: number[];
  callMode: boolean;
  extraction?: ExtractionState;
  onConfirm: (pages: number[], route: LessonRoute) => void;
  onCancel: () => void;
}

type Start = { from: "contents"; entry: number } | { from: "bookmark" | "page"; page: number };

const START_PAGE_FIELD_ID = "lesson-start-page";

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
  const contentsLookedFor = useOutlineStore((s) => s.source !== null);
  const bookmark = useSessionStore((s) => {
    const documentId = useDocumentStore.getState().loadedDocument?.document.id;
    return documentId ? (s.lessonBookmarks[documentId] ?? 0) : 0;
  });
  const canContinue = bookmark > 0 && !callMode;
  const chapters = chapterIndexes(outline);

  const suggestedStart = (): Start => {
    if (draft && draft.length > 0) {
      const entry = sectionIndexForPages(outline, draft, pageCount);
      return entry >= 0 ? { from: "contents", entry } : { from: "page", page: draft[0]! };
    }
    if (canContinue) return { from: "bookmark", page: bookmark };
    if (!callMode && chapters.length > 0) return { from: "contents", entry: firstChapterToTeach(outline) };
    return { from: "page", page: selectedPages[0] ?? 1 };
  };

  const placeOf = (start: Start): LessonPlace =>
    start.from === "contents" && outline[start.entry]
      ? placeOfEntry(outline, start.entry, pageCount)
      : placeAt(outline, start.from === "contents" ? 1 : start.page, pageCount);

  const [chosen, setChosen] = useState<Start | null>(null);
  const [typedPage, setTypedPage] = useState<string | null>(null);
  const start = chosen ?? suggestedStart();
  const place = placeOf(start);
  const markedEntry = start.from === "contents" ? start.entry : currentEntryIndex(outline, place.page);
  const showProgress = extraction !== undefined && !extraction.done;

  useEscapeKey(onCancel);

  useEffect(() => {
    if (contentsLookedFor) describeOpenBook();
  }, [contentsLookedFor, outline.length]);

  const choose = (next: Start) => {
    setChosen(next);
    setTypedPage(null);
  };

  const typePage = (text: string) => {
    setTypedPage(text);
    const page = Number(text);
    if (Number.isInteger(page) && page >= 1 && page <= pageCount) setChosen({ from: "page", page });
  };

  const confirm = (chosen: Start) => {
    const { route, page } = placeOf(chosen);
    onConfirm(partFrom(route, page), route);
  };

  const spokenStart = (command: Exclude<PageDialogCommand, { kind: "cancel" }>): Start => {
    if (command.kind === "pages") return { from: "page", page: command.pages[0]! };
    if (command.kind === "chapter") return { from: "contents", entry: chapters[command.index]! };
    if (command.kind === "continue" && canContinue) return { from: "bookmark", page: bookmark };
    return start;
  };

  const guideLanguage = toGuideLanguage(i18n.resolvedLanguage ?? i18n.language);
  useGuideStep({
    active: !callMode,
    line: "pickPages",
    onHeard: (transcripts) => {
      const titles = chapters.map((index) => outline[index]!.title);
      const command = parsePageDialogCommand(transcripts, guideLanguage, pageCount, titles);
      if (!command) return null;
      if (command.kind === "cancel") return { then: onCancel };
      const heard = spokenStart(command);
      choose(heard);
      return { say: "starting", then: () => confirm(heard) };
    }
  });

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
              {t("dialogs.pages.body")}
            </p>
          </div>
        </div>

        <div className={scrollBody}>
          <VoiceGuideBubble />

          {showProgress ? <ExtractionProgressRow /> : null}

          {canContinue ? (
            <button
              type="button"
              aria-pressed={start.from === "bookmark"}
              onClick={() => choose({ from: "bookmark", page: bookmark })}
              className={cx(teacherCard, "ps-3", start.from === "bookmark" ? teacherCardActive : teacherCardIdle)}
            >
              <History size={18} className="shrink-0" aria-hidden />
              <span className="flex min-w-0 flex-col text-start">
                <span className="text-[0.88rem] font-extrabold leading-tight">
                  {t("dialogs.pages.continueFrom", { page: bookmark })}
                </span>
                <span className="text-[0.72rem] font-medium leading-tight opacity-80">
                  {t("dialogs.pages.continueHint")}
                </span>
              </span>
              {start.from === "bookmark" ? <Check size={14} className="absolute end-1.5 top-1.5" aria-hidden /> : null}
            </button>
          ) : null}

          {outline.length > 0 ? (
            <div className="flex flex-col gap-1.5">
              <span className={sectionLabel}>{t("dialogs.pages.chapters")}</span>
              <div className={dialogContents}>
                <ContentsList
                  entries={outline}
                  currentIndex={markedEntry}
                  onPick={(entry) => choose({ from: "contents", entry })}
                />
              </div>
            </div>
          ) : (
            <p className={quietNote} role="status">
              {t(contentsLookedFor ? "dialogs.pages.noContents" : "dialogs.pages.findingChapters")}
            </p>
          )}

          <div className={pageRow}>
            <label htmlFor={START_PAGE_FIELD_ID}>
              {t(outline.length > 0 ? "dialogs.pages.orStartOnPage" : "dialogs.pages.startOnPage")}
            </label>
            <input
              id={START_PAGE_FIELD_ID}
              className={pageField}
              type="number"
              inputMode="numeric"
              min={1}
              max={pageCount}
              value={typedPage ?? String(place.page)}
              onChange={(event) => typePage(event.target.value)}
            />
            <span className="font-medium text-muted">{t("dialogs.pages.ofPages", { count: pageCount })}</span>
          </div>

          {outline.length > 0 ? (
            <div className={counter} aria-live="polite">
              <span>{t("dialogs.pages.startsAt", { page: place.page })}</span>
              {place.route.title ? (
                <span className="min-w-0 truncate ps-3 font-medium text-muted">{place.route.title}</span>
              ) : null}
            </div>
          ) : null}

          <TeacherPicker />

          <StartMinutes />

          {callMode ? null : <LessonModePicker />}

          {callMode ? null : <BrainPicker />}
        </div>

        <div className={cx(ui.modalActions, "mt-0! shrink-0")}>
          <button className={ui.button} type="button" onClick={onCancel}>
            <X size={16} aria-hidden />
            {t("common.cancel")}
          </button>
          <button className={cx(ui.button, ui.buttonPrimary)} type="button" onClick={() => confirm(start)} autoFocus>
            {callMode ? <Check size={16} aria-hidden /> : <Phone size={16} aria-hidden />}
            {callMode ? t("dialogs.pages.updatePages") : t("dialogs.pages.startLesson")}
          </button>
        </div>
      </div>
    </div>
  );
}
