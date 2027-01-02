import { useEffect } from "react";
import { peekInside } from "@/services/bookPeek";
import { fetchDocument } from "@/services/documentsApi";
import { useBookshelfStore } from "@/store/bookshelfStore";
import type { DocumentSummary } from "@/types";

const BOOKS_A_VISIT = 12;

async function lookInside(id: string, signal: AbortSignal): Promise<void> {
  const { remember } = useBookshelfStore.getState();
  try {
    const { document, fileUrl } = await fetchDocument(id);
    if (!fileUrl || !document.fileSize || signal.aborted) return;
    const { cover, coverKnown, contents } = await peekInside(fileUrl, document.fileSize, signal);
    remember(id, {
      lookedInside: true,
      ...(coverKnown ? { cover, coverKnown } : null),
      ...(contents.length > 0 ? { contents, contentsKnown: true } : null)
    });
  } catch {
    if (!signal.aborted) remember(id, { lookedInside: true });
  }
}

export function useLooksInside(library: DocumentSummary[]): void {
  const ids = library
    .filter((doc) => !doc.starter)
    .map((doc) => doc.id)
    .join(" ");

  useEffect(() => {
    if (!ids) return;
    const controller = new AbortController();
    const { signal } = controller;
    void (async () => {
      await useBookshelfStore.getState().recall();
      const unseen = ids.split(" ").filter((id) => {
        const known = useBookshelfStore.getState().details[id];
        return !known?.lookedInside && !(known?.coverKnown && known.contentsKnown);
      });
      for (const id of unseen.slice(0, BOOKS_A_VISIT)) {
        if (signal.aborted) return;
        await lookInside(id, signal);
      }
    })();
    return () => controller.abort();
  }, [ids]);
}
