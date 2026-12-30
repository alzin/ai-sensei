export const LIVE_CLIENT_SECRET_TTL_SECONDS = 60;

export const AVATAR_MAX_SESSION_SECONDS = 3600;
export const AVATAR_MAX_IDLE_SECONDS = 300;
export const AVATAR_TOKEN_TIMEOUT_MS = 10_000;

export const LIVE_TOOL_SHOW_ON_PAGE = "show_on_page";
export const LIVE_TOOL_END_LESSON = "end_lesson";

export const LIVE_LESSON_TOOLS: ReadonlyArray<Record<string, unknown>> = Object.freeze([
  {
    type: "function",
    name: LIVE_TOOL_SHOW_ON_PAGE,
    description:
      "Highlight on the learner's screen the passage you are about to explain. " +
      "Call it first, before you speak about that passage.",
    parameters: {
      type: "object",
      properties: {
        page: {
          type: "integer",
          description: "The page number from the ===== PAGE N ===== header above the passage."
        },
        quote: {
          type: "string",
          description:
            "One sentence or heading copied word-for-word from that page, at most about twenty words. " +
            "Never join separate sentences, list items or table cells."
        }
      },
      required: ["page", "quote"]
    }
  },
  {
    type: "function",
    name: LIVE_TOOL_END_LESSON,
    description:
      "End the lesson. Call it only after the learner clearly asked to stop and you said goodbye.",
    parameters: { type: "object", properties: {} }
  }
]);
