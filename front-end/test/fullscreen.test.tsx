import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { enterFullscreen, leaveFullscreen } from "../src/lib/fullscreen";

type Listener = (event?: { key: string }) => void;
type Answer = boolean | "later";

function fakeBrowser(answers: Answer[], alreadyFull = false) {
  const listeners = new Map<string, Set<Listener>>();
  const counts = { requests: 0, exits: 0 };
  const held: Array<() => void> = [];
  const page = {
    requestFullscreen: () => {
      const answer = answers[counts.requests] ?? false;
      counts.requests += 1;
      if (!answer) return Promise.reject(new Error("refused"));
      const open = () => {
        fakeDocument.fullscreenElement = page;
      };
      if (answer === true) {
        open();
        return Promise.resolve();
      }
      return new Promise<void>((resolve) => {
        held.push(() => {
          open();
          resolve();
        });
      });
    }
  };
  const fakeDocument = {
    documentElement: page,
    fullscreenElement: alreadyFull ? page : (null as object | null),
    exitFullscreen: () => {
      counts.exits += 1;
      fakeDocument.fullscreenElement = null;
      return Promise.resolve();
    }
  };
  const fakeWindow = {
    addEventListener: (name: string, listener: Listener) => {
      if (!listeners.has(name)) listeners.set(name, new Set());
      listeners.get(name)!.add(listener);
    },
    removeEventListener: (name: string, listener: Listener) => {
      listeners.get(name)?.delete(listener);
    }
  };
  Object.defineProperty(globalThis, "document", { value: fakeDocument, configurable: true });
  Object.defineProperty(globalThis, "window", { value: fakeWindow, configurable: true });
  return {
    counts,
    gesture: (name: string, event?: { key: string }) =>
      [...(listeners.get(name) ?? [])].forEach((listener) => listener(event)),
    grantHeld: () => held.splice(0).forEach((grant) => grant()),
    isFull: () => fakeDocument.fullscreenElement !== null,
    waiting: () => [...listeners.values()].reduce((total, group) => total + group.size, 0)
  };
}

const settled = () => new Promise<void>((resolve) => setImmediate(resolve));

afterEach(() => {
  leaveFullscreen();
  Reflect.deleteProperty(globalThis, "document");
  Reflect.deleteProperty(globalThis, "window");
});

test("full screen opens at once when the browser allows it", async () => {
  const browser = fakeBrowser([true]);
  enterFullscreen();
  await settled();
  assert.equal(browser.counts.requests, 1);
  assert.equal(browser.waiting(), 0);
});

test("a refused request is made again on the next tap", async () => {
  const browser = fakeBrowser([false, true]);
  enterFullscreen();
  await settled();
  assert.equal(browser.waiting(), 2);
  browser.gesture("click");
  await settled();
  assert.equal(browser.counts.requests, 2);
  assert.equal(browser.waiting(), 0);
});

test("a key press also makes the request again", async () => {
  const browser = fakeBrowser([false, true]);
  enterFullscreen();
  await settled();
  browser.gesture("keydown");
  await settled();
  assert.equal(browser.counts.requests, 2);
  assert.equal(browser.waiting(), 0);
});

test("the request is given up after three refused taps", async () => {
  const browser = fakeBrowser([]);
  enterFullscreen();
  await settled();
  for (let tap = 0; tap < 5; tap += 1) {
    browser.gesture("click");
    await settled();
  }
  assert.equal(browser.counts.requests, 4);
  assert.equal(browser.waiting(), 0);
});

test("leaving the lesson stops waiting for a tap", async () => {
  const browser = fakeBrowser([false, true]);
  enterFullscreen();
  await settled();
  leaveFullscreen();
  browser.gesture("click");
  await settled();
  assert.equal(browser.counts.requests, 1);
  assert.equal(browser.waiting(), 0);
});

test("nothing is asked when the page is already full screen", async () => {
  const browser = fakeBrowser([true], true);
  enterFullscreen();
  await settled();
  assert.equal(browser.counts.requests, 0);
});

test("leaving the lesson closes full screen", async () => {
  const browser = fakeBrowser([true]);
  enterFullscreen();
  await settled();
  leaveFullscreen();
  assert.equal(browser.counts.exits, 1);
});

test("pressing Escape does not use up a retry", async () => {
  const browser = fakeBrowser([false, true]);
  enterFullscreen();
  await settled();
  for (let press = 0; press < 5; press += 1) browser.gesture("keydown", { key: "Escape" });
  await settled();
  assert.equal(browser.counts.requests, 1);
  assert.equal(browser.waiting(), 2);
  browser.gesture("click");
  await settled();
  assert.equal(browser.counts.requests, 2);
});

test("full screen granted after the lesson was left is closed again", async () => {
  const browser = fakeBrowser(["later"]);
  enterFullscreen();
  leaveFullscreen();
  browser.grantHeld();
  await settled();
  assert.equal(browser.counts.exits, 1);
  assert.equal(browser.isFull(), false);
});

test("a refusal that arrives after the lesson was left is not retried", async () => {
  const browser = fakeBrowser([false]);
  enterFullscreen();
  leaveFullscreen();
  await settled();
  assert.equal(browser.waiting(), 0);
});
