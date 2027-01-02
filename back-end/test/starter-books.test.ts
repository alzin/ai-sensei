import assert from "node:assert/strict";
import { test } from "node:test";

import { BookOverviews } from "@/application/services/book-overviews";
import type { DocumentPagesStore } from "@/application/services/document-pages-store";
import type { ExtractionLease } from "@/application/services/extraction-lease";
import { HiddenStarters } from "@/application/services/hidden-starters";
import type { PageExtractionDriver } from "@/application/services/page-extraction-driver";
import type { PageExtractionWatcher } from "@/application/services/page-extraction-watcher";
import { StarterDocumentRepository } from "@/application/services/starter-document-repository";
import { StarterLibrary } from "@/application/services/starter-library";
import { StarterStateStore } from "@/application/services/starter-state-store";
import { DeleteDocumentUseCase } from "@/application/use-cases/documents/delete-document.use-case";
import { ExtractDocumentPagesUseCase } from "@/application/use-cases/documents/extract-document-pages.use-case";
import type { DocumentRecord } from "@/domain/entities/document";
import type { StarterBook } from "@/domain/entities/starter-book";
import { PreconditionFailedError } from "@/domain/errors/app-error";
import type { DocumentRepository } from "@/domain/repositories/document-repository";
import type { FileStorage, StoredFileInput } from "@/domain/services/file-storage";
import type { Logger } from "@/domain/services/logger";
import type { StateStore } from "@/domain/services/state-store";
import { InMemoryPageCache } from "@/infrastructure/services/cache/in-memory-page-cache";
import { StarterPageCache } from "@/infrastructure/services/cache/starter-page-cache";

const silent: Logger = {
  info: () => undefined,
  warn: () => undefined,
  error: () => undefined,
  detail: () => undefined,
  preview: (text) => text,
  scope: () => silent
};

const starter = (id: string, title: string): StarterBook => ({
  id,
  slug: title.toLowerCase(),
  title,
  pageCount: 7,
  fileSize: 1000,
  cover: null,
  author: "R. Brook",
  license: "CC BY 4.0",
  licenseUrl: "https://example.org/license",
  sourceUrl: "https://example.org/book"
});

const RIVERS = starter("starter-rivers", "Rivers");
const CLOUDS = starter("starter-clouds", "Clouds");

const overview = {
  version: 1,
  overview: { title: "Rivers", about: "How water moves.", audience: "Anyone.", chapters: [] },
  contents: [{ title: "Springs", page: 1, level: 1 }]
};

function sharedFiles(files: Record<string, unknown>) {
  const reads: string[] = [];
  const storage: Pick<FileStorage, "get"> = {
    get: async (key) => {
      reads.push(key);
      const file = files[key];
      if (file instanceof Error) throw file;
      return file === undefined ? null : { body: Buffer.from(JSON.stringify(file)), contentType: "application/json" };
    }
  };
  return { storage, reads };
}

const prepared = (): Record<string, unknown> => ({
  "starter/catalogue.json": { pagesPerBlock: 3, books: [RIVERS, CLOUDS] },
  "starter/rivers/book.json": overview,
  "starter/rivers/pages/0.json": { "1": { text: "Spring" }, "3": { text: "Stream", boxes: [0, 6, 1, 1, 1, 1] } },
  "starter/rivers/pages/1.json": { "4": { text: "Delta" } }
});

function learnerStore() {
  const rows = new Map<string, { body: Buffer; version: number }>();
  const store: StateStore = {
    get: async (key) => {
      const row = rows.get(key);
      return row ? { body: row.body, contentType: "x", eTag: String(row.version) } : null;
    },
    put: async (input: StoredFileInput) => {
      const row = rows.get(input.key);
      if ((input.ifNoneMatch && row) || (input.ifMatch && input.ifMatch !== String(row?.version))) {
        throw new PreconditionFailedError("changed");
      }
      rows.set(input.key, { body: input.body, version: (row?.version ?? 0) + 1 });
    },
    delete: async (key) => void rows.delete(key)
  };
  return { store, rows };
}

