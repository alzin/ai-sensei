import { Router } from "express";
import type { LessonsController } from "@/infrastructure/http/controllers/lessons.controller";
import { asyncHandler } from "@/infrastructure/http/middleware/async-handler";

const LESSON = "/live/lessons/:lessonId([0-9a-f-]{36})";

export function buildLessonsRoutes(controller: LessonsController): Router {
  const router = Router();

  router.post(`${LESSON}/beat`, asyncHandler(controller.beat));
  router.post(`${LESSON}/finish`, asyncHandler(controller.finish));

  return router;
}
