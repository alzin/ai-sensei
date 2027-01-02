import type { RequestHandler } from "express";
import { body } from "express-validator";
import { CURRENCIES, OFFER_IDS } from "@/config/lesson-offers.config";
import { handleValidationErrors } from "./handle-validation-errors";

const language = body("language")
  .customSanitizer((value) => (value === undefined ? "" : value))
  .isString()
  .withMessage("Language must be text.")
  .trim()
  .isLength({ max: 8 })
  .withMessage("Language must be a short code.");

export const checkoutValidation: RequestHandler[] = [
  body("offer").isIn([...OFFER_IDS]).withMessage(`offer must be one of ${OFFER_IDS.join(", ")}.`),
  body("currency").isIn([...CURRENCIES]).withMessage(`currency must be one of ${CURRENCIES.join(", ")}.`),
  language,
  handleValidationErrors
];

export const confirmValidation: RequestHandler[] = [
  body("checkoutId")
    .isString()
    .matches(/^cs_\w{1,250}$/)
    .withMessage("checkoutId must name a payment."),
  handleValidationErrors
];

export const manageValidation: RequestHandler[] = [language, handleValidationErrors];
