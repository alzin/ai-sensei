import { Router, type RequestHandler } from "express";
import { asyncHandler } from "@/infrastructure/http/middleware/async-handler";
import type { LiveController } from "@/infrastructure/http/controllers/live.controller";
import {
  liveAvatarEndValidation,
  liveAvatarValidation,
  liveHealthValidation,
  liveHighlightValidation,
  livePlanDrawingValidation,
  livePlanStepValidation,
  livePlanValidation,
  liveSessionValidation,
  liveUsageValidation
} from "@/infrastructure/http/validations/live.validation";

export function buildPublicLiveRoutes(controller: LiveController): Router {
  const router = Router();
  router.get("/live/config", asyncHandler(controller.config));
  return router;
}

export function buildLiveRoutes(controller: LiveController, requireMinutes: RequestHandler): Router {
  const router = Router();

  router.post("/live/session", liveSessionValidation, asyncHandler(controller.session));
  router.post("/live/plan", requireMinutes, livePlanValidation, asyncHandler(controller.plan));
  router.post("/live/plan/step", requireMinutes, livePlanStepValidation, asyncHandler(controller.planStep));
  router.post("/live/plan/drawing", requireMinutes, livePlanDrawingValidation, asyncHandler(controller.planDrawing));
  router.post("/live/avatar", liveAvatarValidation, asyncHandler(controller.avatar));
  router.post("/live/avatar/end", liveAvatarEndValidation, asyncHandler(controller.endAvatar));
  router.post("/live/highlight", liveHighlightValidation, asyncHandler(controller.highlight));
  router.post("/live/usage", liveUsageValidation, asyncHandler(controller.usage));
  router.post("/live/health", liveHealthValidation, asyncHandler(controller.health));

  return router;
}
