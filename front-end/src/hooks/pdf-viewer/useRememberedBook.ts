import { useEffect } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { readPdfCover } from "@/lib/pdfCover";
import { useBookshelfStore } from "@/store/bookshelfStore";
import { useDocumentStore } from "@/store/documentStore";
import { useOutlineStore } from "@/store/outlineStore";

const COVER_DELAY_MS = 2500;

export function useRememberedBook(pdf: PDFDocumentProxy | null): void {
  const documentId = useDocumentStore((s) => s.loadedDocument?.document.id);
  const isStarter = useDocumentStore((s) => Boolean(s.loadedDocument?.document.starter));
  const contentsFrom = useOutlineStore((s) => s.source);

  useEffect(() => {
    if (documentId) useBookshelfStore.getState().remember(documentId, { openedAt: Date.now() });
  }, [documentId]);

  useEffect(() => {
    if (!pdf || !documentId || isStarter || !contentsFrom) return;
    useBookshelfStore
      .getState()
      .remember(documentId, { contents: useOutlineStore.getState().entries, contentsKnown: true });
  }, [pdf, documentId, isStarter, contentsFrom]);

  useEffect(() => {
    if (!pdf || !documentId || isStarter) return;
    const timer = window.setTimeout(() => {
      const shelf = useBookshelfStore.getState();
      if (shelf.details[documentId]?.coverKnown) return;
      readPdfCover(pdf).then(
        (cover) => shelf.remember(documentId, { cover, coverKnown: true }),
        () => undefined
      );
    }, COVER_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [pdf, documentId, isStarter]);
}
