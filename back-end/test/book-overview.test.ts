import assert from "node:assert/strict";
import { test } from "node:test";

import { BookOverviews } from "@/application/services/book-overviews";
import { LessonMaterialLoader } from "@/application/services/lesson-material-loader";
import { DeleteDocumentUseCase } from "@/application/use-cases/documents/delete-document.use-case";
import { DescribeBookUseCase } from "@/application/use-cases/live/describe-book.use-case";
import { FindBookPlaceUseCase } from "@/application/use-cases/live/find-book-place.use-case";
import { StartDuplexLessonUseCase } from "@/application/use-cases/live/start-duplex-lesson.use-case";
import { bookBrief, bookBriefForVoice, bookOverviewInput, bookPlaceInput } from "@/config/book-guide.config";
import {
  buildDuplexTutorInstructions,
  duplexOpeningLine,
  lessonMoveInstructions
} from "@/config/duplex-lesson.config";
import { buildLiveTutorInstructions } from "@/config/prompt.config";
import type { BookContentsEntry, BookFile } from "@/domain/entities/book-overview";
import type { DocumentPage, DocumentRecord } from "@/domain/entities/document";
import {
  BOOK_CONTENTS_MAX_ENTRIES,
  chapterIndexes,
  placeAround,
  placeOfEntry,
  tidyContents
} from "@/domain/logic/book-contents";
import { lessonMoveFrom } from "@/domain/logic/lesson-move";
import type { DocumentRepository } from "@/domain/repositories/document-repository";
import type { AiUsage } from "@/domain/services/ai-usage";
import type { BookGuide, BookOverviewRequest, BookPlaceRequest, PickedPlace } from "@/domain/services/book-guide";
import type { DuplexSessionRequest, DuplexSessionService } from "@/domain/services/duplex-session-service";
import type { RetrievedFile, StoredFileInput } from "@/domain/services/file-storage";
import type { Logger } from "@/domain/services/logger";
import type { StateStore } from "@/domain/services/state-store";

const silent: Logger = {
  info: () => undefined,
  warn: () => undefined,
  error: () => undefined,
  detail: () => undefined,
  scope: () => silent
} as unknown as Logger;

const USAGE: AiUsage = { model: "gpt-6-luna", inputTokens: 900, outputTokens: 120, cachedInputTokens: 0 };

const RIVERS: BookContentsEntry[] = [
  { title: "Rivers of the World", page: 1, level: 1 },
  { title: "How a river begins", page: 4, level: 2 },
  { title: "Springs", page: 5, level: 3 },
  { title: "Meltwater", page: 9, level: 3 },
  { title: "The middle course", page: 12, level: 2 },
  { title: "Where rivers end", page: 20, level: 2 }
];

const RIVER_BOOK = {
  id: "rivers",
  userId: "learner",
  title: "rivers.pdf",
  fileName: "rivers.pdf",
  pageCount: 30,
  storagePath: ""
} as DocumentRecord;

const STORED_RIVERS: BookFile = {
  version: 1,
  overview: {
    title: "Rivers of the World",
    about: "It follows a river from its source to the sea.",
    audience: "Written for school pupils who are new to geography.",
    chapters: [
      { title: "Rivers of the World", firstPage: 1, lastPage: 3, line: "" },
      { title: "How a river begins", firstPage: 4, lastPage: 11, line: "Where the first water comes from." },
      { title: "The middle course", firstPage: 12, lastPage: 19, line: "How a river bends and widens." },
      { title: "Where rivers end", firstPage: 20, lastPage: 30, line: "Mouths, deltas and the sea." }
    ]
  },
  contents: RIVERS
};

function memoryStore(): StateStore & { keys: () => string[] } {
  const files = new Map<string, Buffer>();
  return {
    get: async (key: string): Promise<RetrievedFile | null> => {
      const body = files.get(key);
      return body ? ({ body, contentType: "application/json" } as RetrievedFile) : null;
    },
    put: async (input: StoredFileInput) => {
      files.set(input.key, input.body);
    },
    delete: async (key: string) => {
      files.delete(key);
    },
    keys: () => [...files.keys()]
  };
}

function guideThatRecords(picked: PickedPlace = { entry: 0, page: 0 }) {
  const overviews: BookOverviewRequest[] = [];
  const places: BookPlaceRequest[] = [];
  const guide: BookGuide = {
    overview: async (request) => {
      overviews.push(request);
      return {
        value: {
          title: "Rivers of the World",
          about: "It follows a river from its source to the sea.",
          audience: "Written for school pupils.",
          chapterLines: ["", "Where the first water comes from.", "How a river bends.", "Mouths and deltas."]
        },
        usage: USAGE
      };
    },
    place: async (request) => {
      places.push(request);
      return { value: picked, usage: USAGE };
    }
  };
  return { guide, overviews, places };
}

