import assert from "node:assert/strict";
import { test } from "node:test";

import { ChooseLessonMoveUseCase } from "@/application/use-cases/live/choose-lesson-move.use-case";
import { RecordDuplexUsageUseCase } from "@/application/use-cases/live/record-duplex-usage.use-case";
import { StartDuplexLessonUseCase } from "@/application/use-cases/live/start-duplex-lesson.use-case";
import {
  DUPLEX_ACKNOWLEDGEMENT_DELAY_MS,
  buildDuplexTutorInstructions,
  duplexOpeningLine,
  lessonMoveInput,
  withinTokenBudget
} from "@/config/duplex-lesson.config";
import { MODEL_PRICING } from "@/config/pricing.config";
import type { DocumentPage, DocumentRecord } from "@/domain/entities/document";
import { NotFoundError } from "@/domain/errors/app-error";
import { CostCalculator } from "@/domain/logic/cost/cost-calculator";
import { lessonMoveFrom } from "@/domain/logic/lesson-move";
import type { DocumentRepository } from "@/domain/repositories/document-repository";
import type { AiUsage } from "@/domain/services/ai-usage";
import type { DuplexSessionRequest, DuplexSessionService } from "@/domain/services/duplex-session-service";
import type { LessonDirector, LessonMoveRequest } from "@/domain/services/lesson-director";
import type { Logger } from "@/domain/services/logger";
import { buildDuplexSessionConfig } from "@/infrastructure/services/ai/openai-duplex-session.service";

const silent: Logger = {
  info: () => undefined,
  warn: () => undefined,
  error: () => undefined,
  detail: () => undefined,
  scope: () => silent
} as unknown as Logger;

const RIVER_PAGE: DocumentPage = {
  pageNumber: 2,
  text: "A river starts at its source and ends at its mouth."
} as DocumentPage;

const RIVER_BOOK = { id: "rivers", userId: "learner", pageCount: 4, storagePath: "" } as DocumentRecord;

function sessionsThatRecord(enabled = true) {
  const asked: DuplexSessionRequest[] = [];
  const sessions: DuplexSessionService = {
    enabled,
    model: "gpt-live-1.2",
    connect: async (request) => {
      asked.push(request);
      return { sessionId: "live_1", answerSdp: "v=0 answer", model: "gpt-live-1.2" };
    }
  };
  return { sessions, asked };
}

function startUseCase(sessions: DuplexSessionService, found: DocumentRecord | null = RIVER_BOOK) {
  const repository = { findById: async () => found } as unknown as DocumentRepository;
  const loader = { execute: async () => [RIVER_PAGE] };
  return new StartDuplexLessonUseCase(repository, loader, sessions, { default: "cedar", female: "marin", male: "ash" }, silent);
}

test("the instructions follow the turn-taking and delegation structure and carry the pages", () => {
  const instructions = buildDuplexTutorInstructions({
    allowAsking: true,
    teacher: "video",
    language: "en",
    lessonMaterial: "===== PAGE 2 =====\nA river starts at its source."
  });
  assert.match(instructions, /your name is Emi/);
  assert.match(instructions, /Backchannel policy:/);
  assert.match(instructions, /Interruption policy:/);
  assert.match(instructions, /Delegation policy:/);
  assert.match(instructions, /Delegate to the backend when:/);
  assert.match(instructions, /Do not delegate when:/);
  assert.match(instructions, /ask the question your notes give you/);
  assert.match(instructions, /A river starts at its source\./);
});

test("a learner who only listens is not asked questions", () => {
  const instructions = buildDuplexTutorInstructions({
    allowAsking: false,
    language: "",
    lessonMaterial: ""
  });
  assert.match(instructions, /do not ask questions/);
  assert.doesNotMatch(instructions, /ask the question your notes give you/);
});

test("long pages are cut to the budget, and wide scripts count for more", () => {
  const latin = "tide ".repeat(2000);
  const cut = withinTokenBudget(latin, 300);
  assert.ok(cut.length < latin.length);
  assert.match(cut, /The lesson backend has the rest/);
  assert.equal(withinTokenBudget("a short page", 300), "a short page");

  const wide = "潮".repeat(600);
  const wideKept = withinTokenBudget(wide, 300).split("\n")[0]!.length;
  const latinKept = cut.split("\n")[0]!.length;
  assert.ok(wideKept < latinKept);
});

test("the opening line names the picked language, or the language of the pages", () => {
  assert.match(duplexOpeningLine("greeting", "ja"), /in Japanese/);
  assert.match(duplexOpeningLine("greeting", ""), /the language the lesson material is written in/);
  assert.match(duplexOpeningLine("pages", "en"), /other pages/);
  assert.match(duplexOpeningLine("reconnect", "en"), /pick up where you stopped/);
  assert.match(duplexOpeningLine("resume", "en"), /has just come back/);
});

