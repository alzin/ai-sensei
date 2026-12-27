import type { EnvConfig } from "@/config/env.config";
import type { Logger } from "@/domain/services/logger";
import type { OcrPrewarmer } from "@/domain/services/ocr-prewarmer";

// An upload-start round at most this often, however many uploads start.
const MIN_INTERVAL_MS = 30_000;
// How long the caller waits for the pings to leave this process. Cloud Run
// takes CPU away once the upload-url response is sent, so requests that have
// not reached the network by then would sit until the next request arrives.
const DISPATCH_WAIT_MS = 800;
// An OCR instance serves one request at a time, so a ping that is still held
// when extraction starts makes page requests queue behind it. The upload-start
// hold therefore stays under the time the browser needs to send the file.
const UPLOAD_HOLD_BASE_MS = 2_000;
const UPLOAD_HOLD_PER_MB_MS = 1_000;
const UPLOAD_HOLD_MAX_MS = 8_000;
// Registration cancels its pings itself; this only bounds a stuck one.
const REGISTER_HOLD_MS = 30_000;
const MAX_INSTANCES = 10;

type PrewarmConfig = Pick<
  EnvConfig,
  "OCR_SERVICE_URL" | "OCR_SERVICE_TOKEN" | "PAGE_EXTRACTION_CONCURRENCY"
>;

/**
 * Pings the OCR service's /warmup. Each ping is held by the instance that
 * takes it while its models load, so N pings land on (and start) N instances.
 */
export class RemoteOcrPrewarmer implements OcrPrewarmer {
  private lastUploadRound = Number.NEGATIVE_INFINITY;

  constructor(
    private readonly config: PrewarmConfig,
    private readonly logger: Logger,
    private readonly fetcher: typeof fetch = fetch,
    private readonly now: () => number = Date.now
  ) { }

  async uploadStarted(sizeBytes: number): Promise<void> {
    const started = this.now();
    if (started - this.lastUploadRound < MIN_INTERVAL_MS) return;
    this.lastUploadRound = started;

    const megabytes = Math.max(0, sizeBytes) / (1024 * 1024);
    const holdMs = Math.round(
      Math.min(UPLOAD_HOLD_MAX_MS, UPLOAD_HOLD_BASE_MS + megabytes * UPLOAD_HOLD_PER_MB_MS)
    );
    const settled = this.round("upload", this.workers(), holdMs);

    let timer: NodeJS.Timeout | undefined;
    const waited = new Promise<void>((resolve) => {
      timer = setTimeout(resolve, DISPATCH_WAIT_MS);
    });
    await Promise.race([settled, waited]);
    if (timer) clearTimeout(timer);
  }

  registering(pageCount: number): () => void {
    const instances = Math.max(1, Math.min(this.workers(), Math.floor(pageCount) || 1));
    const controller = new AbortController();
    void this.round("register", instances, REGISTER_HOLD_MS, controller.signal);
    return () => controller.abort();
  }

  private workers(): number {
    return Math.max(
      1,
      Math.min(MAX_INSTANCES, Math.floor(this.config.PAGE_EXTRACTION_CONCURRENCY) || 1)
    );
  }

  private async round(
    stage: string,
    instances: number,
    holdMs: number,
    signal?: AbortSignal
  ): Promise<void> {
    const started = this.now();
    const statuses = await Promise.all(
      Array.from({ length: instances }, () => this.ping(holdMs, signal))
    );
    this.logger
      .scope("ocr-prewarm")
      .info(
        `${stage} · ${instances} ping(s) held up to ${holdMs}ms → ` +
        `${statuses.join(",")} in ${this.now() - started}ms`
      );
  }

  /** Resolves with the HTTP status, or a short reason; never rejects. */
  private async ping(holdMs: number, signal?: AbortSignal): Promise<string> {
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (this.config.OCR_SERVICE_TOKEN) headers["X-OCR-Token"] = this.config.OCR_SERVICE_TOKEN;
      const timeout = AbortSignal.timeout(holdMs + 10_000);
      const response = await this.fetcher(`${this.config.OCR_SERVICE_URL}/warmup`, {
        method: "POST",
        headers,
        body: JSON.stringify({ hold_ms: holdMs }),
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout
      });
      await response.arrayBuffer().catch(() => undefined);
      return String(response.status);
    } catch (error) {
      if (signal?.aborted) return "released";
      return (error as Error)?.name === "TimeoutError" ? "timeout" : "error";
    }
  }
}