const repository = { findById: async () => RIVER_BOOK } as unknown as DocumentRepository;
const firstPages = {
  execute: async () => [{ pageNumber: 1, text: "Rivers of the World. A first book of geography." } as DocumentPage]
};
const tracker = { track: async () => undefined };

function describing(guide: BookGuide, overviews: BookOverviews, enabled = true) {
  return new DescribeBookUseCase(enabled, repository, firstPages, guide, overviews, tracker, silent);
}

test("contents lines without a title or with a page outside the book are left out", () => {
  const tidy = tidyContents(
    [
      { title: "  How a   river begins ", page: 4, level: 2 },
      { title: "", page: 5, level: 1 },
      { title: "Beyond the book", page: 31, level: 1 },
      { title: "No level given", page: 6 },
      "not a line"
    ],
    30
  );
  assert.deepEqual(tidy, [
    { title: "How a river begins", page: 4, level: 2 },
    { title: "No level given", page: 6, level: 1 }
  ]);
});

test("a very long table of contents is cut to what one request can carry", () => {
  const many = Array.from({ length: BOOK_CONTENTS_MAX_ENTRIES + 50 }, (_, index) => ({
    title: `Part ${index + 1}`,
    page: 1,
    level: 1
  }));
  assert.equal(tidyContents(many, 10).length, BOOK_CONTENTS_MAX_ENTRIES);
});

test("the chapters are the first level that has more than one heading", () => {
  const chapters = chapterIndexes(RIVERS).map((index) => RIVERS[index]!.title);
  assert.deepEqual(chapters, [
    "Rivers of the World",
    "How a river begins",
    "The middle course",
    "Where rivers end"
  ]);
});

test("a chapter runs up to the page before the next chapter, and the last one to the end", () => {
  assert.deepEqual(placeOfEntry(RIVERS, 1, 30), {
    title: "How a river begins",
    firstPage: 4,
    lastPage: 11,
    startPage: 4
  });
  assert.equal(placeOfEntry(RIVERS, 5, 30).lastPage, 30);
  assert.deepEqual(placeOfEntry(RIVERS, 2, 30), { title: "Springs", firstPage: 5, lastPage: 8, startPage: 5 });
});

test("a page number lands in the chapter that holds it and starts on that page", () => {
  assert.deepEqual(placeAround(RIVERS, 14, 30), {
    title: "The middle course",
    firstPage: 12,
    lastPage: 19,
    startPage: 14
  });
  assert.deepEqual(placeAround([], 14, 30), { title: "", firstPage: 1, lastPage: 30, startPage: 14 });
});

test("the model is shown each chapter with its pages and the sections under it", () => {
  const input = bookOverviewInput({
    name: "rivers.pdf",
    pageCount: 30,
    contents: RIVERS,
    firstPages: "===== PAGE 1 =====\nRivers of the World."
  });
  assert.match(input, /FILE NAME: rivers\.pdf/);
  assert.match(input, /2\. How a river begins \(pages 4-11\)\n {3}- Springs\n {3}- Meltwater/);
  assert.match(input, /FIRST PAGES\n===== PAGE 1 =====/);
  assert.match(bookOverviewInput({ name: "scan.pdf", pageCount: 3, contents: [], firstPages: "" }), /no table of contents/);
});

test("the first lesson on a book writes its overview once and later lessons reuse it", async () => {
  const store = memoryStore();
  const overviews = new BookOverviews(store);
  const { guide, overviews: asked } = guideThatRecords();
  const useCase = describing(guide, overviews);

  const [first, second] = await Promise.all([
    useCase.execute({ userId: "learner", documentId: "rivers", contents: RIVERS }),
    useCase.execute({ userId: "learner", documentId: "rivers", contents: RIVERS })
  ]);
  const later = await useCase.execute({ userId: "learner", documentId: "rivers", contents: RIVERS });

  assert.equal(asked.length, 1);
  assert.match(asked[0]!.firstPages, /===== PAGE 1 =====\nRivers of the World/);
  assert.deepEqual(first, second);
  assert.deepEqual(later, first);
  assert.deepEqual(store.keys(), ["learner/rivers/book.json"]);
  assert.deepEqual(first.chapters[1], {
    title: "How a river begins",
    firstPage: 4,
    lastPage: 11,
    line: "Where the first water comes from."
  });
});