test("the session asks the app what to do next and opens with the greeting", () => {
  const config = buildDuplexSessionConfig("gpt-live-1.2", {
    instructions: "teach",
    openingLine: "Greet the learner now.",
    voice: "marin"
  }) as {
    model: string;
    delegation: { type: string; acknowledgement_delay_ms: number };
    input: { role: string; content: { text: string }[] }[];
    audio: { output: { voice: string } };
  };
  assert.equal(config.model, "gpt-live-1.2");
  assert.deepEqual(config.delegation, { type: "client", acknowledgement_delay_ms: DUPLEX_ACKNOWLEDGEMENT_DELAY_MS });
  assert.equal(config.input[0]!.role, "developer");
  assert.equal(config.input[0]!.content[0]!.text, "Greet the learner now.");
  assert.equal(config.audio.output.voice, "marin");
});

test("starting a lesson sends the pages, the teacher's voice and the browser's offer", async () => {
  const { sessions, asked } = sessionsThatRecord();
  const answer = await startUseCase(sessions).execute({
    userId: "learner",
    documentId: "rivers",
    selectedPages: [2],
    language: "en",
    teacher: "human",
    opening: "pages",
    sdp: "v=0 offer"
  });
  assert.equal(answer.answerSdp, "v=0 answer");
  assert.equal(asked[0]!.voice, "marin");
  assert.equal(asked[0]!.offerSdp, "v=0 offer");
  assert.match(asked[0]!.instructions, /PAGE 2/);
  assert.match(asked[0]!.openingLine, /other pages/);
});

test("the style cannot start when it is switched off or the document is missing", async () => {
  const input = { userId: "learner", documentId: "rivers", selectedPages: [2], language: "en", sdp: "v=0" };
  await assert.rejects(startUseCase(sessionsThatRecord(false).sessions).execute(input), NotFoundError);
  await assert.rejects(startUseCase(sessionsThatRecord().sessions, null).execute(input), NotFoundError);
});

test("a chosen move is read strictly", () => {
  assert.deepEqual(lessonMoveFrom({ move: "next" }, 4), { kind: "next", step: null, idea: "", show: "" });
  assert.equal(lessonMoveFrom({ move: "step", step: 2 }, 4).step, 2);
  assert.equal(lessonMoveFrom({ move: "step", step: 9 }, 4).kind, "next");
  assert.deepEqual(lessonMoveFrom({ move: "draw", idea: " Where rain comes from ", show: "" }, 4), {
    kind: "draw",
    step: null,
    idea: "Where rain comes from",
    show: "Where rain comes from"
  });
  assert.equal(lessonMoveFrom({ move: "draw", idea: "" }, 4).kind, "reply");
  assert.equal(lessonMoveFrom({ move: "dance" }, 4).kind, "reply");
  assert.equal(lessonMoveFrom({}, 4).kind, "reply");
});

test("the director sees the plan, the board, the open question and what was said", () => {
  const input = lessonMoveInput({
    language: "en",
    planLanguage: "English",
    topic: "How rivers work",
    steps: ["How a river starts", "Why a river bends"],
    onBoard: 1,
    asked: { question: "Where does the water end up?", answer: "At the mouth" },
    spoken: [
      { speaker: "teacher", text: "Where does the water end up?" },
      { speaker: "learner", text: "In the sea." }
    ]
  });
  assert.match(input, /1\. How a river starts\n2\. Why a river bends/);
  assert.match(input, /ON THE BOARD: step 1 of 2/);
  assert.match(input, /right answer: "At the mouth"/);
  assert.match(input, /Teacher: Where does the water end up\?\nLearner: In the sea\./);
});

test("choosing a move records what the choice cost", async () => {
  const seen: LessonMoveRequest[] = [];
  const tracked: AiUsage[] = [];
  const director: LessonDirector = {
    move: async (request) => {
      seen.push(request);
      return {
        value: { kind: "next", step: null, idea: "", show: "" },
        usage: { model: "gpt-5.4-mini", inputTokens: 300, outputTokens: 20 }
      };
    }
  };
  const tracker = { track: async (_user: string, usage: AiUsage) => void tracked.push(usage) };
  const request = {
    userId: "learner",
    language: "en",
    planLanguage: "English",
    topic: "How rivers work",
    steps: ["How a river starts"],
    onBoard: 1,
    asked: { question: "Where does it end?", answer: " " },
    spoken: []
  };
  const move = await new ChooseLessonMoveUseCase(true, director, tracker, silent).execute(request);
  assert.equal(move.kind, "next");
  assert.equal(seen[0]!.asked, null);
  assert.equal(tracked[0]!.model, "gpt-5.4-mini");
  await assert.rejects(new ChooseLessonMoveUseCase(false, director, tracker, silent).execute(request), NotFoundError);
});

test("lesson time is priced by the minute", async () => {
  const calculator = new CostCalculator(MODEL_PRICING);
  const minute = calculator.usd({ model: "gpt-live-1.2", inputTokens: 0, outputTokens: 0, seconds: 60 });
  assert.ok(Math.abs(minute - 0.05) < 1e-9);

  const tracked: AiUsage[] = [];
  const tracker = { track: async (_user: string, usage: AiUsage) => void tracked.push(usage) };
  const { sessions } = sessionsThatRecord();
  const usage = new RecordDuplexUsageUseCase(sessions, tracker);
  await usage.execute({ userId: "learner", seconds: 30 });
  await usage.execute({ userId: "learner", seconds: 0 });
  assert.deepEqual(tracked, [{ model: "gpt-live-1.2", inputTokens: 0, outputTokens: 0, seconds: 30 }]);
});
