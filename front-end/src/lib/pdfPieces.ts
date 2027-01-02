import { pdfjs, pdfjsWasmUrl } from "@/lib/pdfWorker";

const LONGEST_WAIT_MS = 15_000;

interface PiecesOfFileOptions {
  url: string;
  size: number;
  signal: AbortSignal;
  bytesAtMost?: number;
  freshUrl?: () => Promise<string | null>;
}

class WholeFileSent extends Error {}

export class PiecesOfFile extends pdfjs.PDFDataRangeTransport {
  readonly failed: Promise<never>;
  keepTrying = false;
  private fail: (reason: Error) => void = () => undefined;
  private bytesAsked = 0;
  private url: string;

  constructor(private readonly options: PiecesOfFileOptions) {
    super(options.size, null);
    this.url = options.url;
    this.failed = new Promise((_, reject) => {
      this.fail = reject;
    });
    this.failed.catch(() => undefined);
  }

  override requestDataRange(begin: number, end: number): void {
    this.bytesAsked += end - begin;
    if (this.bytesAsked > (this.options.bytesAtMost ?? Infinity)) {
      this.fail(new Error("The book is too large to look inside."));
      return;
    }
    this.readPatiently(begin, end).then(
      (piece) => this.onDataRange(begin, piece),
      (error: unknown) => this.fail(error instanceof Error ? error : new Error("The book could not be read."))
    );
  }

  private async readPatiently(begin: number, end: number): Promise<Uint8Array> {
    for (let attempt = 1; ; attempt++) {
      try {
        return await this.read(begin, end);
      } catch (error) {
        if (!this.keepTrying || this.options.signal.aborted || error instanceof WholeFileSent) throw error;
        await new Promise((resolve) => setTimeout(resolve, Math.min(LONGEST_WAIT_MS, 500 * 2 ** (attempt - 1))));
        this.url = (await this.options.freshUrl?.().catch(() => null)) ?? this.url;
      }
    }
  }

  private async read(begin: number, end: number): Promise<Uint8Array> {
    const response = await fetch(this.url, {
      signal: this.options.signal,
      headers: { Range: `bytes=${begin}-${end - 1}` }
    });
    if (response.status !== 206) {
      await response.body?.cancel();
      if (response.ok) throw new WholeFileSent("The book cannot be read in pieces.");
      throw new Error(`The book could not be read (${response.status}).`);
    }
    return new Uint8Array(await response.arrayBuffer());
  }
}

export function openPieces(range: PiecesOfFile, pieceBytes: number): ReturnType<typeof pdfjs.getDocument> {
  return pdfjs.getDocument({
    range,
    rangeChunkSize: pieceBytes,
    disableAutoFetch: true,
    disableStream: true,
    wasmUrl: pdfjsWasmUrl
  });
}
