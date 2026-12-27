import type { EnvConfig } from "@/config/env.config";
import type { Logger } from "@/domain/services/logger";
import type { OcrPrewarmer } from "@/domain/services/ocr-prewarmer";

// One round of pings at most this often, however many uploads start.
const MIN_INTERVAL_MS = 30_000;
// An instance needs about 20 s to load its models; a ping is held until then.
const PING_TIMEOUT_MS = 60_000;
// How long the caller waits for the pings to leave this process. Cloud Run
// takes CPU away once the upload-url response is sent, so requests that have
// not reached the network by then would sit until the next request arrives.
const DISPATCH_WAIT_MS = 800;
const MAX_INSTANCES = 10;

type PrewarmConfig = Pick<
  EnvConfig,
  "OCR_SERVICE_URL" | "OCR_SERVICE_TOKEN" | "PAGE_EXTRACTION_CONCURRENCY"
>;

/**
 * Pings the OCR service's /warmup once per extraction worker. Each ping is
 * held open by the instance that takes it until its models are loaded, so the
 * pings land on (and start) as many instances as extraction will use.
 */
export class RemoteOcrPrewarmer implements OcrPrewarmer {
  private lastAt = Number.NEGATIVE_INFINITY;

  constructor(
    private readonly config: PrewarmConfig,
    private readonly logger: Logger,
    private readonly fetcher: typeof fetch = fetch,
    private readonly now: () => number = Date.now
  ) { }

  async prewarm(): Promise<void> {
    const started = this.now();
    if (started - this.lastAt < MIN_INTERVAL_MS) return;
    this.lastAt = started;

    const count = Math.max(
      1,
      Math.min(MAX_INSTANCES, Math.floor(this.config.PAGE_EXTRACTION_CONCURRENCY) || 1)
    );
    const settled = Promise.all(Array.from({ length: count }, () => this.ping())).then(
      (statuses) => {
        this.logger
          .scope("ocr-prewarm")
          .info(`${count} ping(s) → ${statuses.join(",")} in ${this.now() - started}ms`);
      }
    );

    let timer: NodeJS.Timeout | undefined;
    const waited = new Promise<void>((resolve) => {
      timer = setTimeout(resolve, DISPATCH_WAIT_MS);
    });
    await Promise.race([settled, waited]);
    if (timer) clearTimeout(timer);
  }

  /** Resolves with the HTTP status, or a short reason; never rejects. */
  private async ping(): Promise<string> {
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (this.config.OCR_SERVICE_TOKEN) headers["X-OCR-Token"] = this.config.OCR_SERVICE_TOKEN;
      const response = await this.fetcher(`${this.config.OCR_SERVICE_URL}/warmup`, {
        method: "POST",
        headers,
        body: "{}",
        signal: AbortSignal.timeout(PING_TIMEOUT_MS)
      });
      await response.arrayBuffer().catch(() => undefined);
      return String(response.status);
    } catch (error) {
      return (error as Error)?.name === "TimeoutError" ? "timeout" : "error";
    }
  }
}
