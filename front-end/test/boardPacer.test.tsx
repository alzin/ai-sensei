import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import { BoardPacer } from "@/services/live/BoardPacer";

const CYCLE = ["Evaporation", "Condensation", "Rain"];

describe("drawing in step with the teacher's voice", () => {
  let clock = 0;
  let shown: number[] = [];
  let pacer: BoardPacer;

  const pass = (ms: number) => {
    for (let waited = 0; waited < ms; waited += 20) {
      clock += 20;
      mock.timers.tick(20);
    }
  };

  beforeEach(() => {
    mock.timers.enable({ apis: ["setInterval"] });
    clock = 0;
    shown = [];
    pacer = new BoardPacer(
      (_, pieces) => shown.push(pieces),
      () => clock
    );
  });

  afterEach(() => {
    pacer.finish();
    mock.timers.reset();
  });

  it("waits for her to reach each piece", () => {
    pacer.follow("b1", CYCLE);
    pacer.audioStarted();
    pacer.words("Look at the first box: the sun lifts water up as vapour, that is evaporation. ");
    pacer.words("High up the vapour cools, and condensation makes clouds. ");
    pacer.words("When the drops grow heavy they fall as rain.");
    pass(7000);
    assert.deepEqual(shown, []);
    pass(1500);
    assert.deepEqual(shown, [2]);
    pass(4500);
    assert.deepEqual(shown, [2, 3]);
  });

  it("stops waiting for a word that never comes", () => {
    pacer.follow("b1", CYCLE);
    pacer.audioStarted();
    pacer.words("One two three. ".repeat(40) + "condensation");
    pass(7000);
    assert.deepEqual(shown, []);
    pass(1500);
    assert.deepEqual(shown, [2]);
  });

  it("does not hold a piece back for a word that belongs to a later piece", () => {
    pacer.follow("b1", ["Old Mill", "Stone Arch", "High Span", "Footbridge"]);
    pacer.audioStarted();
    pacer.words("Each bar stands for one of them. " + "Look closely at them all. ".repeat(6) + "The third is higher.");
    pass(3000);
    assert.deepEqual(shown, [2]);
  });

  it("keeps drawing when she says nothing that matches", () => {
    pacer.follow("b1", CYCLE);
    pacer.audioStarted();
    pacer.words("Let us go through this slowly, one part after another, together.");
    pass(2400);
    assert.deepEqual(shown, []);
    pass(600);
    assert.deepEqual(shown, [2]);
  });

  it("does not hold back a piece that has no word of its own", () => {
    pacer.follow("b1", ["Router", "Routers", "Server"]);
    pacer.audioStarted();
    pacer.words("Packets hop along. " + "And on and on they go. ".repeat(8) + "At last the server answers.");
    pass(3000);
    assert.deepEqual(shown, [2]);
  });

  it("draws by itself when there is no voice", () => {
    pacer.follow("b1", CYCLE);
    pass(3800);
    assert.deepEqual(shown, []);
    pass(400);
    assert.deepEqual(shown, [2]);
    pass(1000);
    assert.deepEqual(shown, [2, 3]);
  });

  it("finishes the drawing soon after she stops talking", () => {
    pacer.follow("b1", ["Spring", "Stream", "River", "Delta"]);
    pacer.audioStarted();
    pacer.words("Here is the whole journey.");
    pass(800);
    pacer.audioFinished();
    pass(1000);
    assert.deepEqual(shown, [2, 3, 4]);
  });

  it("shows everything at once when she is interrupted or a new drawing starts", () => {
    pacer.follow("b1", CYCLE);
    pacer.follow("b2", CYCLE);
    assert.deepEqual(shown, [3]);
    pacer.finish();
    assert.deepEqual(shown, [3, 3]);
  });

  it("does not time a drawing by the sentence she was already saying", () => {
    pacer.audioStarted();
    pass(3000);
    pacer.follow("b1", CYCLE);
    pacer.words("and condensation and rain come later");
    pass(1500);
    assert.deepEqual(shown, []);
  });
});