const upload = (userId: string): DocumentRecord =>
  ({ id: "own", userId, title: "My notes", storagePath: `${userId}/own/original.pdf`, createdAt: "2026-05-01T00:00:00.000Z" }) as DocumentRecord;

function ownRepository() {
  const deleted: string[] = [];
  const repository: DocumentRepository = {
    save: async () => undefined,
    findById: async (id, userId) => (id === "own" ? upload(userId) : null),
    listReady: async (userId) => [upload(userId)],
    delete: async (id) => void deleted.push(id)
  };
  return { repository, deleted };
}

function setup(files = prepared()) {
  const shared = sharedFiles(files);
  const library = new StarterLibrary(shared.storage, silent);
  const learner = learnerStore();
  const stateStore = new StarterStateStore(learner.store, library);
  const own = ownRepository();
  const repository = new StarterDocumentRepository(own.repository, library, new HiddenStarters(stateStore));
  return { ...shared, ...learner, library, stateStore, own, repository };
}

const titles = (records: DocumentRecord[]) => records.map(({ title }) => title);

test("every learner finds the starter books after their own", async () => {
  const { repository } = setup();
  const shelf = await repository.listReady("amal");
  assert.deepEqual(titles(shelf), ["My notes", "Rivers", "Clouds"]);
  assert.deepEqual(titles([...shelf].sort((a, b) => b.createdAt.localeCompare(a.createdAt))), ["My notes", "Rivers", "Clouds"]);
  assert.equal(shelf[1]!.starter?.author, "R. Brook");
  assert.equal(shelf[1]!.userId, "amal");
  assert.equal(shelf[1]!.storagePath, "starter/rivers/book.pdf");
});

test("without a catalogue there are only the learner's own books", async () => {
  const { repository } = setup({});
  assert.deepEqual(titles(await repository.listReady("amal")), ["My notes"]);
  assert.equal(await repository.findById(RIVERS.id, "amal"), null);
});

test("an unreachable catalogue never hides the learner's own books", async () => {
  const { repository } = setup({ "starter/catalogue.json": new Error("storage is away") });
  assert.deepEqual(titles(await repository.listReady("amal")), ["My notes"]);
});

test("the last known catalogue stays in use while storage is away, and is read again later", async () => {
  const files = prepared();
  const { storage, reads } = sharedFiles(files);
  let clock = 0;
  const library = new StarterLibrary(storage, silent, () => clock);
  assert.equal((await library.books()).length, 2);
  files["starter/catalogue.json"] = new Error("storage is away");
  clock = 11 * 60_000;
  assert.equal((await library.books()).length, 2);
  files["starter/catalogue.json"] = { pagesPerBlock: 3, books: [RIVERS] };
  clock += 31_000;
  assert.equal((await library.books()).length, 1);
  assert.equal(reads.length, 3);
});

test("removing a starter book hides it for that learner only and touches no shared file", async () => {
  const { repository, stateStore, own } = setup();
  const erased: string[] = [];
  const erase = async (...names: string[]) => void erased.push(names.join("/"));
  const remove = new DeleteDocumentUseCase(
    repository,
    { delete: erase } as unknown as FileStorage,
    { delete: erase } as unknown as DocumentPagesStore,
    new BookOverviews(stateStore)
  );
  await remove.execute(RIVERS.id, "amal");
  await remove.execute(CLOUDS.id, "amal");
  assert.deepEqual(titles(await repository.listReady("amal")), ["My notes"]);
  assert.deepEqual(titles(await repository.listReady("bilal")), ["My notes", "Rivers", "Clouds"]);
  assert.deepEqual(erased, []);
  assert.deepEqual(own.deleted, []);
});

test("an upload is still deleted for good", async () => {
  const { repository, stateStore, own } = setup();
  const erased: string[] = [];
  const erase = async (...names: string[]) => void erased.push(names.join("/"));
  await new DeleteDocumentUseCase(
    repository,
    { delete: erase } as unknown as FileStorage,
    { delete: erase } as unknown as DocumentPagesStore,
    new BookOverviews(stateStore)
  ).execute("own", "amal");
  assert.deepEqual(erased, ["amal/own/original.pdf", "amal/own"]);
  assert.deepEqual(own.deleted, ["own"]);
});

