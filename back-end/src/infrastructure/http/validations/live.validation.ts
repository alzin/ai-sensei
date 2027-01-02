import type { RequestHandler } from "express";
import { body, type ValidationChain } from "express-validator";
import { BOOK_WANTED_MAX_CHARS } from "@/config/book-guide.config";
import { MAX_LESSON_PAGES } from "@/config/constant.config";
import { DUPLEX_OPENINGS } from "@/config/duplex-lesson.config";
import { LESSON_PLAN_MAX_STEPS } from "@/config/lesson-plan.config";
import { LIVE_TEACHERS } from "@/config/prompt.config";
import { BOOK_CONTENTS_MAX_ENTRIES } from "@/domain/logic/book-contents";
import { VIDEO_TEACHERS } from "@/domain/services/avatar-session-service";
import { handleValidationErrors } from "./handle-validation-errors";

const MAX_QUOTE_LENGTH = 600;
const MAX_REPORTED_TOKENS = 2_000_000;
const MAX_REPORTED_SECONDS = 4000;
const MAX_REPORTED_TURNS = 10_000;
const MAX_HEALTH_DETAIL_LENGTH = 240;
const HEALTH_KINDS = ["summary", "unheard", "silent", "muted", "restored", "error", "reconnected"];
const GAIN_CONTROL_STATES = ["on", "off", "unknown"];
const MAX_PLAN_TITLE_LENGTH = 120;
const MAX_PLAN_SENTENCE_LENGTH = 600;
const LANGUAGE_NAME = /^[\p{L}\p{M} ()-]{0,40}$/u;
const MAX_SDP_LENGTH = 20_000;
const MAX_SPOKEN_LINES = 12;
const MAX_SPOKEN_LINE_LENGTH = 1500;
const MAX_DUPLEX_SECONDS = 3600;
const MODEL_NAME = /^[a-z0-9][a-z0-9.-]{0,59}$/;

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

const language: ValidationChain = body("language")
  .customSanitizer((value) => (value === undefined ? "" : value))
  .isString()
  .withMessage("Language must be text.")
  .trim()
  .isLength({ max: 8 })
  .withMessage("Language must be a short code.");

function languageName(field: string): ValidationChain {
  return body(field)
    .customSanitizer((value) => (value === undefined ? "" : value))
    .isString()
    .withMessage(`${field} must be text.`)
    .bail()
    .trim()
    .matches(LANGUAGE_NAME)
    .withMessage(`${field} must be the name of a language.`);
}

const teacherAsks: ValidationChain = body("teacherAsks")
  .customSanitizer((value) => (value === undefined ? true : value))
  .isBoolean()
  .withMessage("teacherAsks must be a boolean.")
  .toBoolean();

const walkReady: ValidationChain = body("walkReady")
  .customSanitizer((value) => (value === undefined ? false : value))
  .isBoolean()
  .withMessage("walkReady must be a boolean.")
  .toBoolean();

function planText(field: string, max: number): ValidationChain {
  return body(field)
    .isString()
    .withMessage(`${field} must be text.`)
    .bail()
    .trim()
    .isLength({ min: 1, max })
    .withMessage(`${field} must be at most ${max} characters.`);
}

function planTextIfGiven(field: string, max: number): ValidationChain {
  return body(field)
    .optional({ values: "null" })
    .isString()
    .withMessage(`${field} must be text.`)
    .bail()
    .trim()
    .isLength({ max })
    .withMessage(`${field} must be at most ${max} characters.`);
}

const brain: ValidationChain = body("brain")
  .optional()
  .isString()
  .withMessage("brain must be text.")
  .bail()
  .matches(MODEL_NAME)
  .withMessage("brain must be the name of a model.");

export const livePlanValidation: RequestHandler[] = [
  documentId,
  ...selectedPages,
  language,
  teacherAsks,
  brain,
  handleValidationErrors
];

export const livePlanStepValidation: RequestHandler[] = [
  documentId,
  ...selectedPages,
  language,
  teacherAsks,
  body("step")
    .isInt({ min: 1, max: LESSON_PLAN_MAX_STEPS })
    .withMessage("step must be a step of the lesson plan.")
    .toInt(),
  languageName("outline.language"),
  planText("outline.topic", MAX_PLAN_SENTENCE_LENGTH),
  body("outline.steps")
    .isArray({ min: 1, max: LESSON_PLAN_MAX_STEPS })
    .withMessage(`A lesson plan has 1 to ${LESSON_PLAN_MAX_STEPS} steps.`),
  planText("outline.steps.*.title", MAX_PLAN_TITLE_LENGTH),
  planText("outline.steps.*.idea", MAX_PLAN_SENTENCE_LENGTH),
  planText("outline.steps.*.visual", MAX_PLAN_SENTENCE_LENGTH),
  body("outline.steps.*.page")
    .isInt({ min: 1 })
    .withMessage("A step's page must be a positive integer.")
    .toInt(),
  body("outline.steps.*.check")
    .isBoolean()
    .withMessage("A step's check must be a boolean.")
    .toBoolean(),
  brain,
  handleValidationErrors
];

