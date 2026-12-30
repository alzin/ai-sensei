export const LIVE_CLIENT_SECRET_TTL_SECONDS = 60;

export const AVATAR_MAX_SESSION_SECONDS = 3600;
export const AVATAR_MAX_IDLE_SECONDS = 300;
export const AVATAR_TOKEN_TIMEOUT_MS = 10_000;

export const LIVE_TOOL_SHOW_ON_PAGE = "show_on_page";
export const LIVE_TOOL_END_LESSON = "end_lesson";
export const LIVE_TOOL_BOARD_WRITE = "board_write";
export const LIVE_TOOL_BOARD_DIAGRAM = "board_diagram";
export const LIVE_TOOL_BOARD_PATTERN = "board_pattern";
export const LIVE_TOOL_BOARD_CODE = "board_code";
export const LIVE_TOOL_BOARD_QUESTION = "board_question";

const BOARD_HEADING = { type: "string", description: "A title of a few words." };

export const LIVE_LESSON_TOOLS: ReadonlyArray<Record<string, unknown>> = Object.freeze([
  {
    type: "function",
    name: LIVE_TOOL_SHOW_ON_PAGE,
    description:
      "Highlight one sentence on the learner's page, for exact wording, a definition or a figure. " +
      "Call it first, before you speak about that passage. Never use it two turns in a row.",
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
    name: LIVE_TOOL_BOARD_WRITE,
    description:
      "Write key words or short steps on the board. Call it first, before you speak about them.",
    parameters: {
      type: "object",
      properties: {
        heading: BOARD_HEADING,
        lines: {
          type: "array",
          items: { type: "string" },
          description: "Two to six lines of a few words each. Key words, never full sentences from the page."
        },
        numbered: { type: "boolean", description: "True when the lines are steps in order." }
      },
      required: ["lines"]
    }
  },
  {
    type: "function",
    name: LIVE_TOOL_BOARD_DIAGRAM,
    description:
      "Draw boxes joined by arrows on the board: a process, a cycle, cause and effect, parts of a whole. " +
      "The app places and draws them. Call it first, before you speak about it.",
    parameters: {
      type: "object",
      properties: {
        heading: BOARD_HEADING,
        nodes: {
          type: "array",
          items: { type: "string" },
          description: "Two to eight box labels of one to three words, in the order you will explain them."
        },
        links: {
          type: "array",
          description: "The arrows. For a cycle, link the last box back to the first.",
          items: {
            type: "object",
            properties: {
              from: { type: "integer", description: "Position of the starting box in nodes, counting from 1." },
              to: { type: "integer", description: "Position of the box the arrow points to, counting from 1." },
              label: { type: "string", description: "Optional: one to three words on the arrow." }
            },
            required: ["from", "to"]
          }
        }
      },
      required: ["nodes", "links"]
    }
  },
  {
    type: "function",
    name: LIVE_TOOL_BOARD_PATTERN,
    description:
      "Show a sentence pattern or formula with slots to fill, for language and grammar. " +
      "Call it first, before you speak about it.",
    parameters: {
      type: "object",
      properties: {
        heading: BOARD_HEADING,
        parts: {
          type: "array",
          description: "The pattern from start to end, split into fixed words and slots.",
          items: {
            type: "object",
            properties: {
              text: { type: "string", description: "A fixed word, or the name of the slot such as subject or verb." },
              slot: { type: "boolean", description: "True when the learner fills this part in." }
            },
            required: ["text"]
          }
        },
        examples: {
          type: "array",
          items: { type: "string" },
          description: "One to three short example sentences that follow the pattern."
        }
      },
      required: ["parts"]
    }
  },
  {
    type: "function",
    name: LIVE_TOOL_BOARD_CODE,
    description:
      "Show code on the board, at most twelve lines. JavaScript is run for real and its output comes back to you. " +
      "Call it first, before you speak about the code.",
    parameters: {
      type: "object",
      properties: {
        language: { type: "string", description: "The language name in lower case, such as javascript, python, rust." },
        code: { type: "string", description: "The code, with line breaks and indentation." },
        expected_output: {
          type: "string",
          description: "What the code prints. Needed for every language except JavaScript."
        },
        learner_predicts: {
          type: "boolean",
          description: "True to hide the output until the learner has guessed it and pressed the button."
        }
      },
      required: ["language", "code"]
    }
  },
  {
    type: "function",
    name: LIVE_TOOL_BOARD_QUESTION,
    description:
      "Put a question card on the board that the learner can answer by tapping or by voice. " +
      "Call it first, then ask the same question aloud.",
    parameters: {
      type: "object",
      properties: {
        question: { type: "string", description: "One short question." },
        choices: {
          type: "array",
          items: { type: "string" },
          description: "Two to four short choices. Leave out for an open question."
        },
        correct: {
          type: "integer",
          description: "Position of the correct choice, counting from 1. Leave out when any choice is fine."
        }
      },
      required: ["question"]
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
