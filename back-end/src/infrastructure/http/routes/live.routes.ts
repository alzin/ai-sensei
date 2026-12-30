import { Router } from "express";
import { asyncHandler } from "@/infrastructure/http/middleware/async-handler";
import type { LiveController } from "@/infrastructure/http/controllers/live.controller";
import {
  liveHealthValidation,
  liveHighlightValidation,
  liveSessionValidation,
  liveUsageValidation
} from "@/infrastructure/http/validations/live.validation";

export function buildPublicLiveRoutes(controller: LiveController): Router {
  const router = Router();
  router.get("/live/config", asyncHandler(controller.config));
  return router;
}

export function buildLiveRoutes(controller: LiveController): Router {
  const router = Router();

  router.post("/live/session", liveSessionValidation, asyncHandler(controller.session));
  router.post("/live/avatar", asyncHandler(controller.avatar));
  router.post("/live/highlight", liveHighlightValidation, asyncHandler(controller.highlight));
  router.post("/live/usage", liveUsageValidation, asyncHandler(controller.usage));
  router.post("/live/health", liveHealthValidation, asyncHandler(controller.health));

  return router;
}
