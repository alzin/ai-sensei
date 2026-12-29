import assert from "node:assert/strict";
import { test } from "node:test";
import { StreamedReplySanitizer } from "../src/domain/logic/streamed-reply-sanitizer";

function run(chunks: string[]): string {
  const sanitizer = new StreamedReplySanitizer();
  return chunks.map((c) => sanitizer.push(c)).join("") + sanitizer.flush();
}

test("mark tags never reach the learner, even when split across chunks", () => {
  assert.equal(
    run(["Water moves in a <ma", "rk>continuous cycle</m", "ark>[[1]]: it goes from liquid"]),
    "Water moves in a continuous cycle[[1]]: it goes from liquid"
  );
});

test("an ordinary less-than sign is kept", () => {
  assert.equal(run(["2 < 3 and ", "x <y"]), "2 < 3 and x <y");
});
