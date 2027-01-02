import dotenv from "dotenv";

dotenv.config();

export type EnvConfig = {
  NODE_ENV: string;
  PORT: number;
  CORS_ORIGINS: string[];
  DATABASE_URL: string;
  DB_SYNCHRONIZE: boolean;
  DB_LOGGING: boolean;
  S3_BUCKET: string;
  S3_REGION: string;
  S3_ACCESS_KEY_ID: string;
  S3_SECRET_ACCESS_KEY: string;
  OPENAI_API_KEY: string;
  OPENAI_TUTOR_MODEL: string;
  OPENAI_LESSON_PLAN_MODEL: string;
  OPENAI_BRAIN_MODELS: string[];
  OPENAI_TRANSCRIBE_MODEL: string;
  OPENAI_SPEECH_MODEL: string;
  OPENAI_SPEECH_VOICE: string;
  OPENAI_SPEECH_VOICE_FEMALE: string;
  OPENAI_REALTIME_MODEL: string;
  OPENAI_DUPLEX_MODEL: string;
  OPENAI_REALTIME_VOICE_FEMALE: string;
  OPENAI_REALTIME_VOICE_MALE: string;
  LIVE_LESSON_PLAN: boolean;
  OPENAI_REALTIME_TRANSCRIBE_MODEL: string;
  LIVE_LESSON_ONLY: boolean;
  SIMLI_API_KEY: string;
  SIMLI_FACE_ID: string;
  BOSON_API_KEY: string;
  BOSON_AVATAR_ID: string;
  LIVEKIT_URL: string;
  LIVEKIT_API_KEY: string;
  LIVEKIT_API_SECRET: string;
  TUTOR_LOG_VERBOSE: boolean;
  DEFAULT_PAGE_EXTRACTION_BATCH_SIZE: number;
  MAX_PAGE_EXTRACTION_ATTEMPTS: number;
  DOCUMENT_URL_TTL_SECONDS: number;

  PDF_COMPRESSION_ENABLED: boolean;
  PDF_COMPRESSION_MIN_BYTES: number;
  PDF_COMPRESSION_MAX_BYTES: number;
  PDF_COMPRESSION_PRESET: string;
  PDF_COMPRESSION_MIN_GAIN: number;
  PDF_COMPRESSION_TIMEOUT_MS: number;

  HF_TOKEN: string;
  HF_VL_MODEL: string;
  HF_VL_BASE_URL: string;
  HF_VL_CONCURRENCY: number;

  OCR_SERVICE_URL: string;
  OCR_SERVICE_TOKEN: string;
  OCR_SERVICE_TIMEOUT_MS: number;
  OCR_SERVICE_MAX_ATTEMPTS: number;
  OCR_SOURCE_URL_TTL_SECONDS: number;

  PAGE_EXTRACTION_CONCURRENCY: number;
  PAGE_EXTRACTION_BREAKER_FAILURES: number;
  PAGE_EXTRACTION_FLUSH_PAGES: number;
  PAGE_EXTRACTION_FLUSH_MS: number;
  PAGE_EXTRACTION_ACTIVE_REPORT_MS: number;

  EXTRACTION_WORKER_TOKEN: string;
  EXTRACTION_WORKER_URL: string;
  EXTRACTION_JOB_BUDGET_MS: number;
  EXTRACTION_LEASE_TTL_SECONDS: number;
  GCP_PROJECT_ID: string;
  GCP_TASKS_LOCATION: string;
  GCP_TASKS_QUEUE: string;

  GOOGLE_CLIENT_ID: string;
  GOOGLE_CLIENT_SECRET: string;
  GOOGLE_CALLBACK_URL: string;
  JWT_ACCESS_SECRET: string;
  JWT_REFRESH_SECRET: string;
  ACCESS_TOKEN_TTL: string;
  REFRESH_TOKEN_TTL: string;
  FRONTEND_URL: string;
  COOKIE_SAME_SITE: "lax" | "none" | "strict";

  BREVO_API_KEY: string;
  BREVO_LIST_ID: number;

  LESSON_LIMITS: boolean;
  LESSON_LIMITS_EXEMPT_EMAILS: string[];
  FREE_TRIALS_PER_MONTH: number;
  STRIPE_SECRET_KEY: string;
  STRIPE_WEBHOOK_SECRET: string;
};

type EnvKey = keyof EnvConfig;

const getEnv = (key: EnvKey): string | undefined => process.env[key];

const requireEnv = (key: EnvKey): string => {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
};

