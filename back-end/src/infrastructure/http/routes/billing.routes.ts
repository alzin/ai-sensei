import express, { Router } from "express";
import type { BillingController } from "@/infrastructure/http/controllers/billing.controller";
import { asyncHandler } from "@/infrastructure/http/middleware/async-handler";
import {
  checkoutValidation,
  confirmValidation,
  manageValidation
} from "@/infrastructure/http/validations/billing.validation";

export const PAYMENT_MESSAGES_PATH = "/api/billing/webhook";

export function buildPaymentMessageRoutes(controller: BillingController): Router {
  const router = Router();
  router.post(PAYMENT_MESSAGES_PATH, express.raw({ type: "application/json", limit: "1mb" }), asyncHandler(controller.receive));
  return router;
}

export function buildBillingRoutes(controller: BillingController): Router {
  const router = Router();

  router.get("/billing/account", asyncHandler(controller.account));
  router.post("/billing/checkout", checkoutValidation, asyncHandler(controller.checkout));
  router.post("/billing/confirm", confirmValidation, asyncHandler(controller.confirm));
  router.post("/billing/manage", manageValidation, asyncHandler(controller.manage));
  router.post("/billing/refresh", asyncHandler(controller.refresh));

  return router;
}
