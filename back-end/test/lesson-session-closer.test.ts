import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { WebSocketServer } from "ws";
import { OpenAiLessonSessionCloser } from "@/infrastructure/services/ai/openai-lesson-session-closer";

const heard: string[] = [];
const upgrades: string[] = [];
const sockets = new WebSocketServer({ noServer: true });
const server = createServer((req, res) => {
  heard.push(`${req.method} ${req.url} ${req.headers.authorization}`);
  res.writeHead(req.url?.includes("gone") ? 404 : req.url?.includes("broken") ? 500 : 200).end();
});
let closer: OpenAiLessonSessionCloser;

before(async () => {
  server.on("upgrade", (req, socket, head) => {
    upgrades.push(`${req.url} ${req.headers.authorization}`);
    const refusal = req.url?.includes("gone") ? "404 Not Found" : req.url?.includes("busy") ? "503 Busy" : "";
    if (refusal) {
      socket.end(`HTTP/1.1 ${refusal}\r\nConnection: close\r\n\r\n`);
      return;
    }
    sockets.handleUpgrade(req, socket, head, (line) => {
      line.send(JSON.stringify({ type: "session.updated" }));
      line.on("message", (message) => {
        heard.push(String(message));
        line.send(JSON.stringify({ type: "session.closed", reason: "close_requested" }));
      });
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  closer = new OpenAiLessonSessionCloser(
    { OPENAI_API_KEY: "key" },
    `ws://127.0.0.1:${port}/live`,
    `http://127.0.0.1:${port}/calls`
  );
});
after(() => {
  sockets.close();
  server.closeAllConnections();
  server.close();
});

test("a natural conversation is closed over its side line and waits for the goodbye", async () => {
  await closer.close({ line: "live", sessionId: "sess_1" });
  assert.deepEqual(upgrades, ["/live/sess_1/attach Bearer key"]);
  assert.deepEqual(heard.splice(0), ["{\"type\":\"session.close\"}"]);
});

test("a realtime call is hung up", async () => {
  await closer.close({ line: "realtime", sessionId: "rtc_1" });
  assert.deepEqual(heard.splice(0), ["POST /calls/rtc_1/hangup Bearer key"]);
});

test("a lesson that is already gone counts as closed and a real failure is reported", async () => {
  await closer.close({ line: "live", sessionId: "gone" });
  await closer.close({ line: "realtime", sessionId: "gone" });
  await assert.rejects(closer.close({ line: "live", sessionId: "busy" }), /503/);
  await assert.rejects(closer.close({ line: "realtime", sessionId: "broken" }), /500/);
});
