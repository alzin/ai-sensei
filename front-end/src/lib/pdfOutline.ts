import type { PDFDocumentProxy } from "pdfjs-dist";
import type { OutlineEntry } from "@/lib/documentOutline";

const LEVELS_KEPT = 4;
const ENTRIES_KEPT = 2000;

type OutlineNode = NonNullable<Awaited<ReturnType<PDFDocumentProxy["getOutline"]>>>[number];

interface ResolvedNode {
  title: string;
  page: number | null;
  children: ResolvedNode[];
}

export async function readPdfOutline(pdf: PDFDocumentProxy): Promise<OutlineEntry[]> {
  const nodes = await pdf.getOutline();
  if (!nodes || nodes.length === 0) return [];
  const entries: OutlineEntry[] = [];
  collectEntries(await resolveNodes(pdf, nodes, 1), 1, pdf.numPages, entries);
  return entries.slice(0, ENTRIES_KEPT);
}

async function resolveNodes(pdf: PDFDocumentProxy, nodes: OutlineNode[], level: number): Promise<ResolvedNode[]> {
  return Promise.all(
    nodes.map(async (node) => ({
      title: node.title.replace(/\s+/g, " ").trim(),
      page: await destinationPage(pdf, node.dest).catch(() => null),
      children: level < LEVELS_KEPT ? await resolveNodes(pdf, node.items ?? [], level + 1) : []
    }))
  );
}

async function destinationPage(pdf: PDFDocumentProxy, dest: OutlineNode["dest"]): Promise<number | null> {
  const explicit = typeof dest === "string" ? await pdf.getDestination(dest) : dest;
  if (!Array.isArray(explicit) || explicit.length === 0) return null;
  const target: unknown = explicit[0];
  if (typeof target === "number") return target + 1;
  if (target && typeof target === "object") {
    return (await pdf.getPageIndex(target as Parameters<PDFDocumentProxy["getPageIndex"]>[0])) + 1;
  }
  return null;
}

function collectEntries(nodes: ResolvedNode[], level: number, pageCount: number, entries: OutlineEntry[]): void {
  for (const node of nodes) {
    const page = node.page ?? firstPage(node.children);
    if (node.title && page !== null && page >= 1 && page <= pageCount) {
      entries.push({ title: node.title, page, level });
    }
    collectEntries(node.children, level + 1, pageCount, entries);
  }
}

function firstPage(nodes: ResolvedNode[]): number | null {
  for (const node of nodes) {
    const page = node.page ?? firstPage(node.children);
    if (page !== null) return page;
  }
  return null;
}
