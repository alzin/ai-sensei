import { useEffect, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";

export const FALLBACK_ASPECT = 1.294;
const PAGES_PER_UPDATE = 50;
const NOTICEABLE = 0.002;

interface Measured {
  pdf: PDFDocumentProxy;
  aspects: number[];
}

async function aspectOf(pdf: PDFDocumentProxy, pageNumber: number): Promise<number | null> {
  try {
    const { height, width } = (await pdf.getPage(pageNumber)).getViewport({ scale: 1 });
    return height / width;
  } catch {
    return null;
  }
}

export function usePageAspects(pdf: PDFDocumentProxy | null): number[] {
  const [measured, setMeasured] = useState<Measured | null>(null);

  useEffect(() => {
    if (!pdf) return;
    let cancelled = false;
    void (async () => {
      const typical = (await aspectOf(pdf, Math.ceil(pdf.numPages / 2))) ?? FALLBACK_ASPECT;
      if (cancelled) return;
      const aspects = new Array<number>(pdf.numPages).fill(typical);
      setMeasured({ pdf, aspects: aspects.slice() });
      let changed = false;
      for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
        const aspect = await aspectOf(pdf, pageNumber);
        if (cancelled) return;
        if (aspect !== null && Math.abs(aspect - aspects[pageNumber - 1]!) > NOTICEABLE) {
          aspects[pageNumber - 1] = aspect;
          changed = true;
        }
        if (changed && (pageNumber % PAGES_PER_UPDATE === 0 || pageNumber === pdf.numPages)) {
          setMeasured({ pdf, aspects: aspects.slice() });
          changed = false;
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [pdf]);

  return measured && measured.pdf === pdf ? measured.aspects : [];
}
