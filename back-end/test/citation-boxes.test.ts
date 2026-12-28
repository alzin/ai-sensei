import assert from "node:assert/strict";
import { test } from "node:test";

import { DocumentPagesStore } from "@/application/services/document-pages-store";
import type { DocumentPage } from "@/domain/entities/document";
import { boxesForSpan, validPageBoxes } from "@/domain/logic/citation/citation-boxes";
import { CitationResolver } from "@/domain/logic/citation/citation-resolver";
import { QuoteLocator } from "@/domain/logic/citation/quote-locator";
import { TextNormalizer } from "@/domain/logic/citation/text-normalizer";
import { TokenSimilarity } from "@/domain/logic/citation/token-similarity";
import type { Logger } from "@/domain/services/logger";
import type { StateStore, RetrievedFile } from "@/domain/services/state-store";

const normalizer = new TextNormalizer();
const resolver = new CitationResolver(
  new QuoteLocator(normalizer, new TokenSimilarity()),
  normalizer
);

/** Two lines: "Rivers carry water" on top, "down to the sea." under it. */
const PAGE: DocumentPage = {
  pageNumber: 3,
  text: "Rivers carry water\ndown to the sea.",
  boxes: [0, 18, 1000, 1000, 6000, 200, 19, 35, 1000, 1300, 5000, 200]
};

test("a quote that fills a line gets that line's box", () => {
  const [citation] = resolver.resolve([{ pageNumber: 3, quote: "Rivers carry water" }], [PAGE]);
  assert.deepEqual(citation?.boxes, [{ x: 0.1, y: 0.1, width: 0.6, height: 0.02 }]);
});

test("a quote across two lines gets one box per line, cut where it starts and ends", () => {
  const [citation] = resolver.resolve([{ pageNumber: 3, quote: "water down to" }], [PAGE]);
  const boxes = citation?.boxes ?? [];
  assert.equal(boxes.length, 2);
  const [first, second] = boxes as [(typeof boxes)[0], (typeof boxes)[0]];
  // Ends at the right edge of the first line, starts at the left edge of the second.
  assert.ok(first.x > 0.4 && Math.abs(first.x + first.width - 0.7) < 0.001);
  assert.equal(second.x, 0.1);
  assert.ok(second.width > 0.15 && second.width < 0.4);
});

test("a page without stored positions gives a citation without boxes", () => {
  const [citation] = resolver.resolve(
    [{ pageNumber: 3, quote: "Rivers carry water" }],
    [{ pageNumber: 3, text: PAGE.text }]
  );
  assert.ok(citation);
  assert.equal("boxes" in citation, false);
});

test("right-to-left text is cut from the right", () => {
  const text = "كلمة اولى ثم كلمة ثانية";
  const boxes = boxesForSpan(text, [0, text.length, 2000, 1000, 6000, 200], 0, 4);
  assert.equal(boxes.length, 1);
  // The first word of the line is at its right end.
  assert.ok(Math.abs(boxes[0]!.x + boxes[0]!.width - 0.8) < 0.001);
  assert.ok(boxes[0]!.width < 0.2);
});

test("a tall narrow piece of text is cut from top to bottom", () => {
  const text = "縦書きの文章";
  const [box] = boxesForSpan(text, [0, text.length, 9000, 1000, 300, 6000], 3, 6);
  assert.deepEqual(box, { x: 0.9, y: 0.4, width: 0.03, height: 0.3 });
});

test("wide and narrow letters move the cut", () => {
  const text = "illill mmmmmm";
  const [box] = boxesForSpan(text, [0, text.length, 0, 0, 10000, 200], 7, 13);
  assert.ok(box && box.x > 0.25 && box.x < 0.4, `x=${box?.x}`);
});

test("repeated words are taken at their next occurrence down the page", () => {
  const text = "the cell wall\nthe cell membrane\nthe cell nucleus";
  const page: DocumentPage = { pageNumber: 1, text };
  const found = resolver.resolve(
    [
      { pageNumber: 1, quote: "cell" },
      { pageNumber: 1, quote: "membrane" },
      { pageNumber: 1, quote: "cell" }
    ],
    [page]
  );
  assert.deepEqual(
    found.map((citation) => citation.start),
    [text.indexOf("cell"), text.indexOf("membrane"), text.lastIndexOf("cell")]
  );
  // With nothing after the previous citation, the page's first occurrence is used.
  const wrapped = resolver.resolve(
    [
      { pageNumber: 1, quote: "nucleus" },
      { pageNumber: 1, quote: "wall" }
    ],
    [page]
  );
  assert.deepEqual(wrapped.map((citation) => citation.quote), ["nucleus", "wall"]);
});

