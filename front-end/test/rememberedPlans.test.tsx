import assert from "node:assert/strict";
import { test } from "node:test";
import type { LessonOutline, LessonStep } from "@/lib/lessonPlan";
import type { LessonPlanRequest, LessonStepRequest } from "@/services/lessonPlanApi";
import { rememberingPlans } from "@/services/live/rememberedPlans";

const outline: LessonOutline = {
  language: "English",
  topic: "Today we follow a river to the sea.",
  steps: [{ title: "Where a river starts", page: 3, idea: "A river starts at a spring.", visual: "A sketch.", check: false }]
};

const lesson: LessonPlanRequest = {
  documentId: "river-book",
  selectedPages: [3, 4, 5],
  language: "en-US",
  teacherAsks: true
};

function countingSource(answers: { outline: LessonOutline | null; step: LessonStep | null }) {
  const asked = { outlines: [] as LessonPlanRequest[], steps: [] as LessonStepRequest[] };
  const plans = rememberingPlans({
    outline: async (request) => {
      asked.outlines.push(request);
      return answers.outline;
    },
    step: async (request) => {
      asked.steps.push(request);
      return answers.step;
    }
  });
  return { asked, plans };
}

test("a plan made ahead is not asked for again when the lesson reaches those pages", async () => {
  const { asked, plans } = countingSource({ outline, step: null });
  assert.equal(await plans.outline(lesson), outline);
  assert.equal(await plans.outline({ ...lesson, selectedPages: [3, 4, 5] }), outline);
  assert.equal(asked.outlines.length, 1);
});

test("other pages, another language or another brain get their own plan", async () => {
  const { asked, plans } = countingSource({ outline, step: null });
  await plans.outline(lesson);
  await plans.outline({ ...lesson, selectedPages: [6, 7] });
  await plans.outline({ ...lesson, language: "ja-JP" });
  await plans.outline({ ...lesson, brain: "another-brain" });
  assert.equal(asked.outlines.length, 4);
});

test("a plan that failed is asked for again", async () => {
  const { asked, plans } = countingSource({ outline: null, step: null });
  assert.equal(await plans.outline(lesson), null);
  assert.equal(await plans.outline(lesson), null);
  assert.equal(asked.outlines.length, 2);
});

test("each step of a plan is prepared once", async () => {
  const step = { say: "A river starts at a spring." } as unknown as LessonStep;
  const { asked, plans } = countingSource({ outline, step });
  assert.equal(await plans.step({ ...lesson, outline, step: 1 }), step);
  assert.equal(await plans.step({ ...lesson, outline, step: 1 }), step);
  await plans.step({ ...lesson, outline, step: 2 });
  assert.deepEqual(asked.steps.map((request) => request.step), [1, 2]);
});
