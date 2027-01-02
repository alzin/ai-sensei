import { AlertTriangle, FileDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { useBooks } from "@/hooks/library/useBooks";
import { usePageDrop } from "@/hooks/library/usePageDrop";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import {
  bookToContinue,
  countsByFilter,
  findInBooks,
  hasBeenHere,
  pagesFromBeginning,
  pagesFromEntry,
  sortedBooks,
  type Book,
  type ChapterHit,
  type ShelfFilter
} from "@/lib/bookshelf";
import { ACCEPTED_UPLOAD_TYPES } from "@/lib/constants";
import { cx, ui } from "@/lib/uiClasses";
import { pickUploadFile } from "@/lib/uploadValidation";
import { paths } from "@/routes/paths";
import { useBookshelfStore } from "@/store/bookshelfStore";
import { useDocumentStore } from "@/store/documentStore";
import { useGuideStore } from "@/store/guideStore";
import { useSessionStore } from "@/store/sessionStore";
import { parseLibraryCommand, toGuideLanguage } from "@/voice-guide/commands";
import { useGuideStep } from "@/voice-guide/useGuideStep";
import { bookElementId, type BookActions } from "./shelf/bookActions";
import { BookList } from "./shelf/BookList";
import { Shelves } from "./shelf/Shelves";
import { ChapterHits } from "./toolbar/ChapterHits";
import { ShelfToolbar } from "./toolbar/ShelfToolbar";
import { AddBookCard } from "./top/AddBookCard";
import { ContinueCard, FirstBookCard } from "./top/ContinueCard";

interface BookshelfViewProps {
  query: string;
  onQuery: (query: string) => void;
}

export function BookshelfView({ query, onQuery }: BookshelfViewProps) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const books = useBooks();
  const upload = useDocumentStore((s) => s.upload);
  const libraryKnown = useDocumentStore((s) => s.libraryKnown);
  const libraryLoading = useDocumentStore((s) => s.libraryLoading);
  const deletingId = useDocumentStore((s) => s.deletingId);
  const uploadError = useDocumentStore((s) => s.uploadError);
  const sessionError = useSessionStore((s) => s.error);
  const layout = useBookshelfStore((s) => s.layout);
  const sort = useBookshelfStore((s) => s.sort);

  const [filter, setFilter] = useState<ShelfFilter>("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<Book | null>(null);
  const filePicker = useRef<HTMLInputElement | null>(null);
  const onScreen = useRef(true);

  useEffect(() => {
    onScreen.current = true;
    return () => {
      onScreen.current = false;
    };
  }, []);

  useEscapeKey(() => {
    if (!confirming) setOpenId(null);
  });

  const startLesson = (documentId: string, pages: number[] = []) => {
    useSessionStore.getState().askToStart(documentId, pages);
    navigate(paths.document(documentId));
  };

  const startBook = (book: Book, pages?: number[]) =>
    startLesson(book.id, pages ?? (book.status === "finished" ? pagesFromBeginning(book) : []));

  const showOnShelf = (id: string) => {
    onQuery("");
    setFilter("all");
    setOpenId(id);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => document.getElementById(bookElementId(id))?.scrollIntoView({ block: "center" }))
    );
  };

  const addBook = async (files: File[]) => {
    const documents = useDocumentStore.getState();
    const picked = pickUploadFile(files);
    if (!picked.file) {
      if (picked.reason) documents.setUploadError(t("upload.errorType"));
      return;
    }
    const documentId = await documents.uploadFile(picked.file);
    if (!documentId || !onScreen.current) return;
    if (useGuideStore.getState().enabled) startLesson(documentId);
    else showOnShelf(documentId);
  };

  const fileOverPage = usePageDrop((files) => {
    void addBook(Array.from(files));
  });

  const guideLanguage = toGuideLanguage(i18n.resolvedLanguage ?? i18n.language);
  const current = bookToContinue(books);
  useGuideStep({
    active: !upload && libraryKnown && !libraryLoading,
    line: hasBeenHere(books) ? "libraryReturning" : "libraryEmpty",
    onHeard: (transcripts) => {
      const command = parseLibraryCommand(transcripts, guideLanguage, books);
      if (!command) return null;
      const wanted = command.kind === "open" ? books.find((book) => book.id === command.documentId) : current;
      if (command.kind === "upload" || !wanted) return { say: "tapUpload" };
      return { then: () => startBook(wanted) };
    }
  });

  const loading = !libraryKnown && books.length === 0;
  const found = findInBooks(books, query);
  const searching = query.trim().length > 0;
  const shown = sortedBooks(found.books, sort).filter((book) => filter === "all" || book.status === filter);
  const waiting = filter === "all" && !searching ? upload : null;
  const error = uploadError ?? sessionError;

  const farewell = confirming?.starter ? "dialogs.removeStarter" : "dialogs.delete";

  const actions: BookActions = {
    openId: shown.some((book) => book.id === openId) ? openId : null,
    deletingId,
    onToggle: (book) => setOpenId((now) => (now === book.id ? null : book.id)),
    onStart: startBook,
    onDelete: setConfirming
  };

  const openHit = (hit: ChapterHit) => {
    const book = books.find(({ id }) => id === hit.bookId);
    if (book) startBook(book, pagesFromEntry(book, hit.entry));
  };

  return (
    <main className="scrollbar-doc min-h-0 flex-1 overflow-y-auto overflow-x-hidden scroll-smooth bg-paper">
      <div className="mx-auto max-w-[1560px] px-[clamp(16px,4vw,56px)] pb-6 pt-[clamp(14px,1.4vw,20px)]">
        {loading ? <div className="h-[240px] animate-pulse rounded-[28px] bg-panel" aria-hidden /> : null}
        {searching || loading ? null : (
          <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_280px] xl:gap-6">
            {current ? (
              <ContinueCard
                book={current}
                onStart={() => startBook(current)}
                onShowChapters={() => showOnShelf(current.id)}
              />
            ) : (
              <FirstBookCard />
            )}
            <AddBookCard adding={upload?.title ?? null} onChoose={() => filePicker.current?.click()} />
          </div>
        )}

        {error ? (
          <p
            role="alert"
            className={cx(ui.errorText, "mb-0 mt-4 flex items-center gap-2 rounded-2xl border-2 border-danger bg-paper-strong px-4 py-3")}
          >
            <AlertTriangle size={18} className="flex-none" aria-hidden /> {error}
          </p>
        ) : null}

        <ChapterHits hits={found.chapters} onPick={openHit} />
        {books.length > 0 || upload ? (
          <ShelfToolbar counts={countsByFilter(found.books)} filter={filter} onFilter={setFilter} />
        ) : (
          <div className="h-10" />
        )}

        {shown.length === 0 && books.length > 0 && !waiting ? (
          <p className="m-0 mb-5 text-[1rem] text-muted" role="status">
            {searching
              ? t("shelf.noMatch", { query: query.trim() })
              : t(`shelf.none.${filter as Exclude<ShelfFilter, "all">}`)}
          </p>
        ) : layout === "list" && !loading && (shown.length > 0 || waiting) ? (
          <BookList books={shown} upload={waiting} actions={actions} />
        ) : (
          <Shelves books={shown} upload={waiting} loading={loading} actions={actions} />
        )}
      </div>

      <input
        ref={filePicker}
        type="file"
        className="hidden"
        accept={ACCEPTED_UPLOAD_TYPES}
        aria-label={t("shelf.add")}
        onChange={(event) => {
          void addBook(Array.from(event.target.files ?? []));
          event.target.value = "";
        }}
      />

      {fileOverPage ? (
        <div className="pointer-events-none fixed inset-0 z-[80] grid animate-modal-fade place-items-center bg-accent-ink/70 p-6">
          <p className="m-0 grid animate-drop-in justify-items-center gap-4 rounded-[28px] border-2 border-night bg-paper-strong px-10 py-8 font-display text-[1.4rem] font-black text-night">
            <FileDown size={44} className="animate-drop-bob text-accent" aria-hidden />
            {t("shelf.letGo")}
          </p>
        </div>
      ) : null}

      <ConfirmDialog
        open={confirming !== null}
        title={t(`${farewell}.title`)}
        body={t(`${farewell}.body`, { name: confirming?.title ?? "" })}
        confirmLabel={t(`${farewell}.confirm`)}
        cancelLabel={t("common.cancel")}
        tone="delete"
        onCancel={() => setConfirming(null)}
        onConfirm={() => {
          if (confirming) void useDocumentStore.getState().deleteDocument(confirming.id);
          setConfirming(null);
        }}
      />
    </main>
  );
}