test("an overview written before the contents were known is written again with them", async () => {
  const overviews = new BookOverviews(memoryStore());
  const { guide, overviews: asked } = guideThatRecords();
  const useCase = describing(guide, overviews);

  const bare = await useCase.execute({ userId: "learner", documentId: "rivers" });
  const full = await useCase.execute({ userId: "learner", documentId: "rivers", contents: RIVERS });
  await useCase.execute({ userId: "learner", documentId: "rivers" });

  assert.equal(bare.chapters.length, 0);
  assert.equal(full.chapters.length, 4);
  assert.equal(asked.length, 2);
});

test("no overview is written when lesson plans are switched off", async () => {
  const { guide, overviews: asked } = guideThatRecords();
  const useCase = describing(guide, new BookOverviews(memoryStore()), false);
  await assert.rejects(useCase.execute({ userId: "learner", documentId: "rivers" }));
  assert.equal(asked.length, 0);
});

test("a plan waits a moment for an overview that is still being written", async () => {
  const overviews = new BookOverviews(memoryStore());
  let finish: (file: BookFile) => void = () => undefined;
  const writing = overviews.writtenOnce(
    "learner",
    "rivers",
    () => new Promise<BookFile>((resolve) => (finish = resolve))
  );
  const waiting = overviews.within("learner", "rivers", 2000);
  finish(STORED_RIVERS);
  assert.deepEqual(await waiting, STORED_RIVERS);
  await writing;
  assert.equal(await overviews.within("learner", "other", 5), null);
});

