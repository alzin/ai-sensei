import type { DocumentPage } from "@/domain/entities/document";

export function buildLessonMaterial(
  pages: ReadonlyArray<DocumentPage>,
  selectedPages: ReadonlyArray<number>
): string {
  if (selectedPages.length === 0) return "";
  const ordered = [...selectedPages].sort((a, b) => a - b);
  const byNumber = new Map(pages.map((page) => [page.pageNumber, page]));
  const sections = ordered
    .map((pageNumber) => {
      const page = byNumber.get(pageNumber);
      if (!page) return "";
      return `===== PAGE ${pageNumber} =====\n${page.text}`;
    })
    .filter(Boolean);
  if (sections.length === 0) return "";
  return (
    "LESSON MATERIAL — the full text of the pages the student chose to study " +
    "this lesson, in teaching order. Teach the lesson from these pages, " +
    "page by page, one idea at a time.\n\n" +
    sections.join("\n\n")
  );
}
