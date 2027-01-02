import assert from "node:assert/strict";
import { test } from "node:test";

import { ChooseLessonMoveUseCase } from "@/application/use-cases/live/choose-lesson-move.use-case";
import { PlanLiveLessonUseCase } from "@/application/use-cases/live/plan-live-lesson.use-case";
import { MODEL_PRICING } from "@/config/pricing.config";
import { LessonBrains } from "@/domain/logic/lesson-brains";
import type { LessonDirector, LessonMoveRequest } from "@/domain/services/lesson-director";
import type { LessonOutlineRequest, LessonPlanner } from "@/domain/services/lesson-planner";
import type { Logger } from "@/domain/services/logger";

const silent: Logger = {
  info: () => undefined,
  warn: () => undefined,
  error: () => undefined,
  detail: () => undefined,
  scope: () => silent
};

const tracker = { track: async () => undefined };

test("no choice of brain is offered until other models are named", () => {
  const brains = new LessonBrains("gpt-5.4-mini");
  assert.deepEqual(brains.offered, []);
  assert.equal(brains.chosen("gpt-6.3-astra"), "gpt-5.4-mini");
});

test("the usual brain is offered first and only once", () => {
  const brains = new LessonBrains("gpt-5.4-mini", ["gpt-6-luna", "gpt-5.4-mini", "gpt-6.2-sol"]);
  assert.deepEqual(brains.offered, ["gpt-5.4-mini", "gpt-6-luna", "gpt-6.2-sol"]);
});

test("a brain that is not offered falls back to the usual one", () => {
  const brains = new LessonBrains("gpt-5.4-mini", ["gpt-6-luna"]);
  assert.equal(brains.chosen("gpt-6-luna"), "gpt-6-luna");
  assert.equal(brains.chosen("gpt-6.3-astra"), "gpt-5.4-mini");
  assert.equal(brains.chosen(""), "gpt-5.4-mini");
  assert.equal(brains.chosen(), "gpt-5.4-mini");
});

test("every brain on offer locally has a price", () => {
  for (const model of ["gpt-5.4-mini", "gpt-5.4", "gpt-6-luna", "gpt-6.1-terra", "gpt-6.2-sol", "gpt-6.3-astra"]) {
    assert.ok(MODEL_PRICING[model], model);
  }
});

test("the chosen brain reaches the planner", async () => {
  const seen: LessonOutlineRequest[] = [];
  const planner: Pick<LessonPlanner, "outline"> = {
    outline: async (request) => {
      seen.push(request);
      return {
        value: {
          language: "English",
          topic: "How rivers work",
          steps: [{ title: "How a river starts", idea: "Rain gathers.", visual: "A hill.", page: 1, check: false }]
        },
        usage: { model: request.brain ?? "gpt-5.4-mini", inputTokens: 100, outputTokens: 50 }
      };
    }
  };
  const materials = {
    load: async () => ({ documentId: "doc", selectedPages: [1], text: "Rivers begin as rain on high ground." })
  };
  const useCase = new PlanLiveLessonUseCase(true, materials as never, planner, tracker, silent);
  await useCase.execute({ userId: "learner", documentId: "doc", selectedPages: [1], language: "en", brain: "gpt-6-luna" });
  assert.equal(seen[0]!.brain, "gpt-6-luna");
});

test("the chosen brain reaches the director", async () => {
  const seen: LessonMoveRequest[] = [];
  const director: LessonDirector = {
    move: async (request) => {
      seen.push(request);
      return {
        value: { kind: "next", step: null, idea: "", show: "" },
        usage: { model: request.brain ?? "gpt-5.4-mini", inputTokens: 300, outputTokens: 20 }
      };
    }
  };
  await new ChooseLessonMoveUseCase(true, director, tracker, silent).execute({
    userId: "learner",
    language: "en",
    planLanguage: "English",
    topic: "How rivers work",
    steps: ["How a river starts"],
    onBoard: 1,
    asked: null,
    spoken: [],
    brain: "gpt-6.2-sol"
  });
  assert.equal(seen[0]!.brain, "gpt-6.2-sol");
});