test("the brain's brief says what the book is and where today's pages sit", () => {
  const brief = bookBrief(STORED_RIVERS, [12, 13, 14]);
  assert.match(brief, /^ABOUT THE BOOK: background only/);
  assert.match(brief, /Title: Rivers of the World/);
  assert.match(brief, /3\. The middle course \(pages 12-19\): How a river bends and widens\./);
  assert.match(brief, /Today's lesson is on pages 12-14, in chapter 3, "The middle course"\./);
  assert.equal(bookBrief(null, [1]), "");
});

test("the voice's brief names the chapters without their lines", () => {
  const brief = bookBriefForVoice(STORED_RIVERS, [20]);
  assert.match(brief, /4\. Where rivers end \(from page 20\)/);
  assert.doesNotMatch(brief, /Mouths, deltas and the sea/);
  assert.match(brief, /Today's lesson is on page 20, in chapter 4/);
});

test("the planner reads the book brief ahead of the pages, and nothing when no page could be read", async () => {
  const store = memoryStore();
  const overviews = new BookOverviews(store);
  await overviews.save("learner", "rivers", STORED_RIVERS);
  const read = { execute: async () => [{ pageNumber: 12, text: "A river bends where the land is soft." } as DocumentPage] };
  const unread = { execute: async () => [] };

  const withText = await new LessonMaterialLoader(repository, read, overviews).load({
    userId: "learner",
    documentId: "rivers",
    selectedPages: [12]
  });
  const empty = await new LessonMaterialLoader(repository, unread, overviews).load({
    userId: "learner",
    documentId: "rivers",
    selectedPages: [12]
  });

  assert.ok(withText.text.startsWith("ABOUT THE BOOK"));
  assert.ok(withText.text.indexOf("ABOUT THE BOOK") < withText.text.indexOf("===== PAGE 12 ====="));
  assert.equal(empty.text, "");
});

test("a chapter the learner asks for is found in the stored contents", async () => {
  const overviews = new BookOverviews(memoryStore());
  await overviews.save("learner", "rivers", STORED_RIVERS);
  const { guide, places } = guideThatRecords({ entry: 6, page: 0 });
  const useCase = new FindBookPlaceUseCase(true, repository, guide, overviews, tracker, silent);

  const place = await useCase.execute({
    userId: "learner",
    documentId: "rivers",
    wanted: "the part about deltas",
    selectedPages: [4, 5]
  });

  assert.deepEqual(place, { title: "Where rivers end", firstPage: 20, lastPage: 30, startPage: 20 });
  assert.deepEqual(places[0]!.lessonPages, [4, 5]);
  assert.match(bookPlaceInput(places[0]!), /6\. {3}Where rivers end \(page 20\)/);
  assert.match(bookPlaceInput(places[0]!), /THE LESSON IS ON: pages 4-5/);
});

test("a page number the learner names opens the chapter around it, and nonsense opens nothing", async () => {
  const overviews = new BookOverviews(memoryStore());
  await overviews.save("learner", "rivers", STORED_RIVERS);
  const finding = (picked: PickedPlace) =>
    new FindBookPlaceUseCase(true, repository, guideThatRecords(picked).guide, overviews, tracker, silent).execute({
      userId: "learner",
      documentId: "rivers",
      wanted: "page 14"
    });

  assert.deepEqual(await finding({ entry: 0, page: 14 }), {
    title: "The middle course",
    firstPage: 12,
    lastPage: 19,
    startPage: 14
  });
  assert.equal(await finding({ entry: 0, page: 0 }), null);
  assert.equal(await finding({ entry: 99, page: 400 }), null);
});

test("a book with no stored overview is searched in the contents the browser sends", async () => {
  const { guide, places } = guideThatRecords({ entry: 5, page: 0 });
  const useCase = new FindBookPlaceUseCase(true, repository, guide, new BookOverviews(memoryStore()), tracker, silent);

  const place = await useCase.execute({
    userId: "learner",
    documentId: "rivers",
    wanted: "the middle course",
    contents: RIVERS
  });

  assert.equal(places[0]!.contents.length, RIVERS.length);
  assert.deepEqual(place, { title: "The middle course", firstPage: 12, lastPage: 19, startPage: 12 });
});

test("deleting a document removes its overview too", async () => {
  const store = memoryStore();
  const overviews = new BookOverviews(store);
  await overviews.save("learner", "rivers", STORED_RIVERS);
  const removed: string[] = [];
  const useCase = new DeleteDocumentUseCase(
    { findById: async () => RIVER_BOOK, delete: async () => undefined } as unknown as DocumentRepository,
    { delete: async (key: string) => void removed.push(key) } as never,
    { delete: async () => undefined } as never,
    overviews
  );

  await useCase.execute("rivers", "learner");

  assert.deepEqual(store.keys(), []);
});

test("asking to go to another part of the book is a move of its own and needs a place", () => {
  assert.deepEqual(lessonMoveFrom({ move: "go", idea: " the chapter on deltas " }, 4), {
    kind: "go",
    step: null,
    idea: "the chapter on deltas",
    show: ""
  });
  assert.equal(lessonMoveFrom({ move: "go", idea: "" }, 4).kind, "reply");
  assert.match(lessonMoveInstructions("English"), /"go": the learner asks to study another part of the book/);
});

test("the teachers are told the pages turn by themselves, never to send the learner to a menu", () => {
  const options = { allowAsking: true, language: "en", lessonMaterial: "===== PAGE 1 =====\nA river." };
  const duplex = buildDuplexTutorInstructions({ ...options, bookBrief: bookBriefForVoice(STORED_RIVERS, [1]) });
  const live = buildLiveTutorInstructions(options);

  assert.doesNotMatch(duplex, /pages menu/);
  assert.match(duplex, /The backend turns the pages for you/);
  assert.ok(duplex.indexOf("ABOUT THE BOOK") < duplex.indexOf("===== PAGE 1 ====="));
  assert.match(live, /call open_chapter with what they want/);
  assert.match(live, /call teach_step for the step after the last one/);
  assert.match(duplexOpeningLine("onward", "en"), /next pages are open/);
  assert.match(duplexOpeningLine("jump", "ja"), /in Japanese/);
});

test("a call starts with the book brief when the book has an overview", async () => {
  const overviews = new BookOverviews(memoryStore());
  await overviews.save("learner", "rivers", STORED_RIVERS);
  const asked: DuplexSessionRequest[] = [];
  const sessions: DuplexSessionService = {
    enabled: true,
    model: "gpt-live-1.2",
    connect: async (request) => {
      asked.push(request);
      return { sessionId: "live_1", answerSdp: "v=0 answer", model: "gpt-live-1.2" };
    }
  };
  const loader = { execute: async () => [{ pageNumber: 12, text: "A river bends." } as DocumentPage] };
  const useCase = new StartDuplexLessonUseCase(
    repository,
    loader,
    sessions,
    { default: "cedar", female: "marin", male: "ash" },
    silent,
    overviews
  );

  await useCase.execute({ userId: "learner", documentId: "rivers", selectedPages: [12], language: "en", sdp: "v=0" });

  assert.match(asked[0]!.instructions, /Today's lesson is on page 12, in chapter 3, "The middle course"/);
});
