import assert from "node:assert/strict";
import { test } from "node:test";

import { LoadLessonPagesUseCase } from "@/application/use-cases/documents/load-lesson-pages.use-case";
import type { DocumentTextExtractor } from "@/domain/services/document-text-extractor";
import type { FileStorage } from "@/domain/services/file-storage";
import type { Logger } from "@/domain/services/logger";
import type { CachedPage, PageCache } from "@/domain/services/page-cache";

const silent: Logger = {
  info: () => undefined,
  warn: () => undefined,
  error: () => undefined,
  detail: () => undefined,
  preview: (text) => text,
  scope: () => silent
};

function setup(activePages: () => number[]) {
  const stored = new Map<number, CachedPage>();
  const extracted: number[] = [];
  const cache: PageCache = {
    get: async (_user, _document, pageNumber) => stored.get(pageNumber),
    set: async (_user, _document, pageNumber, page) => {
      stored.set(pageNumber, page);
    },
    retain: async () => undefined,
    clear: async () => undefined
  };
  const storage = {
    head: async () => ({ size: 1 }),
    presignGet: async () => "https://files.example/doc.pdf"
  } as unknown as FileStorage;
  const extractor = {
    extractPages: async (_url: string, pages: number[]) => {
      extracted.push(...pages);
      return pages.map((pageNumber) => ({ pageNumber, text: `direct ${pageNumber}` }));
    }
  } as unknown as DocumentTextExtractor;
  const useCase = new LoadLessonPagesUseCase(
    storage,
    extractor,
    cache,
    silent,
    60,
    { activePages: async () => activePages() },
    200,
    5
  );
  const load = (pageNumbers: number[]) =>
    useCase.execute({ userId: "u", documentId: "d", storagePath: "u/d/doc.pdf", pageNumbers });
  return { stored, extracted, load };
}

test("a page the background job is reading is awaited, not read twice", async () => {
  let active = [1, 2];
  const { stored, extracted, load } = setup(() => active);
  setTimeout(() => {
    stored.set(1, { text: "background 1" });
    active = [2];
  }, 30);

  const pages = await load([1]);

  assert.deepEqual(extracted, []);
  assert.equal(pages[0]?.text, "background 1");
});

test("a page nobody is reading is read at once", async () => {
  const { extracted, load } = setup(() => [1, 2]);

  const pages = await load([7]);

  assert.deepEqual(extracted, [7]);
  assert.equal(pages[0]?.text, "direct 7");
});

test("a page the background job gives up on is read directly", async () => {
  let active = [3];
  const { extracted, load } = setup(() => active);
  setTimeout(() => {
    active = [];
  }, 30);

  const pages = await load([3]);

  assert.deepEqual(extracted, [3]);
  assert.equal(pages[0]?.text, "direct 3");
});

test("the wait is bounded when the background job never finishes", async () => {
  const { extracted, load } = setup(() => [4]);
  const started = Date.now();

  await load([4]);

  assert.deepEqual(extracted, [4]);
  assert.ok(Date.now() - started < 2_000);
});
