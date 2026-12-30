import { useEffect } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { headingsFromLines, type PageLine } from "@/lib/headingOutline";
import { readPdfOutline } from "@/lib/pdfOutline";
import { readPageLines } from "@/lib/pdfPageLines";
import { useOutlineStore } from "@/store/outlineStore";

const PAGES_SCANNED = 600;
const PAGES_BEFORE_GIVING_UP = 30;
const SCAN_START_DELAY_MS = 800;

async function scanLines(pdf: PDFDocumentProxy, stopped: () => boolean): Promise<PageLine[][]> {
  await new Promise((resolve) => setTimeout(resolve, SCAN_START_DELAY_MS));
  const pages: PageLine[][] = [];
  let linesSeen = 0;
  const last = Math.min(pdf.numPages, PAGES_SCANNED);
  for (let pageNumber = 1; pageNumber <= last && !stopped(); pageNumber++) {
    const lines = await readPageLines(pdf, pageNumber);
    pages.push(lines);
    linesSeen += lines.length;
    if (pageNumber === PAGES_BEFORE_GIVING_UP && linesSeen === 0) return [];
  }
  return pages;
}

export function useDocumentOutline(pdf: PDFDocumentProxy | null): void {
  useEffect(() => {
    const outline = useOutlineStore.getState();
    outline.clear();
    if (!pdf) return;
    let stopped = false;
    void (async () => {
      try {
        const fromPdf = await readPdfOutline(pdf);
        if (stopped) return;
        if (fromPdf.length > 0) {
          outline.show(fromPdf, "pdf");
          return;
        }
        const fromHeadings = headingsFromLines(await scanLines(pdf, () => stopped));
        if (!stopped) outline.show(fromHeadings, "headings");
      } catch {
        if (!stopped) outline.clear();
      }
    })();
    return () => {
      stopped = true;
      outline.clear();
    };
  }, [pdf]);
}
