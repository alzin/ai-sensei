import type { PDFDocumentProxy } from "pdfjs-dist";
import { isPlainPage } from "@/lib/coverDesign";

const COVER_WIDTH_PX = 400;
const COVER_TALLEST = 1.6;
const SAMPLE_PX = 48;
const COVER_QUALITY = 0.82;

export async function readPdfCover(pdf: PDFDocumentProxy): Promise<string | null> {
  const page = await pdf.getPage(1);
  const natural = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: COVER_WIDTH_PX / natural.width });
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(Math.min(viewport.height, viewport.width * COVER_TALLEST));
  await page.render({ canvas, viewport, background: "#ffffff" }).promise;
  return pageIsPlain(canvas) ? null : canvas.toDataURL("image/webp", COVER_QUALITY);
}

function pageIsPlain(canvas: HTMLCanvasElement): boolean {
  const sample = document.createElement("canvas");
  sample.width = SAMPLE_PX;
  sample.height = SAMPLE_PX;
  const context = sample.getContext("2d", { willReadFrequently: true });
  if (!context) return true;
  context.drawImage(canvas, 0, 0, SAMPLE_PX, SAMPLE_PX);
  return isPlainPage(context.getImageData(0, 0, SAMPLE_PX, SAMPLE_PX).data);
}
