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

const MB = 1024 * 1024;

test("upload start sends one authenticated ping per extraction worker", async () => {
  const { calls, fetcher } = recordingFetch(async () => new Response("{}", { status: 200 }));
  await new RemoteOcrPrewarmer(config, silent, fetcher).uploadStarted(5 * MB);

  assert.equal(calls.length, 5);
  for (const call of calls) {
    assert.equal(call.url, "https://ocr.example/warmup");
    assert.equal(call.init.method, "POST");
    assert.equal((call.init.headers as Record<string, string>)["X-OCR-Token"], "secret");
    assert.deepEqual(JSON.parse(call.init.body as string), { hold_ms: 7000 });
  }
});

test("the upload-start hold grows with file size and is capped", async () => {
  const holdFor = async (size: number) => {
    const { calls, fetcher } = recordingFetch(async () => new Response("{}", { status: 200 }));
    await new RemoteOcrPrewarmer(config, silent, fetcher).uploadStarted(size);
    return JSON.parse(calls[0].init.body as string).hold_ms as number;
  };
  assert.equal(await holdFor(0), 2000);
  assert.equal(await holdFor(1 * MB), 3000);
  assert.equal(await holdFor(200 * MB), 8000);
});

test("a second upload within the interval sends nothing", async () => {
  let clock = 1_000_000;
  const { calls, fetcher } = recordingFetch(async () => new Response("{}", { status: 200 }));
  const prewarmer = new RemoteOcrPrewarmer(config, silent, fetcher, () => clock);

  await prewarmer.uploadStarted(MB);
  clock += 10_000;
  await prewarmer.uploadStarted(MB);
  assert.equal(calls.length, 5);

  clock += 30_000;
  await prewarmer.uploadStarted(MB);
  assert.equal(calls.length, 10);
});

test("failing pings never reject", async () => {
  const { calls, fetcher } = recordingFetch(async () => {
    throw new Error("connection refused");
  });
  const prewarmer = new RemoteOcrPrewarmer(config, silent, fetcher);
  await prewarmer.uploadStarted(MB);
  prewarmer.registering(3)();
  assert.equal(calls.length, 8);
});

test("upload start does not wait for instances that are still loading", async () => {
  const { fetcher } = recordingFetch(() => new Promise<Response>(() => undefined));
  const started = Date.now();
  await new RemoteOcrPrewarmer(config, silent, fetcher).uploadStarted(MB);
  assert.ok(Date.now() - started < 3_000, "returned without the pings settling");
});

test("registration pings one instance per page, up to the worker count", async () => {
  const count = (pages: number) => {
    const { calls, fetcher } = recordingFetch(async () => new Response("{}", { status: 200 }));
    new RemoteOcrPrewarmer(config, silent, fetcher).registering(pages)();
    return calls.length;
  };
  assert.equal(count(1), 1);
  assert.equal(count(3), 3);
  assert.equal(count(135), 5);
});

test("releasing cancels the registration pings", async () => {
  const signals: AbortSignal[] = [];
  const fetcher = ((_url: string, init: RequestInit) => {
    signals.push(init.signal as AbortSignal);
    return new Promise<Response>((_resolve, reject) => {
      init.signal?.addEventListener("abort", () => reject(new Error("aborted")));
    });
  }) as unknown as typeof fetch;

  const release = new RemoteOcrPrewarmer(config, silent, fetcher).registering(12);
  assert.equal(signals.length, 5);
  assert.ok(signals.every((signal) => !signal.aborted));
  release();
  assert.ok(signals.every((signal) => signal.aborted));
});
