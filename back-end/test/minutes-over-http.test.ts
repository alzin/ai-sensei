import assert from "node:assert/strict";
import type { Server as HttpServer } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { MinutesFinishedError } from "@/domain/errors/app-error";
import { BillingController } from "@/infrastructure/http/controllers/billing.controller";
import { DuplexController } from "@/infrastructure/http/controllers/duplex.controller";
import { LessonsController } from "@/infrastructure/http/controllers/lessons.controller";
import { buildOnlyUncounted, buildRequireMinutes } from "@/infrastructure/http/middleware/require-minutes";

const LESSON = "3f0c2a52-6d3a-4f7e-9a53-0d5f5b1c2d11";
const received: { body: unknown; signature: string }[] = [];
const starts: unknown[] = [];
const meter = {
  isFree: async () => false,
  needMinutes: async () => {
    throw new MinutesFinishedError();
  },
  start: async (_userId: string, lesson: unknown, connect: () => Promise<unknown>) => {
    starts.push(lesson);
    return { answer: await connect(), counted: { lessonId: LESSON, secondsLeft: 480 } };
  },
  beat: async (_userId: string, lessonId: string) => ({ state: lessonId === LESSON ? "running" : "over", secondsLeft: 460 })
} as never;
const shop = {
  receive: async (body: unknown, signature: string) => void received.push({ body, signature }),
  buy: async (request: unknown) => `bought ${JSON.stringify(request)}`
} as never;
const unusedController = new Proxy({}, { get: () => () => undefined }) as never;
const quiet = { info: () => undefined, error: () => undefined } as never;
let http: HttpServer;
let address = "";

before(async () => {
  for (const name of ["OPENAI_API_KEY", "GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "GOOGLE_CALLBACK_URL", "JWT_ACCESS_SECRET", "JWT_REFRESH_SECRET"]) {
    process.env[name] ??= "test";
  }
  const { Server } = await import("@/infrastructure/http/server");
  const duplex = new DuplexController(
    { execute: async () => ({ sessionId: "sess", answerSdp: "v=0 answer", model: "m" }) } as never,
    { execute: async () => "next" } as never,
    unusedController,
    meter
  );
  const server = new Server(0, {
    documents: unusedController,
    chat: unusedController,
    live: unusedController,
    book: unusedController,
    transcription: unusedController,
    auth: unusedController,
    internal: unusedController,
    duplex,
    lessons: new LessonsController(meter),
    billing: new BillingController(shop),
    requireMinutes: buildRequireMinutes(meter),
    onlyUncounted: buildOnlyUncounted(meter),
    requireAuth: (req, _res, next) => {
      (req as { auth?: unknown }).auth = { userId: "u" };
      next();
    },
    requireWorkerToken: (_req, _res, next) => next(),
    logger: quiet
  });
  http = server.getApp().listen(0, "127.0.0.1");
  await new Promise((resolve) => http.once("listening", resolve));
  address = `http://127.0.0.1:${(http.address() as AddressInfo).port}`;
});
after(() => {
  http.closeAllConnections();
  http.close();
});

function post(path: string, body: unknown, headers: Record<string, string> = {}) {
  return fetch(`${address}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body)
  });
}

test("Stripe's message reaches the shop byte for byte", async () => {
  const text = "{ \"type\":  \"invoice.paid\" }";
  const reply = await post("/api/billing/webhook", text, { "stripe-signature": "t=1" });
  assert.equal(reply.status, 200);
  assert.equal(String(received[0]!.body), text);
  assert.equal(received[0]!.signature, "t=1");
});

test("a lesson start answers with the lesson and the seconds left", async () => {
  const reply = await post("/api/live/duplex/session", {
    documentId: "d",
    selectedPages: [1],
    teacher: "claire",
    continues: LESSON,
    sdp: "v=0 offer"
  });
  assert.deepEqual(await reply.json(), {
    sessionId: "sess",
    sdp: "v=0 answer",
    counted: { lessonId: LESSON, secondsLeft: 480 }
  });
  assert.deepEqual(starts, [{ line: "live", wantsVideo: true, continues: LESSON }]);
  assert.equal((await post(`/api/live/lessons/${LESSON}/beat`, {})).status, 200);
  assert.equal((await post("/api/live/lessons/not-a-lesson/beat", {})).status, 404);
});

test("finished minutes are told apart from other refusals", async () => {
  const move = await post("/api/live/duplex/move", {});
  assert.equal(move.status, 402);
  assert.equal(((await move.json()) as { code: string }).code, "MINUTES_FINISHED");
  assert.equal((await post("/api/live/book", {})).status, 402);
  assert.equal((await post("/api/chat", {})).status, 404);
});

test("only known offers and currencies reach the shop", async () => {
  const good = await post("/api/billing/checkout", { offer: "pass", currency: "jpy", language: "ja" });
  assert.match(((await good.json()) as { url: string }).url, /"offer":"pass","currency":"jpy","language":"ja"/);
  assert.equal((await post("/api/billing/checkout", { offer: "gold", currency: "jpy" })).status, 400);
  assert.equal((await post("/api/billing/checkout", { offer: "pass", currency: "eur" })).status, 400);
  assert.equal((await post("/api/billing/confirm", { checkoutId: "../customers" })).status, 400);
});
