import { useEffect } from "react";
import { starterContents } from "@/services/starterContents";
import { useBookshelfStore } from "@/store/bookshelfStore";
import type { DocumentSummary } from "@/types";

export function useStarterContents(library: DocumentSummary[]): void {
  useEffect(() => {
    library.forEach(({ id, starter }) => {
      if (!starter || useBookshelfStore.getState().details[id]?.contentsKnown) return;
      void starterContents(starter.slug).then((contents) =>
        useBookshelfStore.getState().show(id, { contents, contentsKnown: contents.length > 0, lookedInside: true })
      );
    });
  }, [library]);
}
