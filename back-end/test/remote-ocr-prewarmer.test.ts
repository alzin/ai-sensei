import assert from "node:assert/strict";
import { test } from "node:test";

import type { Logger } from "@/domain/services/logger";
import { RemoteOcrPrewarmer } from "@/infrastructure/services/documents/remote-ocr-prewarmer";

const silent: Logger = {
  info: () => undefined,
  warn: () => undefined,
  error: () => undefined,
  detail: () => undefined,
  preview: (text) => text,
  scope: () => silent
};

const config = {
  OCR_SERVICE_URL: "https://ocr.example",
  OCR_SERVICE_TOKEN: "secret",
  PAGE_EXTRACTION_CONCURRENCY: 5
};

function recordingFetch(respond: () => Promise<Response>) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetcher = ((url: string, init: RequestInit) => {
    calls.push({ url, init });
    return respond();
  }) as unknown as typeof fetch;
  return { calls, fetcher };
}

test("sends one authenticated ping per extraction worker", async () => {
  const { calls, fetcher } = recordingFetch(async () => new Response("{}", { status: 200 }));
  await new RemoteOcrPrewarmer(config, silent, fetcher).prewarm();

  assert.equal(calls.length, 5);
  for (const call of calls) {
    assert.equal(call.url, "https://ocr.example/warmup");
    assert.equal(call.init.method, "POST");
    assert.equal((call.init.headers as Record<string, string>)["X-OCR-Token"], "secret");
  }
});

test("a second upload within the interval sends nothing", async () => {
  let clock = 1_000_000;
  const { calls, fetcher } = recordingFetch(async () => new Response("{}", { status: 200 }));
  const prewarmer = new RemoteOcrPrewarmer(config, silent, fetcher, () => clock);

  await prewarmer.prewarm();
  clock += 10_000;
  await prewarmer.prewarm();
  assert.equal(calls.length, 5);

  clock += 30_000;
  await prewarmer.prewarm();
  assert.equal(calls.length, 10);
});

test("failing pings never reject", async () => {
  const { calls, fetcher } = recordingFetch(async () => {
    throw new Error("connection refused");
  });
  await new RemoteOcrPrewarmer(config, silent, fetcher).prewarm();
  assert.equal(calls.length, 5);
});

test("does not wait for instances that are still loading", async () => {
  const { fetcher } = recordingFetch(() => new Promise<Response>(() => undefined));
  const started = Date.now();
  await new RemoteOcrPrewarmer(config, silent, fetcher).prewarm();
  assert.ok(Date.now() - started < 3_000, "prewarm returned without the pings settling");
});
