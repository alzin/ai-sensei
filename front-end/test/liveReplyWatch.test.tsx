import assert from "node:assert/strict";
import { test } from "node:test";
import { LiveReplyWatch, SPOKEN_REPLY_DROP_LIMIT } from "@/services/live/LiveReplyWatch";

type Fields = Record<string, unknown>;

const REPLY = { instructions: "Say that the river carries silt to the sea.", tool_choice: "none" };
const SILENT = false;
const STILL_HEARD = true;

function filler(id: string): Fields {
  return { type: "message", id, phase: "commentary" };
}

function answer(id: string): Fields {
  return { type: "message", id, phase: "final_answer" };
}

function watching() {
  const sent: Fields[] = [];
  const watch = new LiveReplyWatch((event) => sent.push(event));
  const begins = (responseId: string) => {
    const request = sent.filter((event) => event.type === "response.create").at(-1);
    watch.created({ id: responseId, metadata: (request?.response as Fields | undefined)?.metadata });
  };
  const sentSince = (count: number) => sent.slice(count).map((event) => event.type);
  return { watch, sent, begins, sentSince };
}

test("a spoken reply is asked for with its words and a mark to know it by", () => {
  const { watch, sent } = watching();
  watch.ask(REPLY);
  assert.deepEqual(sent, [{ type: "response.create", response: { ...REPLY, metadata: { reply: "spoken" } } }]);
});

test("a reply that opens with filler is stopped, cleared and asked for again", () => {
  const { watch, sent, begins, sentSince } = watching();
  watch.ask(REPLY);
  begins("reply-1");
  watch.itemAdded(filler("item-1"), SILENT);
  assert.deepEqual(sentSince(1), ["response.cancel", "output_audio_buffer.clear"]);
  assert.equal(watch.isDropping(), true);

  const end = watch.done({ status: "cancelled", output: [filler("item-1")] });
  assert.deepEqual(end, { askedAgain: 1, heldBack: false });
  assert.deepEqual(sent.slice(3), [
    { type: "conversation.item.delete", item_id: "item-1" },
    { type: "response.create", response: { ...REPLY, metadata: { reply: "spoken" } } }
  ]);
  assert.equal(watch.isDropping(), false);
});

test("while the teacher is still heard, the filler is stopped without cutting her off", () => {
  const { watch, begins, sentSince } = watching();
  watch.ask(REPLY);
  begins("reply-1");
  watch.itemAdded(filler("item-1"), STILL_HEARD);
  assert.deepEqual(sentSince(1), ["response.cancel"]);
  assert.equal(watch.holdsAudioStart("reply-1"), false);
  assert.equal(watch.holdsAudioEnd("reply-1"), false);
  assert.deepEqual(sentSince(1), ["response.cancel"]);
});

test("every piece of a stopped reply is taken out of the conversation", () => {
  const { watch, begins, sentSince } = watching();
  watch.ask(REPLY);
  begins("reply-1");
  watch.itemAdded(filler("item-1"), STILL_HEARD);
  watch.itemAdded(filler("item-2"), STILL_HEARD);
  watch.itemAdded(answer("item-3"), STILL_HEARD);
  assert.deepEqual(sentSince(1), ["response.cancel"]);
  assert.equal(watch.isFiller("item-1"), true);
  assert.equal(watch.isFiller("item-2"), true);
  assert.equal(watch.isFiller("item-3"), false);

  watch.done({ status: "cancelled" });
  assert.deepEqual(sentSince(2), [
    "conversation.item.delete",
    "conversation.item.delete",
    "conversation.item.delete",
    "response.create"
  ]);
});

test("a reply that opens with its answer is left alone", () => {
  const { watch, sent, begins } = watching();
  watch.ask(REPLY);
  begins("reply-1");
  watch.itemAdded(answer("item-1"), SILENT);
  assert.equal(sent.length, 1);
  assert.equal(watch.isDropping(), false);
  assert.deepEqual(watch.done({ status: "completed", output: [answer("item-1")] }), {
    askedAgain: 0,
    heldBack: false
  });
  assert.equal(sent.length, 1);
});

test("a reply that may use a tool keeps its filler", () => {
  const { watch, sent } = watching();
  watch.created({ id: "reply-1" });
  watch.itemAdded(filler("item-1"), SILENT);
  assert.deepEqual(sent, []);
  assert.equal(watch.isFiller("item-1"), false);
});

test("a reply the learner's own speech started is not taken for the one asked for", () => {
  const { watch, sent } = watching();
  watch.ask(REPLY);
  watch.created({ id: "reply-1", metadata: null });
  watch.itemAdded(filler("item-1"), SILENT);
  assert.equal(sent.length, 1);
});

test("after the limit a reply with filler is let through", () => {
  const { watch, sent, begins } = watching();
  watch.ask(REPLY);
  for (let attempt = 1; attempt <= SPOKEN_REPLY_DROP_LIMIT; attempt += 1) {
    begins(`reply-${attempt}`);
    watch.itemAdded(filler(`item-${attempt}`), STILL_HEARD);
    assert.equal(watch.done({ status: "cancelled" }).askedAgain, attempt);
  }
  const sentBefore = sent.length;
  begins("reply-last");
  watch.itemAdded(filler("item-last"), STILL_HEARD);
  assert.equal(sent.length, sentBefore);
  assert.equal(watch.isFiller("item-last"), false);
  assert.equal(watch.done({ status: "completed" }).askedAgain, 0);
});

