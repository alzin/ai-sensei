import type { RequestHandler } from "express";
import type { LessonMeter } from "@/application/services/lesson-meter";
import { NotFoundError } from "@/domain/errors/app-error";
import { asyncHandler } from "@/infrastructure/http/middleware/async-handler";

const TRUSTED_FOR_MS = 30_000;

export function buildRequireMinutes(meter: Pick<LessonMeter, "needMinutes">): RequestHandler {
  const trustedUntil = new Map<string, number>();
  return asyncHandler(async (req, _res, next) => {
    const { userId } = req.auth!;
    const now = Date.now();
    if ((trustedUntil.get(userId) ?? 0) < now) {
      trustedUntil.delete(userId);
      await meter.needMinutes(userId);
      trustedUntil.set(userId, now + TRUSTED_FOR_MS);
    }
    next();
  });
}

export function buildOnlyUncounted(meter: Pick<LessonMeter, "isFree">): RequestHandler {
  return asyncHandler(async (req, _res, next) => {
    if (!(await meter.isFree(req.auth!.userId))) throw new NotFoundError("This lesson style is not available.");
    next();
  });
}
