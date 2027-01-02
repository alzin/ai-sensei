import { memo, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { currentEntryIndex } from "@/lib/documentOutline";
import { cx } from "@/lib/uiClasses";
import { useBoardStore } from "@/store/boardStore";
import { useOutlineStore } from "@/store/outlineStore";
import { tools } from "@/styles/components/workspace/board";
import type { DocumentReference } from "@/types";
import { LessonMinutes } from "@/components/minutes/LessonMinutes";
import { BoardViewSwitch } from "@/components/workspace/board/BoardViewSwitch";
import { LessonBoard } from "@/components/workspace/board/LessonBoard";
import { ContentsButton } from "@/components/workspace/contents/ContentsButton";
import { ContentsPanel } from "@/components/workspace/contents/ContentsPanel";
import { PdfViewer } from "@/components/workspace/pdf/PdfViewer";
import type { PdfLoadProgress } from "@/hooks/pdf-viewer/usePdfDocument";

interface DocumentBoardProps {
  fileUrl: string | null;
  mimeType: string;
  activePage: number;
  highlight: DocumentReference | null;
  activeCitationKey: string | null;
  onReady?: () => void;
  onProgress?: (progress: PdfLoadProgress) => void;
}

function DocumentBoardComponent({
  fileUrl,
  mimeType,
  activePage,
  highlight,
  activeCitationKey,
  onReady,
  onProgress
}: DocumentBoardProps) {
  const { t } = useTranslation();
  const isPdf = mimeType === "application/pdf" && !!fileUrl;

  const [visiblePage, setVisiblePage] = useState(activePage);
  useEffect(() => {
    setVisiblePage(activePage);
  }, [activePage]);

  useEffect(() => {
    if (!isPdf) onReady?.();
  }, [isPdf, onReady]);

  const citations = highlight?.citations ?? [];
  const outline = useOutlineStore((s) => s.entries);
  const section = outline[currentEntryIndex(outline, visiblePage)]?.title;
  const hasDrawings = useBoardStore((s) => s.blocks.length > 0);
  const onBoard = useBoardStore((s) => s.view === "board") && hasDrawings;

  useEffect(() => () => useBoardStore.getState().clear(), []);

  return (
    <div
      className={cx(
        "relative h-full min-h-0 bg-paper",
        isPdf
          ? "overflow-hidden p-0"
          : "overflow-auto p-[clamp(12px,2vw,22px)] pb-[calc(env(safe-area-inset-bottom)+136px)]"
      )}
    >
      {isPdf && fileUrl ? (
        <div className="relative h-full w-full overflow-hidden">
          <PdfViewer
            fileUrl={fileUrl}
            page={activePage}
            citations={citations}
            focusCitationKey={activeCitationKey}
            onLoaded={() => onReady?.()}
            onProgress={onProgress}
            onVisiblePageChange={setVisiblePage}
          />
        </div>
      ) : (
        <div className="grid h-full place-items-center text-[0.9rem] text-muted">
          {t("workspace.loadingPdf")}
        </div>
      )}

      {hasDrawings ? <LessonBoard shown={onBoard} /> : null}

      <div className={tools}>
        <ContentsButton />
        <BoardViewSwitch />
        <LessonMinutes />
      </div>
      <ContentsPanel visiblePage={visiblePage} />

      <span
        dir="auto"
        hidden={onBoard}
        className="pointer-events-none absolute bottom-3 start-3 z-20 max-w-[min(72%,560px)] truncate rounded-md bg-[oklch(0.2_0.02_277/0.62)] px-2.5 py-1 text-[0.8rem] font-semibold text-white backdrop-blur-sm [-webkit-backdrop-filter:blur(4px)] max-[919px]:bottom-[calc(env(safe-area-inset-bottom)+18px)]"
        aria-live="polite"
      >
        {t("workspace.page", { page: visiblePage })}
        {section ? ` · ${section}` : null}
      </span>
    </div>
  );
}

export const DocumentBoard = memo(DocumentBoardComponent);
