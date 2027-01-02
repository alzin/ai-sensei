import { Router, type RequestHandler } from "express";

import { asyncHandler } from "@/infrastructure/http/middleware/async-handler";
import type { InternalController } from "@/infrastructure/http/controllers/internal.controller";
import { LESSON_WATCH_PATH } from "@/infrastructure/services/queue/lesson-watch-queues";

export function buildInternalRoutes(
  controller: InternalController,
  requireWorkerToken: RequestHandler
): Router {
  const router = Router();

  router.post(
    "/extraction/run",
    requireWorkerToken,
    asyncHandler(controller.runExtraction)
  );
  router.post(LESSON_WATCH_PATH, requireWorkerToken, asyncHandler(controller.watchLesson));

  return router;
}
