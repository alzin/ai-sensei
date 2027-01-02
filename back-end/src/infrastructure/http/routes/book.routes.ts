import { Router } from "express";
import type { BookController } from "@/infrastructure/http/controllers/book.controller";
import { asyncHandler } from "@/infrastructure/http/middleware/async-handler";
import { bookOverviewValidation, bookPlaceValidation } from "@/infrastructure/http/validations/live.validation";

export function buildBookRoutes(controller: BookController): Router {
  const router = Router();

  router.post("/live/book", bookOverviewValidation, asyncHandler(controller.describe));
  router.post("/live/book/place", bookPlaceValidation, asyncHandler(controller.place));

  return router;
}
