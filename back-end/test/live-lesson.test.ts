import assert from "node:assert/strict";
import { test } from "node:test";

import {
  describeLiveHealth,
  RecordLiveHealthUseCase,
  type LiveHealthInput
} from "@/application/use-cases/live/record-live-health.use-case";
import { RecordLiveUsageUseCase } from "@/application/use-cases/live/record-live-usage.use-case";
import { ResolveLiveHighlightUseCase } from "@/application/use-cases/live/resolve-live-highlight.use-case";
import { StartAvatarSessionUseCase } from "@/application/use-cases/live/start-avatar-session.use-case";
import { StartLiveLessonUseCase } from "@/application/use-cases/live/start-live-lesson.use-case";
import { BOARD_SKETCH_TOOL, LIVE_LESSON_TOOLS } from "@/config/live-lesson.config";
import { MODEL_PRICING } from "@/config/pricing.config";
import {
  buildLiveTutorInstructions,
  buildTutorInstructions,
  liveVoiceOf,
  type LiveTeacher
} from "@/config/prompt.config";
import type { DocumentPage, DocumentRecord } from "@/domain/entities/document";
import { NotFoundError } from "@/domain/errors/app-error";
import { CitationResolver } from "@/domain/logic/citation/citation-resolver";
import { DocumentReferenceFactory } from "@/domain/logic/citation/document-reference-factory";
import { PassageFinder } from "@/domain/logic/citation/passage-finder";
import { QuoteLocator } from "@/domain/logic/citation/quote-locator";
import { ReferenceSelector } from "@/domain/logic/citation/reference-selector";
import { TextNormalizer } from "@/domain/logic/citation/text-normalizer";
import { TokenSimilarity } from "@/domain/logic/citation/token-similarity";
import { CostCalculator } from "@/domain/logic/cost/cost-calculator";
import type { DocumentRepository } from "@/domain/repositories/document-repository";
import type { AiUsage } from "@/domain/services/ai-usage";
import { VIDEO_TEACHERS, type VideoTeacher } from "@/domain/services/avatar-session-service";
import type { LiveSessionRequest, LiveSessionService } from "@/domain/services/live-session-service";
import type { Logger } from "@/domain/services/logger";
import { LiveController } from "@/infrastructure/http/controllers/live.controller";
import { HiggsAvatarSessionService } from "@/infrastructure/services/ai/higgs-avatar-session.service";
import jwt from "jsonwebtoken";
import {
  buildAvatarSessionRequest,
  SimliAvatarSessionService
} from "@/infrastructure/services/ai/simli-avatar-session.service";

const silent: Logger = {
  info: () => undefined,
  warn: () => undefined,
  error: () => undefined,
  detail: () => undefined,
  preview: (text) => text,
  scope: () => silent
};

const document = {
  id: "doc-1",
  userId: "user-1",
  pageCount: 10,
  storagePath: "user-1/doc-1.pdf"
} as DocumentRecord;

const repository = {
  findById: async (id: string) => (id === document.id ? document : null)
} as unknown as DocumentRepository;

const waterPage: DocumentPage = {
  pageNumber: 3,
  text: "Heat from the sun causes evaporation, turning liquid water into vapour."
};

function pageLoader(pages: DocumentPage[]) {
  const requested: number[][] = [];
  return {
    requested,
    execute: async (input: { pageNumbers: number[] }) => {
      requested.push(input.pageNumbers);
      return pages.filter((page) => input.pageNumbers.includes(page.pageNumber));
    }
  };
}

function sessionService(enabled: boolean) {
  const requests: LiveSessionRequest[] = [];
  const service: LiveSessionService = {
    enabled,
    model: enabled ? "gpt-realtime-2.1-mini" : "",
    createSession: async (request) => {
      requests.push(request);
      return { clientSecret: "ek_test", expiresAt: 123, model: "gpt-realtime-2.1-mini" };
    }
  };
  return { service, requests };
}

test("audio tokens are priced at the audio rate and text tokens at the text rate", () => {
  const calculator = new CostCalculator(MODEL_PRICING);
  const usd = calculator.usd({
    model: "gpt-realtime-2.1-mini",
    inputTokens: 1_000_000,
    cachedInputTokens: 500_000,
    outputTokens: 1_000_000,
    audio: { inputTokens: 1_000_000, cachedInputTokens: 1_000_000, outputTokens: 1_000_000 }
  });
  const text = 0.5 * 0.6 + 0.5 * 0.06 + 2.4;
  const audio = 0.3 + 20;
  assert.ok(Math.abs(usd - (text + audio)) < 1e-9);
});

