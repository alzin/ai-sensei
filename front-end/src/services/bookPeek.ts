import type { OutlineEntry } from "@/lib/documentOutline";
import { readPdfCover } from "@/lib/pdfCover";
import { readPdfOutline } from "@/lib/pdfOutline";
import { openPieces, PiecesOfFile } from "@/lib/pdfPieces";

// A peek must never turn into a full download: every byte read is paid for.
const BYTES_AT_MOST = 3 * 1024 * 1024;
const PIECE_BYTES = 64 * 1024;

export interface PeekedBook {
  cover: string | null;
  coverKnown: boolean;
  contents: OutlineEntry[];
}

export async function peekInside(url: string, size: number, signal: AbortSignal): Promise<PeekedBook> {
  const found: PeekedBook = { cover: null, coverKnown: false, contents: [] };
  const stop = new AbortController();
  const pieces = new PiecesOfFile({
    url,
    size,
    signal: AbortSignal.any([signal, stop.signal]),
    bytesAtMost: BYTES_AT_MOST
  });
  const task = openPieces(pieces, PIECE_BYTES);
  const orFail = <T>(work: Promise<T>): Promise<T> => Promise.race([work, pieces.failed]);
  try {
    const pdf = await orFail(task.promise);
    found.contents = await orFail(readPdfOutline(pdf));
    found.cover = await orFail(readPdfCover(pdf));
    found.coverKnown = true;
  } catch (error) {
    if (signal.aborted) throw error;
  } finally {
    stop.abort();
    void task.destroy();
  }
  return found;
}