test("starter pages come from the shared text, one small block at a time", async () => {
  const { library, reads } = setup();
  const cache = new StarterPageCache(new InMemoryPageCache(), library);
  assert.equal((await cache.get("amal", RIVERS.id, 1))?.text, "Spring");
  assert.deepEqual((await cache.get("bilal", RIVERS.id, 3))?.boxes, [0, 6, 1, 1, 1, 1]);
  assert.equal(await cache.get("bilal", RIVERS.id, 2), undefined);
  assert.deepEqual(reads, ["starter/catalogue.json", "starter/rivers/pages/0.json"]);
  assert.equal((await cache.get("amal", RIVERS.id, 4))?.text, "Delta");
});

test("a learner's lesson cannot change the shared text", async () => {
  const { library } = setup();
  const cache = new StarterPageCache(new InMemoryPageCache(), library);
  await cache.set("amal", RIVERS.id, 1, { text: "scribble" });
  assert.equal((await cache.get("amal", RIVERS.id, 1))?.text, "Spring");
  await cache.set("amal", "own", 1, { text: "mine" });
  assert.equal((await cache.get("amal", "own", 1))?.text, "mine");
});

test("a failed read of the shared text is tried again", async () => {
  const files = prepared();
  const text = files["starter/rivers/pages/0.json"];
  files["starter/rivers/pages/0.json"] = new Error("storage is away");
  const { library } = setup(files);
  await assert.rejects(library.page(RIVERS, 1));
  files["starter/rivers/pages/0.json"] = text;
  assert.equal((await library.page(RIVERS, 1))?.text, "Spring");
});

test("corrected text and overviews are picked up when the catalogue is read again", async () => {
  let now = 0;
  const files = prepared();
  const library = new StarterLibrary(sharedFiles(files).storage, silent, () => now);
  assert.equal((await library.page(RIVERS, 1))?.text, "Spring");
  await library.overview(RIVERS);
  files["starter/rivers/pages/0.json"] = { "1": { text: "A clear spring" } };
  files["starter/rivers/book.json"] = { ...overview, contents: [] };
  assert.equal((await library.page(RIVERS, 1))?.text, "Spring");
  now += 11 * 60_000;
  assert.equal((await library.page(RIVERS, 1))?.text, "A clear spring");
  assert.deepEqual(JSON.parse((await library.overview(RIVERS))!.body.toString()).contents, []);
});

test("the overview is shared and nothing is stored per learner", async () => {
  const { stateStore, rows } = setup();
  const overviews = new BookOverviews(stateStore);
  assert.equal((await overviews.read("amal", RIVERS.id))?.overview.about, "How water moves.");
  await overviews.save("amal", RIVERS.id, { ...overview, version: 1 });
  await stateStore.put({ key: `amal/${RIVERS.id}/extraction.lock`, body: Buffer.from("x"), contentType: "x" });
  assert.equal(rows.size, 0);
  await stateStore.put({ key: "amal/own/book.json", body: Buffer.from("{}"), contentType: "x" });
  assert.equal(rows.size, 1);
});

test("opening a starter book reports it read at once and queues nothing", async () => {
  const { repository } = setup();
  const queued: unknown[] = [];
  const never = new Proxy({}, { get: () => assert.fail("a starter book needs no reading") });
  const events = await new ExtractDocumentPagesUseCase(
    repository,
    never as DocumentPagesStore,
    never as ExtractionLease,
    { enqueue: async (job) => void queued.push(job) },
    never as PageExtractionWatcher,
    never as PageExtractionDriver,
    silent,
    3
  ).execute({ userId: "amal", documentId: RIVERS.id }, new AbortController().signal);
  const seen = [];
  for await (const event of events) seen.push(event);
  assert.deepEqual(seen.map(({ event }) => event), ["progress", "done"]);
  assert.deepEqual(seen[0]!.data, { pageCount: 7, extracted: [1, 2, 3, 4, 5], failed: [], extracting: [], done: true });
  assert.deepEqual(queued, []);
});
