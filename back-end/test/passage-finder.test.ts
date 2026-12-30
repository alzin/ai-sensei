import assert from "node:assert/strict";
import { test } from "node:test";

import type { DocumentPage } from "@/domain/entities/document";
import { CitationResolver } from "@/domain/logic/citation/citation-resolver";
import { closestSubstring } from "@/domain/logic/citation/closest-substring";
import { DocumentReferenceFactory } from "@/domain/logic/citation/document-reference-factory";
import { PassageFinder } from "@/domain/logic/citation/passage-finder";
import { QuoteLocator } from "@/domain/logic/citation/quote-locator";
import { ReferenceSelector } from "@/domain/logic/citation/reference-selector";
import { TextNormalizer } from "@/domain/logic/citation/text-normalizer";
import { TokenSimilarity } from "@/domain/logic/citation/token-similarity";

const normalizer = new TextNormalizer();
const finder = new PassageFinder(
  new ReferenceSelector(
    new CitationResolver(new QuoteLocator(normalizer, new TokenSimilarity()), normalizer),
    new DocumentReferenceFactory()
  ),
  normalizer
);

const BROKEN_FONT_PAGE: DocumentPage = {
  pageNumber: 4,
  text: [
    "Rivers and the Sea",
    "A river is de¢ned by its sourceá its course and its mouthà Rain that falls on high",
    "ground gathers into streamsá and the streams join to form a riverà",
    "The river carries sand and mud downstreamà Near the sea it slows and drops themá",
    "building a wide flat delta over many yearsà"
  ].join("\n")
};

const TIDES_PAGE: DocumentPage = {
  pageNumber: 5,
  text: [
    "Tides",
    "The sea rises and falls twice a day. The pull of the moon causes this movement.",
    "Fishing boats leave the harbour at high tide.",
    "Shellfish are gathered from the rocks at low tide.",
    "Salt marshes flood during the highest spring tides."
  ].join("\n")
};

const PAGES = [BROKEN_FONT_PAGE, TIDES_PAGE];

function marked(pageNumber: number, quote: string): { page: number; quotes: string[] } | null {
  const reference = finder.find({ pages: PAGES, pageNumber, quote });
  return reference
    ? { page: reference.pageNumber, quotes: reference.citations.map((citation) => citation.quote) }
    : null;
}

test("a clean quote is found on a page whose font stores punctuation as letters", () => {
  assert.deepEqual(
    marked(4, "A river is defined by its source, its course and its mouth."),
    { page: 4, quotes: ["A river is de¢ned by its sourceá its course and its mouthà"] }
  );
});

test("a quote given with the wrong page number is found on the page next to it", () => {
  assert.deepEqual(
    marked(4, "The pull of the moon causes this movement."),
    { page: 5, quotes: ["The pull of the moon causes this movement."] }
  );
});

test("list items the teacher joined into one quote are each marked", () => {
  assert.deepEqual(
    marked(5, "Fishing boats leave the harbour at high tide; salt marshes flood during the highest spring tides."),
    {
      page: 5,
      quotes: [
        "Fishing boats leave the harbour at high tide",
        "Salt marshes flood during the highest spring tides."
      ]
    }
  );
});

test("the exact sentence on the next page wins over a lookalike on the page named", () => {
  const lookalikes: DocumentPage[] = [
    { pageNumber: 8, text: "Notes\nThe bridge is now open to heavy lorries and buses." },
    { pageNumber: 9, text: "Notes\nThe bridge is not open to heavy lorries and buses." }
  ];
  const reference = finder.find({
    pages: lookalikes,
    pageNumber: 8,
    quote: "The bridge is not open to heavy lorries and buses."
  });
  assert.equal(reference?.pageNumber, 9);
  assert.equal(reference?.citations[0]?.quote, "The bridge is not open to heavy lorries and buses.");
});

test("a near match keeps the word that follows a colon", () => {
  const page: DocumentPage = {
    pageNumber: 2,
    text: "Section:Meaning of erosion describes how wind and water wear down the lanb."
  };
  const reference = finder.find({
    pages: [page],
    pageNumber: 2,
    quote: "Meaning of erosion describes how wind and water wear down the land."
  });
  assert.ok(reference?.citations[0]?.quote.startsWith("Meaning of erosion"));
});

test("a sentence that is on none of the lesson pages gives no highlight", () => {
  assert.equal(marked(4, "Volcanoes erupt when molten rock reaches the surface."), null);
});

test("the closest substring reports where the nearest match sits and how far off it is", () => {
  assert.deepEqual(closestSubstring("definedby", "ariverisdenedbyitssource"), {
    start: 8,
    length: 7,
    distance: 2
  });
  assert.equal(closestSubstring("", "anything"), null);
});
