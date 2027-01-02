import { withProvenOutput } from "@/lib/board/provenOutput";
import { fetchLessonOutline, fetchLessonStep } from "@/services/lessonPlanApi";
import { rememberingPlans } from "./rememberedPlans";

export const lessonPlans = rememberingPlans({
  outline: fetchLessonOutline,
  step: async (request) => {
    const step = await fetchLessonStep(request);
    return step && withProvenOutput(step);
  }
});
