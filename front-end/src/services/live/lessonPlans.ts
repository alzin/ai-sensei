import { fetchLessonOutline, fetchLessonStep } from "@/services/lessonPlanApi";
import { rememberingPlans } from "./rememberedPlans";

export const lessonPlans = rememberingPlans({ outline: fetchLessonOutline, step: fetchLessonStep });
