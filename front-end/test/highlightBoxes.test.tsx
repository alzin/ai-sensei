import assert from "node:assert/strict";
import { test } from "node:test";
import type { TextItem } from "pdfjs-dist/types/src/display/api";
import { collectHighlightBoxes } from "../src/lib/highlightBoxes";
import { buildTextMap } from "../src/lib/pdfTextMap";
import { locateCitationSpans } from "../src/lib/relocateCitation";
import type { DocumentCitation } from "../src/types";

const PAGE = { transform: [1, 0, 0, -1, 0, 800], width: 600, height: 800, scale: 1 };
const FONT = 10;

function run(str: string, x: number, y: number, width = str.length * 5): TextItem {
  return {
    str,
    dir: "ltr",
    transform: [FONT, 0, 0, FONT, x, y],
    width,
    height: FONT,
    fontName: "f",
    hasEOL: false
  };
}

function cite(quote: string, extra: Partial<DocumentCitation> = {}): DocumentCitation {
  // Offsets from the server's text; they point nowhere useful in this one.
  return { pageNumber: 1, start: 0, end: 5, quote, ...extra };
}

const TWO_COLUMNS = buildTextMap(
  [
    run("Rivers carry water", 50, 700),
    run("Mountains rise where", 320, 700),
    run("down to the sea.", 50, 686),
    run("plates collide.", 320, 686),
    run("Lakes hold it still.", 50, 672),
    run("Valleys form between.", 320, 672)
  ],
  PAGE
);

test("a quote spanning two lines of one column is found across the interleaved text", () => {
  const { pageText, placed } = TWO_COLUMNS;
  // The page text reads straight across both columns.
  assert.ok(pageText.startsWith("Rivers carry water Mountains rise where"));

  const boxes = collectHighlightBoxes(
    placed,
    pageText,
    cite("Rivers carry water\ndown to the sea.")
  );
  assert.equal(boxes.length, 2);
  for (const box of boxes) {
    assert.equal(box.unit, "px");
    assert.ok(box.x + box.width < 320, "the highlight stays in the left column");
  }
});

test("a quote that is not on the page draws nothing, whatever offsets it carries", () => {
  const { pageText, placed } = TWO_COLUMNS;
  const boxes = collectHighlightBoxes(placed, pageText, cite("Glaciers carve the rock."));
  assert.deepEqual(boxes, []);
});

test("a multi-line quote found only in small part draws nothing", () => {
  const { pageText } = TWO_COLUMNS;
  const spans = locateCitationSpans(
    pageText,
    "plates collide.\nA long sentence that this page does not contain anywhere at all."
  );
  assert.deepEqual(spans, []);
});

test("text stored one letter per piece still matches", () => {
  // Right-to-left line, each letter its own piece, as some Arabic PDFs store it.
  const letters = [..."الفصل", " ", ..."الاول"].filter((ch) => ch !== " ");
  const xs = [400, 390, 380, 370, 360, 330, 320, 310, 300, 290];
  const items = letters.map((ch, i) => run(ch, xs[i]!, 700, 9));
  const { pageText, placed } = buildTextMap(items, PAGE);
  assert.ok(pageText.includes("ا ل ف ص ل"), "pieces are joined with spaces");

  const boxes = collectHighlightBoxes(placed, pageText, cite("الفصل الاول"));
  assert.equal(boxes.length, letters.length);
});

test("boxes sent by the server are used as they are", () => {
  const boxes = collectHighlightBoxes(
    [],
    "",
    cite("anything", { boxes: [{ x: 0.1, y: 0.2, width: 0.5, height: 0.03 }] })
  );
  assert.deepEqual(boxes, [
    { key: "s0", unit: "fraction", x: 0.1, y: 0.2, width: 0.5, height: 0.03 }
  ]);
});

test("part of a line is cut by letter width, not letter count", () => {
  const { pageText, placed } = buildTextMap([run("illill mmmmmm", 100, 700, 130)], PAGE);
  const [box] = collectHighlightBoxes(placed, pageText, cite("mmmmmm"));
  assert.ok(box);
  // Six narrow letters and a space take far less than half the line.
  assert.ok(box.x > 100 + 130 * 0.25 && box.x < 100 + 130 * 0.4, `x=${box.x}`);
  assert.ok(Math.abs(box.x + box.width - 230) < 0.01);
});
