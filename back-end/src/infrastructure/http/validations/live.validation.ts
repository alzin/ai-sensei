import type { RequestHandler } from "express";
import { body, type ValidationChain } from "express-validator";
import { MAX_LESSON_PAGES } from "@/config/constant.config";
import { handleValidationErrors } from "./handle-validation-errors";

const MAX_QUOTE_LENGTH = 600;
const MAX_REPORTED_TOKENS = 2_000_000;
const MAX_REPORTED_SECONDS = 4000;
const MAX_REPORTED_TURNS = 10_000;
const MAX_HEALTH_DETAIL_LENGTH = 240;
const HEALTH_KINDS = ["summary", "unheard", "silent", "muted", "restored", "error", "reconnected"];
const GAIN_CONTROL_STATES = ["on", "off", "unknown"];

const documentId: ValidationChain = body("documentId")
  .isString()
  .withMessage("A documentId is required.")
  .bail()
  .trim()
  .notEmpty()
  .withMessage("A documentId is required.");

const selectedPages: ValidationChain[] = [
  body("selectedPages")
    .customSanitizer((value) => (value === undefined ? [] : value))
    .isArray({ max: MAX_LESSON_PAGES })
    .withMessage(`Pick at most ${MAX_LESSON_PAGES} pages.`),
  body("selectedPages.*")
    .isInt({ min: 1 })
    .withMessage("Page numbers must be positive integers.")
    .toInt()
];

function tokenCount(field: string): ValidationChain {
  return body(field)
    .customSanitizer((value) => (value === undefined ? 0 : value))
    .isInt({ min: 0, max: MAX_REPORTED_TOKENS })
    .withMessage(`${field} must be a token count.`)
    .toInt();
}

function boundedCount(field: string, max: number): ValidationChain {
  return body(field)
    .customSanitizer((value) => (value === undefined ? 0 : value))
    .isInt({ min: 0, max })
    .withMessage(`${field} must be a count.`)
    .toInt();
}

function audioLevel(field: string): ValidationChain {
  return body(field)
    .customSanitizer((value) => (value === undefined ? 0 : value))
    .isFloat({ min: 0, max: 1 })
    .withMessage(`${field} must be a level between 0 and 1.`)
    .toFloat();
}

export const liveSessionValidation: RequestHandler[] = [
  documentId,
  ...selectedPages,
  body("language")
    .customSanitizer((value) => (value === undefined ? "" : value))
    .isString()
    .withMessage("Language must be text.")
    .trim()
    .isLength({ max: 8 })
    .withMessage("Language must be a short code."),
  body("teacherAsks")
    .customSanitizer((value) => (value === undefined ? true : value))
    .isBoolean()
    .withMessage("teacherAsks must be a boolean.")
    .toBoolean(),
  body("teacher")
    .optional()
    .isIn(["classic", "human", "video"])
    .withMessage("teacher must be classic, human or video."),
  handleValidationErrors
];

export const liveHighlightValidation: RequestHandler[] = [
  documentId,
  ...selectedPages,
  body("pageNumber")
    .isInt({ min: 1 })
    .withMessage("pageNumber must be a positive integer.")
    .toInt(),
  body("quote")
    .isString()
    .withMessage("A quote is required.")
    .bail()
    .trim()
    .isLength({ min: 1, max: MAX_QUOTE_LENGTH })
    .withMessage(`A quote of at most ${MAX_QUOTE_LENGTH} characters is required.`),
  handleValidationErrors
];

export const liveUsageValidation: RequestHandler[] = [
  tokenCount("textInputTokens"),
  tokenCount("cachedTextInputTokens"),
  tokenCount("textOutputTokens"),
  tokenCount("audioInputTokens"),
  tokenCount("cachedAudioInputTokens"),
  tokenCount("audioOutputTokens"),
  handleValidationErrors
];

export const liveHealthValidation: RequestHandler[] = [
  body("kind").isIn(HEALTH_KINDS).withMessage("kind must be a known health report."),
  body("detail")
    .customSanitizer((value) => (value === undefined ? "" : value))
    .isString()
    .withMessage("detail must be text.")
    .trim()
    .isLength({ max: MAX_HEALTH_DETAIL_LENGTH })
    .withMessage(`detail must be at most ${MAX_HEALTH_DETAIL_LENGTH} characters.`),
  body("gainControl")
    .customSanitizer((value) => (value === undefined ? "unknown" : value))
    .isIn(GAIN_CONTROL_STATES)
    .withMessage("gainControl must be on, off or unknown."),
  boundedCount("listenedSeconds", MAX_REPORTED_SECONDS),
  boundedCount("audibleSeconds", MAX_REPORTED_SECONDS),
  boundedCount("silentSeconds", MAX_REPORTED_SECONDS),
  boundedCount("heardTurns", MAX_REPORTED_TURNS),
  boundedCount("unheard", MAX_REPORTED_TURNS),
  audioLevel("peakLevel"),
  audioLevel("speechLevel"),
  handleValidationErrors
];
