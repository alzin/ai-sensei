import { useEffect } from "react";
import { starterContents } from "@/services/starterContents";
import { useBookshelfStore } from "@/store/bookshelfStore";
import type { DocumentSummary } from "@/types";

async function showContents(id: string, slug: string): Promise<void> {
  await useBookshelfStore.getState().recall();
  if (useBookshelfStore.getState().details[id]?.contentsKnown) return;
  const contents = await starterContents(slug);
  useBookshelfStore.getState().show(id, { contents, contentsKnown: contents.length > 0, lookedInside: true });
}

export function useStarterContents(library: DocumentSummary[]): void {
  useEffect(() => {
    library.forEach(({ id, starter }) => {
      if (starter) void showContents(id, starter.slug);
    });
  }, [library]);
}
