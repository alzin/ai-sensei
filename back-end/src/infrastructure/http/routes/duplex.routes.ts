import { Router, type RequestHandler } from "express";
import type { DuplexController } from "@/infrastructure/http/controllers/duplex.controller";
import { asyncHandler } from "@/infrastructure/http/middleware/async-handler";
import {
  duplexMoveValidation,
  duplexSessionValidation,
  duplexUsageValidation
} from "@/infrastructure/http/validations/live.validation";

export function buildDuplexRoutes(controller: DuplexController, requireMinutes: RequestHandler): Router {
  const router = Router();

  router.post("/live/duplex/session", duplexSessionValidation, asyncHandler(controller.session));
  router.post("/live/duplex/move", requireMinutes, duplexMoveValidation, asyncHandler(controller.move));
  router.post("/live/duplex/usage", duplexUsageValidation, asyncHandler(controller.usage));

  return router;
}
