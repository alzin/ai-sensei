import { Router, type RequestHandler } from "express";
import type { BookController } from "@/infrastructure/http/controllers/book.controller";
import { asyncHandler } from "@/infrastructure/http/middleware/async-handler";
import { bookOverviewValidation, bookPlaceValidation } from "@/infrastructure/http/validations/live.validation";

export function buildBookRoutes(controller: BookController, requireMinutes: RequestHandler): Router {
  const router = Router();

  router.post("/live/book", requireMinutes, bookOverviewValidation, asyncHandler(controller.describe));
  router.post("/live/book/place", requireMinutes, bookPlaceValidation, asyncHandler(controller.place));

  return router;
}