test("a model without audio rates keeps its text-only price", () => {
  const calculator = new CostCalculator(MODEL_PRICING);
  const usd = calculator.usd({ model: "gpt-5.4-mini", inputTokens: 1_000_000, outputTokens: 0 });
  assert.equal(usd, 0.25);
});

test("the live prompt uses tools in place of text markers and carries the lesson", () => {
  const live = buildLiveTutorInstructions({
    allowAsking: true,
    teacher: "human",
    language: "ja",
    lessonMaterial: "===== PAGE 3 =====\nwater"
  });
  assert.match(live, /show_on_page/);
  assert.match(live, /end_lesson/);
  assert.match(live, /Start the lesson in Japanese/);
  assert.match(live, /your name is Mira/);
  assert.match(live, /===== PAGE 3 =====\nwater/);
  assert.doesNotMatch(live, /\[\[ASK\]\]|\[\[END\]\]|CITATIONS:/);
});

test("the live prompt teaches with the board and a predict, show, try loop", () => {
  const live = buildLiveTutorInstructions({
    allowAsking: true,
    teacher: "classic",
    language: "en",
    lessonMaterial: "===== PAGE 3 =====\nwater"
  });
  for (const tool of [
    "board_write",
    "board_diagram",
    "board_pattern",
    "board_code",
    "board_question",
    "board_table",
    "board_math",
    "board_graph",
    "teach_step",
    "draw_idea"
  ]) {
    assert.match(live, new RegExp(tool));
  }
  assert.doesNotMatch(live, /board_sketch/);
  assert.match(live, /THE NEXT STEP/);
  assert.match(live, /then the hint from your notes, word for word; then the same question again in the same words/);
  assert.match(live, /never explain towards it, and never offer it as one of several choices/);
  assert.match(live, /When your notes have no hint, do not make one up/);
  assert.match(live, /You say the hint once only\. When they miss again after it, do not repeat the hint: tell them the right answer kindly/);
  assert.match(live, /keep its answer out of everything you say and out of what you ask draw_idea for/);
  assert.match(live, /Stay with the idea the question is about/);
  assert.match(live, /A later message that starts with \[Teacher's note\] also comes from the app/);
  assert.ok(live.indexOf("BEFORE EVERY TURN") > live.indexOf("===== PAGE 3 ====="));
  assert.match(live, /never read the page aloud/i);
  assert.match(live, /\[Board\]/);
  assert.doesNotMatch(live, /BOARD_QUESTION_LINE/);
  assert.doesNotMatch(live, /end with a soft check/);
});

test("a learner who only listens gets no question cards", () => {
  const live = buildLiveTutorInstructions({
    allowAsking: false,
    teacher: "classic",
    language: "en",
    lessonMaterial: "===== PAGE 3 =====\nwater"
  });
  assert.match(live, /Never call board_question/);
  assert.match(live, /board_diagram/);
  assert.doesNotMatch(live, /START THE LESSON|must think about/);
  assert.doesNotMatch(live, /BOARD_QUESTION_LINE/);
});

test("every live tool the page can draw is offered to the teacher", () => {
  const names = LIVE_LESSON_TOOLS.map((tool) => tool.name);
  assert.deepEqual(names, [
    "teach_step",
    "draw_idea",
    "show_on_page",
    "board_write",
    "board_diagram",
    "board_pattern",
    "board_code",
    "board_question",
    "board_table",
    "board_math",
    "board_graph",
    "open_chapter",
    "end_lesson"
  ]);
});

test("the teacher is told to mark sparingly and to speak in the order she drew", () => {
  const live = buildLiveTutorInstructions({
    allowAsking: true,
    teacher: "classic",
    language: "en",
    lessonMaterial: "===== PAGE 3 =====\nwater"
  });
  assert.match(live, /piece by piece/);
  assert.match(live, /sparingly/);
  assert.match(live, /Use only numbers that are in the material/);
});

test("every board tool with a list names its parts in the order they are explained", () => {
  const described = JSON.stringify(LIVE_LESSON_TOOLS);
  for (const name of ["board_table", "board_math"]) {
    const tool = LIVE_LESSON_TOOLS.find((candidate) => candidate.name === name);
    assert.match(JSON.stringify(tool), /in the order you will explain them/);
  }
  assert.match(JSON.stringify(BOARD_SKETCH_TOOL), /in the order you will explain them/);
  assert.match(described, /counting from 1/);
});

test("the video teacher has her own name in the live prompt", () => {
  const live = buildLiveTutorInstructions({
    allowAsking: true,
    teacher: "video",
    language: "en",
    lessonMaterial: ""
  });
  assert.match(live, /your name is Emi/);
  assert.doesNotMatch(live, /Mira/);
});

test("each video teacher speaks as themselves", () => {
  const introduced = (teacher: LiveTeacher) =>
    buildLiveTutorInstructions({ allowAsking: true, teacher, language: "ar", lessonMaterial: "" });
  assert.match(introduced("claire"), /You are a woman, and your name is Claire\..*feminine forms/);
  assert.match(introduced("james"), /You are a man, and your name is James\..*masculine forms/);
  assert.doesNotMatch(introduced("james"), /feminine/);
});

test("each teacher has a fitting voice", () => {
  const voices = { default: "cedar", female: "coral", male: "ash" };
  assert.equal(liveVoiceOf("classic", voices), "cedar");
  assert.equal(liveVoiceOf("human", voices), "coral");
  assert.equal(liveVoiceOf("video", voices), "coral");
  assert.equal(liveVoiceOf("claire", voices), "coral");
  assert.equal(liveVoiceOf("james", voices), "ash");
});

test("the live prompt has no start-language line when the learner picked none", () => {
  const live = buildLiveTutorInstructions({
    allowAsking: false,
    teacher: "classic",
    language: "",
    lessonMaterial: ""
  });
  assert.doesNotMatch(live, /Start the lesson in/);
  assert.match(live, /CONTINUE/);
});

test("the spoken-reply prompt still asks for its text markers", () => {
  const chain = buildTutorInstructions({ allowAsking: true, teacher: "classic" });
  assert.match(chain, /\[\[ASK\]\]/);
  assert.match(chain, /\[\[END\]\]/);
  assert.match(chain, /CITATIONS:/);
  assert.doesNotMatch(chain, /show_on_page/);
});

test("starting a live lesson is refused while the live mode is switched off", async () => {
  const { service, requests } = sessionService(false);
  const useCase = new StartLiveLessonUseCase(
    repository,
    pageLoader([waterPage]),
    service,
    { default: "cedar", female: "coral", male: "ash" },
    silent
  );
  await assert.rejects(
    useCase.execute({ userId: "user-1", documentId: "doc-1", selectedPages: [3], language: "" }),
    NotFoundError
  );
  assert.equal(requests.length, 0);
});

test("a live lesson loads the chosen pages and picks the teacher's voice", async () => {
  const { service, requests } = sessionService(true);
  const loader = pageLoader([waterPage]);
  const useCase = new StartLiveLessonUseCase(
    repository,
    loader,
    service,
    { default: "cedar", female: "coral", male: "ash" },
    silent
  );

  const credentials = await useCase.execute({
    userId: "user-1",
    documentId: "doc-1",
    selectedPages: [3, 3, 99, 0],
    language: "en",
    teacher: "human"
  });

  assert.equal(credentials.clientSecret, "ek_test");
  assert.deepEqual(loader.requested, [[3]]);
  assert.equal(requests[0]!.voice, "coral");
  assert.equal(requests[0]!.language, "en");
  assert.match(requests[0]!.instructions, /===== PAGE 3 =====/);
  assert.match(requests[0]!.instructions, /Heat from the sun/);
});

test("a live lesson for an unknown document is refused", async () => {
  const { service } = sessionService(true);
  const useCase = new StartLiveLessonUseCase(
    repository,
    pageLoader([waterPage]),
    service,
    { default: "cedar", female: "coral", male: "ash" },
    silent
  );
  await assert.rejects(
    useCase.execute({ userId: "user-1", documentId: "missing", selectedPages: [1], language: "" }),
    NotFoundError
  );
});

function highlightUseCase() {
  const normalizer = new TextNormalizer();
  const locator = new QuoteLocator(normalizer, new TokenSimilarity());
  const selector = new ReferenceSelector(
    new CitationResolver(locator, normalizer),
    new DocumentReferenceFactory()
  );
  return new ResolveLiveHighlightUseCase(
    repository,
    pageLoader([waterPage]),
    new PassageFinder(selector, normalizer),
    silent
  );
}

test("a quote the teacher points at resolves to its place on the page", async () => {
  const reference = await highlightUseCase().execute({
    userId: "user-1",
    documentId: "doc-1",
    selectedPages: [3],
    pageNumber: 3,
    quote: "turning liquid water into vapour"
  });
  assert.equal(reference?.pageNumber, 3);
  assert.equal(reference?.citations[0]?.quote, "turning liquid water into vapour");
});

test("a quote that is not on the page gives no highlight", async () => {
  const reference = await highlightUseCase().execute({
    userId: "user-1",
    documentId: "doc-1",
    selectedPages: [3],
    pageNumber: 3,
    quote: "photosynthesis happens in chloroplasts"
  });
  assert.equal(reference, null);
});

test("live usage is recorded with text and audio apart, counting spoken turns", async () => {
  const tracked: { usage: AiUsage; countAsQuestion?: boolean }[] = [];
  const tracker = {
    track: async (_user: string, usage: AiUsage, options?: { countAsQuestion?: boolean }) => {
      tracked.push({ usage, countAsQuestion: options?.countAsQuestion });
    }
  };
  const useCase = new RecordLiveUsageUseCase(sessionService(true).service, tracker);

  await useCase.execute({
    userId: "user-1",
    textInputTokens: 632,
    cachedTextInputTokens: 576,
    textOutputTokens: 161,
    audioInputTokens: 40,
    cachedAudioInputTokens: 0,
    audioOutputTokens: 465
  });
  await useCase.execute({
    userId: "user-1",
    textInputTokens: 583,
    cachedTextInputTokens: 0,
    textOutputTokens: 116,
    audioInputTokens: 0,
    cachedAudioInputTokens: 0,
    audioOutputTokens: 0
  });

  assert.deepEqual(tracked[0]!.usage, {
    model: "gpt-realtime-2.1-mini",
    inputTokens: 632,
    cachedInputTokens: 576,
    outputTokens: 161,
    audio: { inputTokens: 40, cachedInputTokens: 0, outputTokens: 465 }
  });
  assert.equal(tracked[0]!.countAsQuestion, true);
  assert.equal(tracked[1]!.countAsQuestion, false);
});

test("live usage is ignored while the live mode is switched off", async () => {
  const tracked: AiUsage[] = [];
  const tracker = {
    track: async (_user: string, usage: AiUsage) => {
      tracked.push(usage);
    }
  };
  const useCase = new RecordLiveUsageUseCase(sessionService(false).service, tracker);
  await useCase.execute({
    userId: "user-1",
    textInputTokens: 1,
    cachedTextInputTokens: 0,
    textOutputTokens: 1,
    audioInputTokens: 0,
    cachedAudioInputTokens: 0,
    audioOutputTokens: 1
  });
  assert.equal(tracked.length, 0);
});

const QUIET_LESSON: LiveHealthInput = {
  kind: "unheard",
  detail: "",
  gainControl: "on",
  listenedSeconds: 92,
  audibleSeconds: 14,
  silentSeconds: 0,
  peakLevel: 0.031,
  speechLevel: 0.0124,
  heardTurns: 1,
  unheard: 3
};

function recordingLogger() {
  const lines: { level: string; scope: string; message: string }[] = [];
  const scoped = (scope: string): Logger => ({
    info: (message) => void lines.push({ level: "info", scope, message }),
    warn: (message) => void lines.push({ level: "warn", scope, message }),
    error: (message) => void lines.push({ level: "error", scope, message }),
    detail: () => undefined,
    preview: (text) => text,
    scope: (name) => scoped(name)
  });
  return { lines, logger: scoped("") };
}

test("a live health report says what the teacher received from the microphone", () => {
  assert.equal(
    describeLiveHealth(QUIET_LESSON),
    "learner audible but not heard · heard 1 turns · unheard 3 · " +
      "listened 92s (audible 14s, silent 0s) · level peak 0.0310 speech 0.0124 · gain on"
  );
  assert.match(
    describeLiveHealth({ ...QUIET_LESSON, kind: "error", detail: "session_expired" }),
    /^realtime error \(session_expired\) · /
  );
  assert.match(
    describeLiveHealth({ ...QUIET_LESSON, kind: "reconnected", detail: "1 of 3 after content_filter" }),
    /^lesson reconnected \(1 of 3 after content_filter\) · /
  );
});

test("hearing problems are logged as warnings and lesson summaries as information", () => {
  const { lines, logger } = recordingLogger();
  const useCase = new RecordLiveHealthUseCase(logger);
  useCase.execute(QUIET_LESSON);
  useCase.execute({ ...QUIET_LESSON, kind: "summary" });
  assert.deepEqual(
    lines.map((line) => [line.level, line.scope]),
    [
      ["warn", "live"],
      ["info", "live"]
    ]
  );
});

test("the live config tells the page when live lessons are the only mode", async () => {
  const unused = null as never;
  const controller = new LiveController(
    { enabled: true, only: true, avatar: false },
    unused,
    unused,
    unused,
    unused,
    unused
  );
  let sent: unknown;
  await controller.config(unused, { json: (body: unknown) => void (sent = body) } as never);
  assert.deepEqual(sent, { enabled: true, only: true, avatar: false });
});

test("the video teacher is off until both its key and its face are set", () => {
  const withKeyOnly = new SimliAvatarSessionService({ SIMLI_API_KEY: "key", SIMLI_FACE_ID: "" });
  const withBoth = new SimliAvatarSessionService({ SIMLI_API_KEY: "key", SIMLI_FACE_ID: "face" });
  assert.equal(withKeyOnly.enabled, false);
  assert.equal(withBoth.enabled, true);
});

test("a video teacher session is capped in length and in idle time", () => {
  const request = buildAvatarSessionRequest("face-1");
  assert.equal(request.faceId, "face-1");
  assert.equal(request.handleSilence, false);
  assert.equal(request.maxSessionLength, 3600);
  assert.equal(request.maxIdleTime, 300);
});

const roomSettings = {
  BOSON_API_KEY: "boson",
  BOSON_AVATAR_ID: "face-2",
  LIVEKIT_URL: "wss://rooms.test",
  LIVEKIT_API_KEY: "rooms",
  LIVEKIT_API_SECRET: "a-secret-used-only-in-this-test"
};

async function withFetch<T>(answer: typeof fetch, run: () => Promise<T>): Promise<T> {
  const original = globalThis.fetch;
  globalThis.fetch = answer;
  try {
    return await run();
  } finally {
    globalThis.fetch = original;
  }
}

test("the room based video teacher is off until every setting is there", () => {
  assert.equal(new HiggsAvatarSessionService(roomSettings).enabled, true);
  assert.equal(new HiggsAvatarSessionService({ ...roomSettings, LIVEKIT_API_SECRET: "" }).enabled, false);
  assert.equal(new HiggsAvatarSessionService({ ...roomSettings, BOSON_AVATAR_ID: "" }).enabled, false);
});

test("the avatar and the lesson meet in one private room with separate passes", async () => {
  let asked: Record<string, any> = {};
  const session = await withFetch(
    (async (_url: unknown, init: RequestInit) => {
      asked = JSON.parse(String(init.body));
      return new Response(JSON.stringify({ id: "avrt_1", status: "active" }), { status: 201 });
    }) as typeof fetch,
    () => new HiggsAvatarSessionService(roomSettings).createSession("video")
  );
  assert.ok("room" in session);
  const lessonPass = jwt.verify(session.room.token, roomSettings.LIVEKIT_API_SECRET) as Record<string, any>;
  const avatarPass = jwt.verify(
    asked.transport.participant_token,
    roomSettings.LIVEKIT_API_SECRET
  ) as Record<string, any>;
  assert.equal(session.room.sessionId, "avrt_1");
  assert.equal(lessonPass.video.room, asked.transport.room_name);
  assert.equal(avatarPass.video.room, asked.transport.room_name);
  assert.equal(lessonPass.sub, asked.transport.publisher_identity);
  assert.equal(avatarPass.sub, session.room.avatarIdentity);
  assert.equal(lessonPass.video.canPublish, false);
  assert.equal(asked.avatar_id, "face-2");
  assert.equal(asked.max_duration_seconds, 1800);
  assert.equal(avatarPass.kind, "agent");
  assert.equal(lessonPass.kind, undefined);
  for (const pass of [avatarPass, lessonPass]) {
    assert.deepEqual(pass.roomConfig, {
      name: asked.transport.room_name,
      emptyTimeout: 30,
      departureTimeout: 10
    });
  }
});

test("each video teacher arrives with their own face", async () => {
  const faces: string[] = [];
  const service = new HiggsAvatarSessionService(roomSettings);
  await withFetch(
    (async (_url: unknown, init: RequestInit) => {
      faces.push(JSON.parse(String(init.body)).avatar_id);
      return new Response(JSON.stringify({ id: "avrt_1" }), { status: 201 });
    }) as typeof fetch,
    async () => {
      for (const teacher of VIDEO_TEACHERS) await service.createSession(teacher);
    }
  );
  assert.deepEqual(faces, ["face-2", "builtin_claire_v1", "builtin_james_v1"]);
});

function refused(code: string): Response {
  return new Response(JSON.stringify({ error: { type: "rate_limit_error", code } }), { status: 429 });
}

test("a teacher asked for too soon after another one still arrives", async () => {
  const answers = [
    refused("rate_limit_exceeded"),
    refused("capacity_exhausted"),
    new Response(JSON.stringify({ id: "avrt_2" }), { status: 201 })
  ];
  const session = await withFetch(
    (async () => answers.shift()) as unknown as typeof fetch,
    () => new HiggsAvatarSessionService(roomSettings, [0, 0]).createSession("claire")
  );
  assert.ok("room" in session);
  assert.equal(session.room.sessionId, "avrt_2");
});

test("the wait for a teacher ends, and used up credit is not asked for twice", async () => {
  const asked: Record<string, number> = {};
  for (const code of ["rate_limit_exceeded", "insufficient_quota"]) {
    asked[code] = 0;
    const alwaysRefused = (async () => {
      asked[code] += 1;
      return refused(code);
    }) as typeof fetch;
    await assert.rejects(
      () => withFetch(alwaysRefused, () => new HiggsAvatarSessionService(roomSettings, [0, 0]).createSession("james")),
      new RegExp(code)
    );
  }
  assert.deepEqual(asked, { rate_limit_exceeded: 3, insufficient_quota: 1 });
});

test("releasing an avatar that already left is not an error", async () => {
  const service = new HiggsAvatarSessionService(roomSettings);
  const answer = (status: number) => (async () => new Response(null, { status })) as typeof fetch;
  await withFetch(answer(404), () => service.endSession("avrt_1"));
  await assert.rejects(() => withFetch(answer(500), () => service.endSession("avrt_1")));
});

test("a video teacher session is refused while the video teacher is switched off", async () => {
  const off = { enabled: false, createSession: async () => ({ sessionToken: "never" }) };
  const useCase = new StartAvatarSessionUseCase(off, { enabled: true }, silent);
  await assert.rejects(() => useCase.execute({ userId: "user-1" }), NotFoundError);
});

test("a video teacher session is refused while live lessons are switched off", async () => {
  let created = 0;
  const on = {
    enabled: true,
    createSession: async () => {
      created += 1;
      return { sessionToken: "never" };
    }
  };
  const useCase = new StartAvatarSessionUseCase(on, { enabled: false }, silent);
  await assert.rejects(() => useCase.execute({ userId: "user-1" }), NotFoundError);
  assert.equal(created, 0);
});

test("a video teacher session hands the page its token", async () => {
  const on = { enabled: true, createSession: async () => ({ sessionToken: "token-1" }) };
  const useCase = new StartAvatarSessionUseCase(on, { enabled: true }, silent);
  assert.deepEqual(await useCase.execute({ userId: "user-1" }), { sessionToken: "token-1" });
});

test("the picked video teacher is the one who is started", async () => {
  const started: VideoTeacher[] = [];
  const service = {
    enabled: true,
    createSession: async (teacher: VideoTeacher) => {
      started.push(teacher);
      return { sessionToken: "token-1" };
    }
  };
  const useCase = new StartAvatarSessionUseCase(service, { enabled: true }, silent);
  await useCase.execute({ userId: "user-1" });
  await useCase.execute({ userId: "user-1", teacher: "james" });
  assert.deepEqual(started, ["video", "james"]);
});