test("a new request starts the count again", () => {
  const { watch, begins, sentSince } = watching();
  watch.ask(REPLY);
  for (let attempt = 1; attempt <= SPOKEN_REPLY_DROP_LIMIT; attempt += 1) {
    begins(`reply-${attempt}`);
    watch.itemAdded(filler(`item-${attempt}`), STILL_HEARD);
    watch.done({ status: "cancelled" });
  }
  watch.ask(REPLY);
  begins("reply-new");
  const sentBefore = sentSince(0).length;
  watch.itemAdded(filler("item-new"), STILL_HEARD);
  assert.deepEqual(sentSince(sentBefore), ["response.cancel"]);
});

test("a reply that finished with its answer before it could be stopped is kept", () => {
  const { watch, sent, begins } = watching();
  watch.ask(REPLY);
  begins("reply-1");
  watch.itemAdded(filler("item-1"), STILL_HEARD);
  watch.itemAdded(answer("item-2"), STILL_HEARD);
  const sentBefore = sent.length;

  const end = watch.done({ status: "completed", output: [filler("item-1"), answer("item-2")] });
  assert.deepEqual(end, { askedAgain: 0, heldBack: true });
  assert.equal(sent.length, sentBefore);
});

test("a reply that finished with nothing but filler is asked for again", () => {
  const { watch, begins } = watching();
  watch.ask(REPLY);
  begins("reply-1");
  watch.itemAdded(filler("item-1"), STILL_HEARD);
  assert.equal(watch.done({ status: "completed", output: [filler("item-1")] }).askedAgain, 1);
});

test("a reply whose sound was cleared is asked for again even when it finished", () => {
  const { watch, begins } = watching();
  watch.ask(REPLY);
  begins("reply-1");
  watch.itemAdded(filler("item-1"), SILENT);
  watch.itemAdded(answer("item-2"), SILENT);
  const end = watch.done({ status: "completed", output: [filler("item-1"), answer("item-2")] });
  assert.equal(end.askedAgain, 1);
});

test("the learner cutting in ends the retry", () => {
  const { watch, sent, begins } = watching();
  watch.ask(REPLY);
  begins("reply-1");
  watch.itemAdded(filler("item-1"), STILL_HEARD);
  watch.forget();
  const sentBefore = sent.length;
  assert.equal(watch.done({ status: "cancelled" }).askedAgain, 0);
  assert.equal(sent.length, sentBefore);
  assert.equal(watch.isDropping(), false);
  assert.equal(watch.holdsAudioStart("reply-1"), false);
});

test("sound that starts after the clearing is cleared again and kept from the lesson", () => {
  const { watch, sent, begins, sentSince } = watching();
  watch.ask(REPLY);
  begins("reply-1");
  assert.equal(watch.holdsAudioStart("reply-1"), false);
  watch.itemAdded(filler("item-1"), SILENT);
  const sentBefore = sent.length;

  assert.equal(watch.holdsAudioStart("reply-1"), true);
  assert.deepEqual(sentSince(sentBefore), ["output_audio_buffer.clear"]);
  assert.equal(watch.holdsAudioEnd("reply-1"), true);
  assert.equal(watch.holdsAudioEnd("reply-2"), false);
});

test("the end of a silenced reply's sound stays held once the next reply begins", () => {
  const { watch, begins } = watching();
  watch.ask(REPLY);
  begins("reply-1");
  watch.itemAdded(filler("item-1"), SILENT);
  watch.holdsAudioStart("reply-1");
  watch.done({ status: "cancelled" });
  begins("reply-2");
  assert.equal(watch.holdsAudioEnd("reply-1"), true);
  assert.equal(watch.holdsAudioStart("reply-2"), false);
  assert.equal(watch.holdsAudioEnd("reply-2"), false);
});

test("sound that starts only after the next reply began is not cleared", () => {
  const { watch, sent, begins } = watching();
  watch.ask(REPLY);
  begins("reply-1");
  watch.itemAdded(filler("item-1"), SILENT);
  watch.done({ status: "cancelled" });
  begins("reply-2");
  const sentBefore = sent.length;
  assert.equal(watch.holdsAudioStart("reply-1"), false);
  assert.equal(sent.length, sentBefore);
});

test("a sound event that names no reply is passed on", () => {
  const { watch, begins } = watching();
  watch.ask(REPLY);
  begins("reply-1");
  watch.itemAdded(filler("item-1"), SILENT);
  assert.equal(watch.holdsAudioStart(""), false);
  assert.equal(watch.holdsAudioEnd(""), false);
});

test("a cancel that came too late is not an error to report", () => {
  const { watch, begins } = watching();
  watch.ask(REPLY);
  begins("reply-1");
  assert.equal(watch.ownsError("response_cancel_not_active"), false);
  watch.itemAdded(filler("item-1"), STILL_HEARD);
  assert.equal(watch.ownsError("response_cancel_not_active"), true);
  assert.equal(watch.ownsError("rate_limit_exceeded"), false);
});
