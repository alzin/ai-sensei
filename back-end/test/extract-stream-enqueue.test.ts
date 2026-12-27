import assert from "node:assert/strict";
import { test } from "node:test";

import type { DocumentPagesStore } from "@/application/services/document-pages-store";
import { ExtractionLease } from "@/application/services/extraction-lease";
import type { PageExtractionDriver } from "@/application/services/page-extraction-driver";
import type { PageExtractionWatcher } from "@/application/services/page-extraction-watcher";
import { ExtractDocumentPagesUseCase } from "@/application/use-cases/documents/extract-document-pages.use-case";
import type { DocumentRecord } from "@/domain/entities/document";
import { PreconditionFailedError } from "@/domain/errors/app-error";
import type { DocumentRepository } from "@/domain/repositories/document-repository";
import type { ExtractionJob, ExtractionQueue } from "@/domain/services/extraction-queue";
import type { RetrievedFile, StoredFileInput } from "@/domain/services/file-storage";
import type { Logger } from "@/domain/services/logger";
import type { StateStore } from "@/domain/services/state-store";

const silent: Logger = {
  info: () => undefined,
  warn: () => undefined,
  error: () => undefined,
  detail: () => undefined,
  preview: (text) => text,
  scope: () => silent
};

function memoryStore(): StateStore {
  const rows = new Map<string, { body: Buffer; version: number }>();
  return {
    async get(key: string): Promise<RetrievedFile | null> {
      const row = rows.get(key);
      return row ? { body: row.body, contentType: "x", eTag: String(row.version) } : null;
    },
    async put(input: StoredFileInput): Promise<void> {
      const row = rows.get(input.key);
      if (input.ifNoneMatch === "*" && row) throw new PreconditionFailedError("exists");
      if (input.ifMatch && String(row?.version) !== input.ifMatch) {
        throw new PreconditionFailedError("stale");
      }
      rows.set(input.key, { body: input.body, version: (row?.version ?? 0) + 1 });
    },
    async delete(key: string): Promise<void> {
      rows.delete(key);
    }
  };
}

function setup(uploadedSecondsAgo: number) {
  const lease = new ExtractionLease(memoryStore(), silent, 60);
  const queued: ExtractionJob[] = [];
  const queue: ExtractionQueue = {
    enqueue: async (job) => {
      queued.push(job);
    }
  };
  const record = {
    id: "doc",
    userId: "user",
    storagePath: "user/doc/original.pdf",
    pageCount: 3,
    createdAt: new Date(Date.now() - uploadedSecondsAgo * 1000).toISOString()
  } as DocumentRecord;
  const repository = { findById: async () => record } as unknown as DocumentRepository;
  const pagesStore = { read: async () => null } as unknown as DocumentPagesStore;
  const watcher = { follow: async () => undefined } as unknown as PageExtractionWatcher;
  const driver = { nextBatch: () => [] } as unknown as PageExtractionDriver;
  const useCase = new ExtractDocumentPagesUseCase(
    repository,
    pagesStore,
    lease,
    queue,
    watcher,
    driver,
    silent,
    3
  );
  const open = async (): Promise<void> => {
    const events = await useCase.execute(
      { userId: "user", documentId: "doc" },
      new AbortController().signal
    );
    for await (const _ of events) void _;
  };
  return { lease, queued, open };
}

test("opening an idle, older document queues exactly one extraction job", async () => {
  const { queued, open } = setup(3600);
  await open();
  assert.equal(queued.length, 1);
});

test("opening a document while a worker holds the lease queues nothing", async () => {
  const { lease, queued, open } = setup(3600);
  const handle = await lease.acquire("user", "doc", "worker-1");
  assert.ok(handle);
  assert.equal(await lease.isHeld("user", "doc"), true);
  assert.deepEqual(await lease.activePages("user", "doc"), [], "no page reported yet");

  await open();
  assert.equal(queued.length, 0);

  await handle.release();
  assert.equal(await lease.isHeld("user", "doc"), false);
  await open();
  assert.equal(queued.length, 1, "once the worker is gone the stream may queue again");
});

test("opening a document seconds after upload relies on the job the upload queued", async () => {
  const { queued, open } = setup(2);
  await open();
  assert.equal(queued.length, 0);
});