export const livePlanDrawingValidation: RequestHandler[] = [
  documentId,
  ...selectedPages,
  language,
  languageName("planLanguage"),
  planText("idea", MAX_PLAN_SENTENCE_LENGTH),
  planText("show", MAX_PLAN_SENTENCE_LENGTH),
  planTextIfGiven("unanswered.question", MAX_PLAN_SENTENCE_LENGTH),
  planTextIfGiven("unanswered.answer", MAX_PLAN_SENTENCE_LENGTH),
  brain,
  handleValidationErrors
];

const teacher: ValidationChain = body("teacher")
  .optional()
  .isIn([...LIVE_TEACHERS])
  .withMessage(`teacher must be one of ${LIVE_TEACHERS.join(", ")}.`);

const continues: ValidationChain = body("continues")
  .optional({ values: "null" })
  .isUUID()
  .withMessage("continues must name a lesson.");

const SDP_OFFER = /^v=0/;

export const liveSessionValidation: RequestHandler[] = [
  documentId,
  ...selectedPages,
  language,
  teacherAsks,
  teacher,
  continues,
  body("sdp")
    .optional()
    .isString()
    .withMessage("sdp must be text.")
    .bail()
    .isLength({ max: MAX_SDP_LENGTH })
    .withMessage("The sdp offer is too long.")
    .matches(SDP_OFFER)
    .withMessage("sdp must be an SDP offer."),
  handleValidationErrors
];

export const duplexSessionValidation: RequestHandler[] = [
  documentId,
  ...selectedPages,
  language,
  teacherAsks,
  teacher,
  continues,
  body("opening")
    .optional()
    .isIn([...DUPLEX_OPENINGS])
    .withMessage("opening must be a known way to open the lesson."),
  body("sdp")
    .isString()
    .withMessage("An sdp offer is required.")
    .bail()
    .isLength({ min: 1, max: MAX_SDP_LENGTH })
    .withMessage("The sdp offer is too long.")
    .matches(SDP_OFFER)
    .withMessage("sdp must be an SDP offer."),
  handleValidationErrors
];

export const duplexMoveValidation: RequestHandler[] = [
  language,
  languageName("planLanguage"),
  planText("topic", MAX_PLAN_SENTENCE_LENGTH),
  body("steps")
    .isArray({ min: 1, max: LESSON_PLAN_MAX_STEPS })
    .withMessage(`A lesson plan has 1 to ${LESSON_PLAN_MAX_STEPS} steps.`),
  planText("steps.*", MAX_PLAN_TITLE_LENGTH),
  body("onBoard")
    .isInt({ min: 0, max: LESSON_PLAN_MAX_STEPS })
    .withMessage("onBoard must be a step of the lesson plan, or 0.")
    .toInt(),
  planTextIfGiven("asked.question", MAX_PLAN_SENTENCE_LENGTH),
  planTextIfGiven("asked.answer", MAX_PLAN_SENTENCE_LENGTH),
  walkReady,
  body("spoken")
    .customSanitizer((value) => (value === undefined ? [] : value))
    .isArray({ max: MAX_SPOKEN_LINES })
    .withMessage(`Send at most ${MAX_SPOKEN_LINES} spoken lines.`),
  body("spoken.*.speaker")
    .isIn(["teacher", "learner"])
    .withMessage("A spoken line is the teacher's or the learner's."),
  planText("spoken.*.text", MAX_SPOKEN_LINE_LENGTH),
  brain,
  handleValidationErrors
];

const bookContents: ValidationChain[] = [
  body("contents")
    .customSanitizer((value) => (value === undefined ? [] : value))
    .isArray({ max: BOOK_CONTENTS_MAX_ENTRIES })
    .withMessage(`Send at most ${BOOK_CONTENTS_MAX_ENTRIES} lines of the contents.`),
  body("contents.*.title").isString().withMessage("A contents line needs a title."),
  body("contents.*.page")
    .isInt({ min: 1 })
    .withMessage("A contents line needs a page number.")
    .toInt(),
  body("contents.*.level")
    .isInt({ min: 1 })
    .withMessage("A contents line needs a level.")
    .toInt()
];

export const bookOverviewValidation: RequestHandler[] = [documentId, ...bookContents, brain, handleValidationErrors];

export const bookPlaceValidation: RequestHandler[] = [
  documentId,
  ...selectedPages,
  ...bookContents,
  planText("wanted", BOOK_WANTED_MAX_CHARS),
  brain,
  handleValidationErrors
];

export const duplexUsageValidation: RequestHandler[] = [
  boundedCount("seconds", MAX_DUPLEX_SECONDS),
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

export const liveAvatarValidation: RequestHandler[] = [
  body("teacher")
    .optional()
    .isIn([...VIDEO_TEACHERS])
    .withMessage(`teacher must be one of ${VIDEO_TEACHERS.join(", ")}.`),
  handleValidationErrors
];

export const liveAvatarEndValidation: RequestHandler[] = [
  body("sessionId")
    .isString()
    .matches(/^[\w-]{1,128}$/)
    .withMessage("sessionId must name a video teacher session."),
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
