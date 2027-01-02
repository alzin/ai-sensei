import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { brainAmong, brainName, offeredBrain } from "@/lib/lessonBrain";

describe("the teacher's brain", () => {
  it("is shown by a readable name", () => {
    assert.equal(brainName("gpt-5.4-mini"), "GPT-5.4 Mini");
    assert.equal(brainName("gpt-5.4"), "GPT-5.4");
    assert.equal(brainName("gpt-6-luna"), "GPT-6 Luna");
    assert.equal(brainName("gpt-6.3-astra"), "GPT-6.3 Astra");
    assert.equal(brainName("o3"), "O3");
  });

  it("is only sent when the server offers it", () => {
    assert.equal(offeredBrain("gpt-6-luna", ["gpt-5.4-mini", "gpt-6-luna"]), "gpt-6-luna");
    assert.equal(offeredBrain("gpt-6-luna", ["gpt-5.4-mini"]), undefined);
    assert.equal(offeredBrain("", []), undefined);
  });

  it("falls back to the first one offered", () => {
    assert.equal(brainAmong("gpt-6-luna", ["gpt-5.4-mini", "gpt-6-luna"]), "gpt-6-luna");
    assert.equal(brainAmong("gpt-old", ["gpt-5.4-mini", "gpt-6-luna"]), "gpt-5.4-mini");
    assert.equal(brainAmong("gpt-6-luna", []), "");
  });
});