test("a repeated sentence is taken at its nearest copy, even when that copy is broken across lines", () => {
  // The same two sentences appear twice: first wrapped over lines, later on one line.
  const text = [
    "Engineers plan reservoirs. Water moves in a cycle. Heat from the sun",
    "turns water into vapour. Rain falls again.",
    "Table 1",
    "Water moves in a cycle. Heat from the sun turns water into vapour."
  ].join("\n");
  const page: DocumentPage = { pageNumber: 1, text };
  const found = resolver.resolve(
    [
      { pageNumber: 1, quote: "Water moves in a cycle." },
      { pageNumber: 1, quote: "Heat from the sun turns water into vapour." }
    ],
    [page]
  );
  const first = text.indexOf("Water moves in a cycle.");
  const wrapped = text.indexOf("Heat from the sun");
  assert.deepEqual(
    found.map((citation) => citation.start),
    [first, wrapped]
  );
  assert.equal(found[1]!.quote, "Heat from the sun\nturns water into vapour.");
});

test("a quote that overlaps the previous one is found where it overlaps", () => {
  const text = "a continuous cycle. Heat rises.\nLater: cycle. Heat rises.";
  const found = resolver.resolve(
    [
      { pageNumber: 1, quote: "continuous cycle." },
      { pageNumber: 1, quote: "cycle. Heat rises." }
    ],
    [{ pageNumber: 1, text }]
  );
  assert.deepEqual(
    found.map((citation) => citation.start),
    [text.indexOf("continuous"), text.indexOf("cycle.")]
  );
});

test("the same words cited twice in a row move on to their next copy", () => {
  const text = "the cell wall\nthe cell membrane";
  const found = resolver.resolve(
    [
      { pageNumber: 1, quote: "cell" },
      { pageNumber: 1, quote: "cell" }
    ],
    [{ pageNumber: 1, text }]
  );
  assert.deepEqual(
    found.map((citation) => citation.start),
    [text.indexOf("cell"), text.lastIndexOf("cell")]
  );
});

test("positions of the wrong shape are dropped", () => {
  assert.equal(validPageBoxes([1, 2, 3]), undefined);
  assert.equal(validPageBoxes([0, 4, 1, 1, "x", 1]), undefined);
  assert.equal(validPageBoxes(undefined), undefined);
  assert.deepEqual(validPageBoxes([0, 4, 1, 1, 1, 1]), [0, 4, 1, 1, 1, 1]);
});

test("the pages store keeps positions with their text and replaces them together", async () => {
  const silent: Logger = {
    info: () => undefined,
    warn: () => undefined,
    error: () => undefined,
    detail: () => undefined,
    preview: (value) => value,
    scope: () => silent
  };
  const kept = new Map<string, RetrievedFile>();
  const memory: StateStore = {
    get: async (key) => kept.get(key) ?? null,
    put: async (input) => {
      kept.set(input.key, { body: input.body, contentType: input.contentType, eTag: "e" });
    },
    delete: async (key) => {
      kept.delete(key);
    }
  };
  const store = new DocumentPagesStore(memory, silent, 5);

  await store.mergePages("u", "d", [
    { pageNumber: 1, text: "one", boxes: [0, 3, 1, 1, 1, 1] },
    { pageNumber: 2, text: "two" }
  ]);
  // A second reading of a stored page does not replace it, nor its positions.
  await store.mergePages("u", "d", [{ pageNumber: 1, text: "uno", boxes: [0, 3, 9, 9, 9, 9] }]);
  let file = (await store.read("u", "d"))!.file;
  assert.equal(file.pages["1"], "one");
  assert.deepEqual(file.boxes, { "1": [0, 3, 1, 1, 1, 1] });

  // A deliberate re-read replaces both; without positions the old ones go.
  await store.mergePages("u", "d", [{ pageNumber: 1, text: "eins", replace: true }]);
  file = (await store.read("u", "d"))!.file;
  assert.equal(file.pages["1"], "eins");
  assert.equal(file.boxes, undefined);
});
