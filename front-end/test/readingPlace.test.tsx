import assert from "node:assert/strict";
import { test } from "node:test";
import { placeAt, scrollTopFor } from "@/lib/readingPlace";

function book(pageHeight: number, pages = 6) {
  return Array.from({ length: pages }, (_, index) => ({
    offsetTop: index * (pageHeight + 12),
    offsetHeight: pageHeight
  }));
}

test("the same spot on the same page stays in view when the pages change size", () => {
  const narrow = book(1000);
  const wide = book(1500);
  const place = placeAt(narrow, 3 * 1012 + 250);
  assert.deepEqual(place, { index: 3, share: 0.25 });
  assert.equal(scrollTopFor(place!, wide), 3 * 1512 + 375);
});

test("the gap between two pages counts as the end of the page above", () => {
  assert.deepEqual(placeAt(book(1000), 1006), { index: 0, share: 1 });
});

test("a book that is not laid out yet has no place to keep", () => {
  assert.equal(placeAt([], 500), null);
  assert.equal(placeAt([null, null], 500), null);
  assert.equal(scrollTopFor({ index: 2, share: 0.5 }, [null]), null);
});
