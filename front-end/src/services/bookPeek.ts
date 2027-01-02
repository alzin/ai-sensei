import type { OutlineEntry } from "@/lib/documentOutline";
import { readPdfCover } from "@/lib/pdfCover";
import { readPdfOutline } from "@/lib/pdfOutline";
import { pdfjs, pdfjsWasmUrl } from "@/lib/pdfWorker";

// A peek must never turn into a full download: every byte read is paid for.
const BYTES_AT_MOST = 3 * 1024 * 1024;
const PIECE_BYTES = 64 * 1024;

export interface PeekedBook {
  cover: string | null;
  coverKnown: boolean;
  contents: OutlineEntry[];
}

class PiecesOfFile extends pdfjs.PDFDataRangeTransport {
  readonly failed: Promise<never>;
  private fail: (reason: Error) => void = () => undefined;
  private bytesAsked = 0;

  constructor(
    private readonly url: string,
    size: number,
    private readonly signal: AbortSignal
  ) {
    super(size, null);
    this.failed = new Promise((_, reject) => {
      this.fail = reject;
    });
    this.failed.catch(() => undefined);
  }

  override requestDataRange(begin: number, end: number): void {
    this.bytesAsked += end - begin;
    if (this.bytesAsked > BYTES_AT_MOST) {
      this.fail(new Error("The book is too large to look inside."));
      return;
    }
    this.read(begin, end).then(
      (piece) => this.onDataRange(begin, piece),
      (error: unknown) => this.fail(error instanceof Error ? error : new Error("The book could not be read."))
    );
  }

  private async read(begin: number, end: number): Promise<Uint8Array> {
    const response = await fetch(this.url, {
      signal: this.signal,
      headers: { Range: `bytes=${begin}-${end - 1}` }
    });
    if (response.status !== 206) {
      await response.body?.cancel();
      throw new Error("The book cannot be read in pieces.");
    }
    return new Uint8Array(await response.arrayBuffer());
  }
}

export async function peekInside(url: string, size: number, signal: AbortSignal): Promise<PeekedBook> {
  const found: PeekedBook = { cover: null, coverKnown: false, contents: [] };
  const stop = new AbortController();
  const pieces = new PiecesOfFile(url, size, AbortSignal.any([signal, stop.signal]));
  const task = pdfjs.getDocument({
    range: pieces,
    rangeChunkSize: PIECE_BYTES,
    disableAutoFetch: true,
    disableStream: true,
    wasmUrl: pdfjsWasmUrl
  });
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
