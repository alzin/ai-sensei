import assert from "node:assert/strict";
import { test } from "node:test";

import type { DocumentPagesStore } from "@/application/services/document-pages-store";
import type { ExtractionLease } from "@/application/services/extraction-lease";
import type { PageExtractionDriver } from "@/application/services/page-extraction-driver";
import { CompressStoredPdfUseCase } from "@/application/use-cases/documents/compress-stored-pdf.use-case";
import { RegisterUploadUseCase } from "@/application/use-cases/documents/register-upload.use-case";
import { RunExtractionJobUseCase } from "@/application/use-cases/documents/run-extraction-job.use-case";
import type { DocumentRecord } from "@/domain/entities/document";
import type { DocumentPagesFile } from "@/domain/entities/document-pages";
import { FileNaming } from "@/domain/logic/file-naming";
import { UploadValidator } from "@/domain/logic/upload-validator";
import type { DocumentRepository } from "@/domain/repositories/document-repository";
import type { EnqueueOptions, ExtractionJob, ExtractionQueue } from "@/domain/services/extraction-queue";
import type { FileStorage, StoredFileFromDisk } from "@/domain/services/file-storage";
import type { Logger } from "@/domain/services/logger";
import type { PdfCompressionResult, PdfCompressor } from "@/domain/services/pdf-compressor";

const silent: Logger = {
  info: () => undefined,
  warn: () => undefined,
  error: () => undefined,
  detail: () => undefined,
  preview: (text) => text,
  scope: () => silent
};

const KEY = "user-1/doc-1/book.pdf";

function record(): DocumentRecord {
  return {
    id: "doc-1",
    userId: "user-1",
    title: "book",
    fileName: "book.pdf",
    mimeType: "application/pdf",
    fileType: "pdf",
    fileSize: 27_000_000,
    status: "ready",
    pageCount: 2,
    storagePath: KEY,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    error: null
  };
}

function repositoryWith(initial: DocumentRecord | null) {
  const state = { current: initial, saved: [] as DocumentRecord[] };
  const repository: DocumentRepository = {
    save: async (next) => {
      state.current = next;
      state.saved.push(next);
    },
    findById: async () => state.current,
    listReady: async () => (state.current ? [state.current] : []),
    delete: async () => {
      state.current = null;
    }
  };
  return { repository, state };
}

function storageWith(size: number) {
  const puts: StoredFileFromDisk[] = [];
  const storage = {
    head: async () => ({ size, contentType: "application/pdf" }),
    downloadToFile: async () => true,
    putFile: async (input: StoredFileFromDisk) => {
      puts.push(input);
    }
  } as unknown as FileStorage;
  return { storage, puts };
}

function queueSpy() {
  const jobs: { job: ExtractionJob; options?: EnqueueOptions }[] = [];
  const queue: ExtractionQueue = {
    enqueue: async (job, options) => {
      jobs.push({ job, options });
    }
  };
  return { queue, jobs };
}

function compressorReturning(
  result: Partial<PdfCompressionResult>,
  during?: () => void
): PdfCompressor & { calls: number } {
  const compressor = {
    calls: 0,
    compress: async () => {
      compressor.calls += 1;
      during?.();
      return {
        compressed: false,
        bytesBefore: 27_000_000,
        bytesAfter: 27_000_000,
        dispose: async () => undefined,
        ...result
      };
    }
  };
  return compressor;
}

test("registering a large PDF does not wait for compression", async () => {
  const { repository, state } = repositoryWith(null);
  const { storage, puts } = storageWith(27_000_000);
  const { queue, jobs } = queueSpy();
  const register = new RegisterUploadUseCase(
    repository,
    storage,
    new UploadValidator(),
    new FileNaming(),
    queue,
    silent
  );

  const result = await register.execute({
    userId: "user-1",
    documentId: "doc-1",
    filename: "book.pdf",
    mimeType: "application/pdf",
    pageCount: 433
  });

  assert.equal(result.status, "ready");
  assert.equal(state.current?.fileSize, 27_000_000);
  assert.equal(puts.length, 0);
  assert.deepEqual(
    jobs.map(({ job }) => job.kind),
    [undefined]
  );
});

test("finishing extraction queues one compression task", async () => {
  const { repository } = repositoryWith(record());
  const { queue, jobs } = queueSpy();
  const done: DocumentPagesFile = {
    version: 1,
    pageCount: 2,
    done: true,
    pages: { "1": "a", "2": "b" },
    failed: [],
    attempts: {}
  };
  let reads = 0;
  const pagesStore = {
    read: async () => {
      reads += 1;
      return reads === 1 ? null : { file: done };
    }
  } as unknown as DocumentPagesStore;
  const lease = {
    acquire: async () => ({ renew: async () => true, release: async () => undefined })
  } as unknown as ExtractionLease;
  const driver = { drive: async () => undefined } as unknown as PageExtractionDriver;
  const job = new RunExtractionJobUseCase(
    repository,
    pagesStore,
    lease,
    driver,
    queue,
    silent,
    60_000,
    5,
    60_000
  );

  const first = await job.execute({ userId: "user-1", documentId: "doc-1" });
  // A later run finds nothing to do and must not queue compression again.
  const second = await job.execute({ userId: "user-1", documentId: "doc-1" });

  assert.equal(first.status, "done");
  assert.equal(second.status, "done");
  assert.deepEqual(
    jobs.map(({ job: queued, options }) => [queued.kind, options?.dedupeKey]),
    [["compress", "compress-doc-1"]]
  );
});

test("the compression task replaces the file and records its new size", async () => {
  const { repository, state } = repositoryWith(record());
  const { storage, puts } = storageWith(27_000_000);
  const compressor = compressorReturning({
    compressed: true,
    bytesAfter: 5_000_000,
    outputPath: "/tmp/out.pdf"
  });

  const result = await new CompressStoredPdfUseCase(repository, storage, compressor, silent).execute({
    userId: "user-1",
    documentId: "doc-1"
  });

  assert.equal(result.status, "compressed");
  assert.deepEqual(
    puts.map((put) => [put.key, put.path, put.size]),
    [[KEY, "/tmp/out.pdf", 5_000_000]]
  );
  assert.equal(state.current?.fileSize, 5_000_000);
});

test("a copy that is not smaller is not stored", async () => {
  const { repository, state } = repositoryWith(record());
  const { storage, puts } = storageWith(27_000_000);
  const compressor = compressorReturning({ skippedReason: "failed" });

  const result = await new CompressStoredPdfUseCase(repository, storage, compressor, silent).execute({
    userId: "user-1",
    documentId: "doc-1"
  });

  assert.equal(result.status, "kept");
  assert.equal(puts.length, 0);
  assert.equal(state.saved.length, 0);
});

test("a document deleted while compressing is not written back", async () => {
  const { repository, state } = repositoryWith(record());
  const { storage, puts } = storageWith(27_000_000);
  const compressor = compressorReturning(
    { compressed: true, bytesAfter: 5_000_000, outputPath: "/tmp/out.pdf" },
    () => {
      state.current = null;
    }
  );

  const result = await new CompressStoredPdfUseCase(repository, storage, compressor, silent).execute({
    userId: "user-1",
    documentId: "doc-1"
  });

  assert.equal(result.status, "missing");
  assert.equal(puts.length, 0);
  assert.equal(state.saved.length, 0);
});
