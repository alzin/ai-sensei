import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { MicrophoneError, micFailure, openMicrophone } from "@/services/voice/microphoneAccess";

const AUDIO: MediaTrackConstraints = { echoCancellation: true };

interface FakeTrack {
  stopped: boolean;
  stop: () => void;
}

function fakeStream(trackCount = 1): { stream: MediaStream; tracks: FakeTrack[] } {
  const tracks: FakeTrack[] = Array.from({ length: trackCount }, () => {
    const track: FakeTrack = {
      stopped: false,
      stop: () => {
        track.stopped = true;
      }
    };
    return track;
  });
  const stream = { getAudioTracks: () => tracks, getTracks: () => tracks };
  return { stream: stream as unknown as MediaStream, tracks };
}

function browserError(name: string): Error {
  const error = new Error(name);
  error.name = name;
  return error;
}

function fakeBrowser(permission: PermissionState | null, request: () => Promise<MediaStream>): void {
  const permissions =
    permission === null
      ? undefined
      : { query: () => Promise.resolve({ state: permission }) };
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: { permissions, mediaDevices: { getUserMedia: request } }
  });
}

async function failureOf(attempt: Promise<MediaStream>): Promise<string> {
  try {
    await attempt;
  } catch (error) {
    assert.ok(error instanceof MicrophoneError);
    return error.failure;
  }
  return "opened";
}

afterEach(() => {
  Reflect.deleteProperty(globalThis, "navigator");
});

test("a refused microphone is reported as blocked", () => {
  assert.equal(micFailure(browserError("NotAllowedError")), "blocked");
  assert.equal(micFailure(browserError("SecurityError")), "blocked");
});

test("a computer with no microphone is reported as missing", () => {
  assert.equal(micFailure(browserError("NotFoundError")), "missing");
  assert.equal(micFailure(browserError("OverconstrainedError")), "missing");
});

test("a microphone another app holds is reported as unavailable", () => {
  assert.equal(micFailure(browserError("NotReadableError")), "unavailable");
  assert.equal(micFailure("something odd"), "unavailable");
});

test("an open microphone is handed back", async () => {
  const { stream } = fakeStream();
  fakeBrowser("granted", () => Promise.resolve(stream));
  assert.equal(await openMicrophone(AUDIO, 50), stream);
});

test("a browser refusal reaches the caller as blocked", async () => {
  fakeBrowser("prompt", () => Promise.reject(browserError("NotAllowedError")));
  assert.equal(await failureOf(openMicrophone(AUDIO, 50)), "blocked");
});

test("a stream with no sound track counts as a missing microphone and is closed", async () => {
  const { stream } = fakeStream(0);
  fakeBrowser("granted", () => Promise.resolve(stream));
  assert.equal(await failureOf(openMicrophone(AUDIO, 50)), "missing");
});

test("an allowed microphone that never opens is given up on", async () => {
  fakeBrowser("granted", () => new Promise<MediaStream>(() => {}));
  assert.equal(await failureOf(openMicrophone(AUDIO, 20)), "unavailable");
});

test("a microphone that opens after being given up on is closed again", async () => {
  const { stream, tracks } = fakeStream();
  fakeBrowser(
    "granted",
    () => new Promise<MediaStream>((resolve) => setTimeout(() => resolve(stream), 40))
  );
  assert.equal(await failureOf(openMicrophone(AUDIO, 10)), "unavailable");
  await new Promise((resolve) => setTimeout(resolve, 60));
  assert.equal(tracks[0]?.stopped, true);
});

test("a learner still answering the browser's question is not hurried", async () => {
  const { stream } = fakeStream();
  fakeBrowser(
    "prompt",
    () => new Promise<MediaStream>((resolve) => setTimeout(() => resolve(stream), 40))
  );
  assert.equal(await openMicrophone(AUDIO, 10), stream);
});

test("a browser that cannot say whether the microphone is allowed is not hurried", async () => {
  const { stream } = fakeStream();
  fakeBrowser(
    null,
    () => new Promise<MediaStream>((resolve) => setTimeout(() => resolve(stream), 40))
  );
  assert.equal(await openMicrophone(AUDIO, 10), stream);
});