const csv = (value: string | undefined): string[] =>
  (value ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

const parseSameSite = (value: string | undefined): "lax" | "none" | "strict" => {
  const normalized = (value ?? "").trim().toLowerCase();
  return normalized === "none" || normalized === "strict" ? normalized : "lax";
};

const bool = (value: string | undefined, fallback: boolean): boolean =>
  value === undefined || value === "" ? fallback : value === "true" || value === "1";

export const ENV_CONFIG: Readonly<EnvConfig> = Object.freeze({
  NODE_ENV: getEnv("NODE_ENV") || "development",
  PORT: Number(getEnv("PORT") || 5000),

  CORS_ORIGINS: csv(getEnv("CORS_ORIGINS")),

  DATABASE_URL: getEnv("DATABASE_URL") || "",
  DB_SYNCHRONIZE: getEnv("DB_SYNCHRONIZE") === "true" || getEnv("DB_SYNCHRONIZE") === "1",
  DB_LOGGING: getEnv("DB_LOGGING") === "true" || getEnv("DB_LOGGING") === "1",

  S3_BUCKET: getEnv("S3_BUCKET") || "",
  S3_REGION: getEnv("S3_REGION") || "us-east-1",
  S3_ACCESS_KEY_ID: getEnv("S3_ACCESS_KEY_ID") || "",
  S3_SECRET_ACCESS_KEY: getEnv("S3_SECRET_ACCESS_KEY") || "",

  OPENAI_API_KEY: requireEnv("OPENAI_API_KEY"),

  OPENAI_TUTOR_MODEL: getEnv("OPENAI_TUTOR_MODEL") || "gpt-5.4-mini",
  OPENAI_LESSON_PLAN_MODEL: (getEnv("OPENAI_LESSON_PLAN_MODEL") || "gpt-5.4-mini").trim(),
  OPENAI_BRAIN_MODELS: csv(getEnv("OPENAI_BRAIN_MODELS")),
  OPENAI_TRANSCRIBE_MODEL: getEnv("OPENAI_TRANSCRIBE_MODEL") || "gpt-4o-mini-transcribe",
  OPENAI_SPEECH_MODEL: getEnv("OPENAI_SPEECH_MODEL") || "gpt-4o-mini-tts",
  OPENAI_SPEECH_VOICE: getEnv("OPENAI_SPEECH_VOICE") || "alloy",
  OPENAI_SPEECH_VOICE_FEMALE: getEnv("OPENAI_SPEECH_VOICE_FEMALE") || "coral",
  OPENAI_REALTIME_MODEL: (getEnv("OPENAI_REALTIME_MODEL") || "").trim(),
  OPENAI_DUPLEX_MODEL: (getEnv("OPENAI_DUPLEX_MODEL") || "").trim(),
  OPENAI_REALTIME_VOICE_FEMALE: (getEnv("OPENAI_REALTIME_VOICE_FEMALE") || "marin").trim(),
  OPENAI_REALTIME_VOICE_MALE: (getEnv("OPENAI_REALTIME_VOICE_MALE") || "cedar").trim(),
  LIVE_LESSON_PLAN: bool(getEnv("LIVE_LESSON_PLAN"), true),
  OPENAI_REALTIME_TRANSCRIBE_MODEL: (getEnv("OPENAI_REALTIME_TRANSCRIBE_MODEL") || "").trim(),
  LIVE_LESSON_ONLY: bool(getEnv("LIVE_LESSON_ONLY"), false),
  SIMLI_API_KEY: (getEnv("SIMLI_API_KEY") || "").trim(),
  SIMLI_FACE_ID: (getEnv("SIMLI_FACE_ID") || "").trim(),
  BOSON_API_KEY: (getEnv("BOSON_API_KEY") || "").trim(),
  BOSON_AVATAR_ID: (getEnv("BOSON_AVATAR_ID") || "").trim(),
  LIVEKIT_URL: (getEnv("LIVEKIT_URL") || "").trim(),
  LIVEKIT_API_KEY: (getEnv("LIVEKIT_API_KEY") || "").trim(),
  LIVEKIT_API_SECRET: (getEnv("LIVEKIT_API_SECRET") || "").trim(),

  TUTOR_LOG_VERBOSE: bool(
    getEnv("TUTOR_LOG_VERBOSE"),
    (getEnv("NODE_ENV") || "development") !== "production"
  ),

  DEFAULT_PAGE_EXTRACTION_BATCH_SIZE: Number(getEnv("DEFAULT_PAGE_EXTRACTION_BATCH_SIZE")) || 1,

  MAX_PAGE_EXTRACTION_ATTEMPTS: Number(getEnv("MAX_PAGE_EXTRACTION_ATTEMPTS")) || 5,
  DOCUMENT_URL_TTL_SECONDS: Number(getEnv("DOCUMENT_URL_TTL_SECONDS")) || 24 * 60 * 60,

  PDF_COMPRESSION_ENABLED: bool(getEnv("PDF_COMPRESSION_ENABLED"), true),
  PDF_COMPRESSION_MIN_BYTES: Number(getEnv("PDF_COMPRESSION_MIN_BYTES")) || 4 * 1024 * 1024,
  PDF_COMPRESSION_MAX_BYTES: Number(getEnv("PDF_COMPRESSION_MAX_BYTES")) || 60 * 1024 * 1024,
  PDF_COMPRESSION_PRESET: getEnv("PDF_COMPRESSION_PRESET") || "ebook",
  PDF_COMPRESSION_MIN_GAIN: Number(getEnv("PDF_COMPRESSION_MIN_GAIN")) || 0.1,
  PDF_COMPRESSION_TIMEOUT_MS: Number(getEnv("PDF_COMPRESSION_TIMEOUT_MS")) || 4 * 60 * 1000,

  HF_TOKEN: getEnv("HF_TOKEN") || "",
  HF_VL_MODEL: getEnv("HF_VL_MODEL") || "Qwen/Qwen3-VL-30B-A3B-Instruct",
  HF_VL_BASE_URL: getEnv("HF_VL_BASE_URL") || "https://router.huggingface.co/v1",
  HF_VL_CONCURRENCY: Number(getEnv("HF_VL_CONCURRENCY")) || 5,

  OCR_SERVICE_URL: getEnv("OCR_SERVICE_URL") || "http://localhost:8080",

  OCR_SERVICE_TOKEN: getEnv("OCR_SERVICE_TOKEN") || "",

  OCR_SERVICE_TIMEOUT_MS: Number(getEnv("OCR_SERVICE_TIMEOUT_MS")) || 2 * 60 * 1000,

  OCR_SERVICE_MAX_ATTEMPTS: Number(getEnv("OCR_SERVICE_MAX_ATTEMPTS")) || 3,

  OCR_SOURCE_URL_TTL_SECONDS: Number(getEnv("OCR_SOURCE_URL_TTL_SECONDS")) || 4 * 60 * 60,

  PAGE_EXTRACTION_CONCURRENCY: Number(getEnv("PAGE_EXTRACTION_CONCURRENCY")) || 1,
  PAGE_EXTRACTION_BREAKER_FAILURES: Number(getEnv("PAGE_EXTRACTION_BREAKER_FAILURES")) || 8,
  PAGE_EXTRACTION_FLUSH_PAGES: Number(getEnv("PAGE_EXTRACTION_FLUSH_PAGES")) || 16,
  PAGE_EXTRACTION_FLUSH_MS: Number(getEnv("PAGE_EXTRACTION_FLUSH_MS")) || 5_000,
  PAGE_EXTRACTION_ACTIVE_REPORT_MS: Number(getEnv("PAGE_EXTRACTION_ACTIVE_REPORT_MS")) || 5_000,

  EXTRACTION_WORKER_TOKEN: getEnv("EXTRACTION_WORKER_TOKEN") || "",
  EXTRACTION_WORKER_URL: getEnv("EXTRACTION_WORKER_URL") || "",
  EXTRACTION_JOB_BUDGET_MS: Number(getEnv("EXTRACTION_JOB_BUDGET_MS")) || 8 * 60 * 1000,
  EXTRACTION_LEASE_TTL_SECONDS: Number(getEnv("EXTRACTION_LEASE_TTL_SECONDS")) || 3 * 60,
  GCP_PROJECT_ID: getEnv("GCP_PROJECT_ID") || "",
  GCP_TASKS_LOCATION: getEnv("GCP_TASKS_LOCATION") || "",
  GCP_TASKS_QUEUE: getEnv("GCP_TASKS_QUEUE") || "",

  GOOGLE_CLIENT_ID: requireEnv("GOOGLE_CLIENT_ID"),
  GOOGLE_CLIENT_SECRET: requireEnv("GOOGLE_CLIENT_SECRET"),
  GOOGLE_CALLBACK_URL: requireEnv("GOOGLE_CALLBACK_URL"),
  JWT_ACCESS_SECRET: requireEnv("JWT_ACCESS_SECRET"),
  JWT_REFRESH_SECRET: requireEnv("JWT_REFRESH_SECRET"),
  ACCESS_TOKEN_TTL: getEnv("ACCESS_TOKEN_TTL") || "1d",
  REFRESH_TOKEN_TTL: getEnv("REFRESH_TOKEN_TTL") || "7d",
  FRONTEND_URL: getEnv("FRONTEND_URL") || "http://localhost:5173",
  COOKIE_SAME_SITE: parseSameSite(getEnv("COOKIE_SAME_SITE")),

  BREVO_API_KEY: getEnv("BREVO_API_KEY") || "",
  BREVO_LIST_ID: Number(getEnv("BREVO_LIST_ID")) || 0,

  LESSON_LIMITS: bool(getEnv("LESSON_LIMITS"), false),
  LESSON_LIMITS_EXEMPT_EMAILS: csv(getEnv("LESSON_LIMITS_EXEMPT_EMAILS")).map((email) => email.toLowerCase()),
  FREE_TRIALS_PER_MONTH: Number(getEnv("FREE_TRIALS_PER_MONTH") || 110),
  STRIPE_SECRET_KEY: (getEnv("STRIPE_SECRET_KEY") || "").trim(),
  STRIPE_WEBHOOK_SECRET: (getEnv("STRIPE_WEBHOOK_SECRET") || "").trim(),
});
