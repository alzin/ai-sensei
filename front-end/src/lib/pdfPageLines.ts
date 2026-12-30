import type { PDFDocumentProxy } from "pdfjs-dist";
import type { PageLine } from "@/lib/headingOutline";

const SAME_LINE_SHARE = 0.4;

interface OpenLine {
  text: string;
  baseline: number;
  height: number;
  sizeSum: number;
  characters: number;
}

export async function readPageLines(pdf: PDFDocumentProxy, pageNumber: number): Promise<PageLine[]> {
  const page = await pdf.getPage(pageNumber);
  const content = await page.getTextContent();
  const lines: OpenLine[] = [];
  for (const item of content.items) {
    if (!("str" in item) || item.str.length === 0) continue;
    const height = item.height || Math.abs(Number(item.transform[3]));
    const baseline = Number(item.transform[5]);
    const inked = item.str.trim().length;
    const last = lines[lines.length - 1];
    if (last && Math.abs(last.baseline - baseline) <= Math.max(last.height, height) * SAME_LINE_SHARE) {
      last.text += item.str;
      last.sizeSum += height * inked;
      last.characters += inked;
      continue;
    }
    lines.push({ text: item.str, baseline, height, sizeSum: height * inked, characters: inked });
  }
  return lines
    .filter((line) => line.characters > 0)
    .map((line) => ({ text: line.text.replace(/\s+/g, " ").trim(), size: line.sizeSum / line.characters }));
}
