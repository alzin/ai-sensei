import assert from "node:assert/strict";
import { test } from "node:test";
import { AvatarVoice, type VoiceStream } from "@/services/live/AvatarVoice";
import { ReplySplitter } from "@/services/live/ReplySplitter";

const chunk = (level: number) => new Uint8Array(new Int16Array([0, level, -level, 0]).buffer);
const loud = () => chunk(9000);
const quiet = () => chunk(3);

function listenTo(chunks: Uint8Array[]) {
  const heard: string[] = [];
  const splitter = new ReplySplitter({
    say: (pcm) => void heard.push(new Int16Array(pcm.buffer)[1] > 200 ? "voice" : "quiet"),
    finish: () => void heard.push("end")
  });
  chunks.forEach((pcm) => splitter.hear(pcm));
  return { heard, splitter };
}

test("silence between replies is never sent to the avatar", () => {
  assert.deepEqual(listenTo([quiet(), quiet(), quiet(), quiet(), quiet(), quiet()]).heard, []);
});

test("a reply starts with the breath before it and ends after a pause", () => {
  const { heard } = listenTo([quiet(), quiet(), loud(), loud(), ...Array.from({ length: 9 }, quiet)]);
  assert.deepEqual(heard, ["quiet", "voice", "voice", ...Array(8).fill("quiet"), "end"]);
});

test("a short pause inside a sentence keeps the reply open", () => {
  const { heard } = listenTo([loud(), quiet(), quiet(), loud()]);
  assert.deepEqual(heard, ["voice", "quiet", "quiet", "voice"]);
});

function avatarEar(options: { failFirstWrite?: boolean } = {}) {
  const log: string[] = [];
  let opened = 0;
  let failing = options.failFirstWrite ?? false;
  const openStream = async (): Promise<VoiceStream> => {
    opened += 1;
    const name = opened;
    log.push(`open ${name}`);
    return {
      write: async () => {
        if (failing) {
          failing = false;
          throw new Error("lost");
        }
        log.push(`write ${name}`);
      },
      close: async () => void log.push(`close ${name}`)
    };
  };
  return { log, ear: { openStream, clear: async () => void log.push("clear") } };
}

test("each reply travels in its own stream, in order", async () => {
  const { log, ear } = avatarEar();
  const voice = new AvatarVoice(ear);
  voice.say(loud());
  voice.say(loud());
  voice.finish();
  voice.say(loud());
  await voice.settled();
  assert.deepEqual(log, ["open 1", "write 1", "write 1", "close 1", "open 2", "write 2"]);
});

test("cutting her short drops what was waiting and clears the avatar", async () => {
  const { log, ear } = avatarEar();
  const voice = new AvatarVoice(ear);
  voice.say(loud());
  await voice.settled();
  voice.say(loud());
  voice.say(loud());
  voice.skip();
  voice.say(loud());
  await voice.settled();
  assert.deepEqual(log, ["open 1", "write 1", "close 1", "clear", "open 2", "write 2"]);
});

test("a broken stream is replaced by a new one", async () => {
  const { log, ear } = avatarEar({ failFirstWrite: true });
  const voice = new AvatarVoice(ear);
  voice.say(loud());
  voice.say(loud());
  await voice.settled();
  assert.deepEqual(log, ["open 1", "open 2", "write 2"]);
});
