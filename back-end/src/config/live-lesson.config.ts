export const LIVE_CLIENT_SECRET_TTL_SECONDS = 60;
export const LIVE_CALLS_URL = "https://api.openai.com/v1/realtime/calls";
export const LIVE_CALL_TIMEOUT_MS = 15_000;
export const LIVE_MAX_OUTPUT_TOKENS = 2000;

export const AVATAR_MAX_SESSION_SECONDS = 3600;
export const AVATAR_MAX_IDLE_SECONDS = 300;
export const AVATAR_TOKEN_TIMEOUT_MS = 10_000;
export const AVATAR_ROOM_MAX_SECONDS = 1800;
export const AVATAR_ROOM_TOKEN_SPARE_SECONDS = 300;
export const AVATAR_ROOM_START_TIMEOUT_MS = 20_000;
export const AVATAR_ROOM_START_WAITS_MS: readonly number[] = [800, 1000, 1200, 1500, 1500];
export const AVATAR_ROOM_UNUSED_SECONDS = 30;
export const AVATAR_ROOM_DESERTED_SECONDS = 10;

export const LIVE_TOOL_SHOW_ON_PAGE = "show_on_page";
export const LIVE_TOOL_END_LESSON = "end_lesson";
export const LIVE_TOOL_BOARD_WRITE = "board_write";
export const LIVE_TOOL_BOARD_DIAGRAM = "board_diagram";
export const LIVE_TOOL_BOARD_PATTERN = "board_pattern";
export const LIVE_TOOL_BOARD_CODE = "board_code";
export const LIVE_TOOL_BOARD_QUESTION = "board_question";
export const LIVE_TOOL_BOARD_TABLE = "board_table";
export const LIVE_TOOL_BOARD_MATH = "board_math";
export const LIVE_TOOL_BOARD_GRAPH = "board_graph";
export const LIVE_TOOL_BOARD_SKETCH = "board_sketch";
export const LIVE_TOOL_TEACH_STEP = "teach_step";
export const LIVE_TOOL_DRAW_IDEA = "draw_idea";
export const LIVE_TOOL_OPEN_CHAPTER = "open_chapter";

const BOARD_HEADING = { type: "string", description: "A title of a few words." };
const SKETCH_TONE = {
  type: "string",
  enum: ["normal", "important", "faint"],
  description: "important for the one shape the idea is about, faint for helper lines."
};

export const BOARD_SKETCH_TOOL: Readonly<Record<string, unknown>> = Object.freeze({
  type: "function",
  name: LIVE_TOOL_BOARD_SKETCH,
  description:
    "Draw your own picture from simple shapes when no other board tool fits: a triangle with its sides named, " +
    "forces on an object, a network of computers, layers, a map. The board is 100 wide and 60 high; " +
    "x grows to the right and y grows downward. Call it first, before you speak about it.",
  parameters: {
    type: "object",
    properties: {
      heading: BOARD_HEADING,
      shapes: {
        type: "array",
        description:
          "Two to twenty shapes in the order you will explain them, as few as the idea needs. Every shape is one thing you name, " +
          "or one line or arrow between two of them: nothing only for decoration. Keep everything between 5 and 95 across, " +
          "5 and 55 down, with clear space between the shapes: they do not overlap, a line or arrow starts and ends at the edge " +
          "of the shapes it joins, and none runs through a shape on its way. Leave room so labels do not overlap. " +
          "A box may hold smaller boxes: its label is then written on its top edge.",
        items: {
          type: "object",
          properties: {
            shape: { type: "string", enum: ["box", "circle", "line", "arrow", "polygon", "text"] },
            x: { type: "number", description: "Left edge of a box, centre of a circle or text, start of a line or arrow." },
            y: { type: "number", description: "Top edge of a box, centre of a circle or text, start of a line or arrow." },
            x2: { type: "number", description: "End of a line or arrow." },
            y2: { type: "number", description: "End of a line or arrow." },
            width: { type: "number", description: "Width of a box." },
            height: { type: "number", description: "Height of a box." },
            radius: { type: "number", description: "Radius of a circle." },
            points: {
              type: "array",
              items: { type: "number" },
              description: "Corners of a polygon as x, y, x, y and so on."
            },
            text: {
              type: "string",
              description:
                "One to three words: the label of a box or circle, the label on a line or arrow, or the text itself. " +
                "Write each name once in the sketch. A box or circle with a name is big enough to hold it: " +
                "a box at least 14 wide and 8 high, a circle of radius 7 or more."
            },
            tone: SKETCH_TONE
          },
          required: ["shape"]
        }
      }
    },
    required: ["shapes"]
  }
});

export const BOARD_LAYOUT_TOOL: Readonly<Record<string, unknown>> = Object.freeze({
  type: "function",
  name: "board_layout",
  description:
    "A picture of things that sit inside named areas, such as values in the stack and the heap, machines on two networks, " +
    "parts of a cell or layers of a system. It is laid out for you: give no positions.",
  parameters: {
    type: "object",
    properties: {
      heading: BOARD_HEADING,
      caption: {
        type: "string",
        description:
          "Optional. The one line of code or the few words from the page that this picture shows, at most 40 characters."
      },
      regions: {
        type: "array",
        description: "One to three areas, drawn side by side, in the order you explain them.",
        items: {
          type: "object",
          properties: {
            title: { type: "string", description: "The area's name, one to three words." },
            holds: {
              type: "array",
              description: "The things inside this area, top to bottom, in the order you explain them. At most four.",
              items: {
                type: "object",
                properties: {
                  text: {
                    type: "string",
                    description: "The thing's name, one to three words. Leave it empty for a bare row of cells."
                  },
                  parts: {
                    type: "array",
                    items: { type: "string" },
                    description:
                      "Optional. Its own fields or parts, each one or two words, at most five. Leave it out for a plain box."
                  },
                  across: {
                    type: "boolean",
                    description:
                      "true sets the parts side by side as a row of cells, such as the letters of a text or the slots of an array. Otherwise they are stacked."
                  }
                },
                required: ["text"]
              }
            }
          },
          required: ["title", "holds"]
        }
      },
      arrows: {
        type: "array",
        description:
          "Optional. Arrows between things, such as a pointer to what it points at. Name each end by the exact text of a thing, a part or an area; a bare row of cells is named by its cells joined together.",
        items: {
          type: "object",
          properties: {
            from: { type: "string" },
            to: { type: "string" },
            label: { type: "string", description: "Optional, one or two words." }
          },
          required: ["from", "to"]
        }
      },
      important: { type: "string", description: "Optional. The exact text of the one thing the idea is about." }
    },
    required: ["heading", "regions"]
  }
});

export const LIVE_LESSON_TOOLS: ReadonlyArray<Record<string, unknown>> = Object.freeze([
  {
    type: "function",
    name: LIVE_TOOL_TEACH_STEP,
    description:
      "Start one step of the LESSON PLAN. It puts the drawing prepared for that step on the board and returns your notes: " +
      "what the learner now sees and what to say about it. Call it before you explain the step. " +
      "After the last step, call it with the next number: the app then turns to the next pages of the book.",
    parameters: {
      type: "object",
      properties: {
        step: { type: "integer", description: "The number of the step in the LESSON PLAN, counting from 1." }
      },
      required: ["step"]
    }
  },
  {
    type: "function",
    name: LIVE_TOOL_DRAW_IDEA,
    description:
      "Have a clear picture drawn for something that is not a step of the LESSON PLAN: the learner asks to see something, " +
      "asks for an example, or did not understand and a different picture would help. It puts the drawing on the board and " +
      "returns your notes: what the learner now sees and what to say about it. It takes a few seconds, so say one short " +
      "sentence first, such as \"Sure, let me show you.\"",
    parameters: {
      type: "object",
      properties: {
        idea: {
          type: "string",
          description: "What the learner should understand from the picture, in one or two sentences."
        },
        show: {
          type: "string",
          description:
            "What to draw, in a few words, and what kind of picture it is: for example \"the page's code that creates the String\", " +
            "\"a table that compares the two\", \"a small example in code\". Describe it; never write the code or the table yourself."
        }
      },
      required: ["idea", "show"]
    }
  },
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
          description:
            "Two to six lines of a few words each. Key words, never full sentences from the page. " +
            "Wrap the one or two words that matter most in **two stars**. " +
            "For Japanese, give a kanji word its reading as {漢字|かんじ}."
        },
        numbered: { type: "boolean", description: "True when the lines are steps in order." },
        mark: {
          type: "string",
          enum: ["important", "warning", "tip"],
          description:
            "Leave this out in almost every call. Use important only for the single rule of the whole lesson, " +
            "warning for a common mistake, tip for a shortcut."
        },
        big: { type: "boolean", description: "True only when there is exactly one line: a single key term or number, written large." }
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
        },
        important: {
          type: "array",
          items: { type: "integer" },
          description: "Optional: positions of the one or two boxes to colour as the key ones, counting from 1."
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
        language: { type: "string", description:
            "The language this code is really written in, in lower case, such as python, java, rust or javascript." },
        code: { type: "string", description: "The code, with line breaks and indentation." },
        expected_output: {
          type: "string",
          description: "What the page shows that the code prints, for a language other than JavaScript. Leave it out when the page does not show it."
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
        answer: {
          type: "string",
          description: "The correct choice, copied exactly from choices. Leave out when any choice is fine."
        }
      },
      required: ["question"]
    }
  },
  {
    type: "function",
    name: LIVE_TOOL_BOARD_TABLE,
    description:
      "Draw a small table on the board to compare things side by side: two tenses, two tools, before and after, " +
      "word and meaning. Call it first, before you speak about it.",
    parameters: {
      type: "object",
      properties: {
        heading: BOARD_HEADING,
        columns: {
          type: "array",
          items: { type: "string" },
          description: "Two to four column titles of one or two words."
        },
        rows: {
          type: "array",
          description: "Two to six rows in the order you will explain them.",
          items: {
            type: "object",
            properties: {
              c1: { type: "string", description: "The cell under the first column." },
              c2: { type: "string", description: "The cell under the second column." },
              c3: { type: "string", description: "The cell under the third column, when there is one." },
              c4: { type: "string", description: "The cell under the fourth column, when there is one." }
            },
            required: ["c1", "c2"]
          }
        },
        important_row: {
          type: "integer",
          description: "Optional: position of the one row to colour, counting from 1."
        }
      },
      required: ["columns", "rows"]
    }
  },
  {
    type: "function",
    name: LIVE_TOOL_BOARD_MATH,
    description:
      "Write an equation or a whole worked solution on the board in proper math notation. " +
      "Put every step of the calculation in this one call, one step per item, from the starting equation to the answer. " +
      "For mathematics, physics, chemistry and statistics. Call it first, before you speak about it.",
    parameters: {
      type: "object",
      properties: {
        heading: BOARD_HEADING,
        steps: {
          type: "array",
          description: "One to six steps in the order you will explain them. A solution is never a single step.",
          items: {
            type: "object",
            properties: {
              math: {
                type: "string",
                description: "The step in simple LaTeX without dollar signs, such as x^2 + 3x = 10 or \\frac{a}{b}."
              },
              note: { type: "string", description: "Optional: two to five plain words on what happened in this step." }
            },
            required: ["math"]
          }
        }
      },
      required: ["steps"]
    }
  },
  {
    type: "function",
    name: LIVE_TOOL_BOARD_GRAPH,
    description:
      "Draw a graph on the board. kind bar compares amounts, kind line shows change over time, " +
      "kind function plots a curve from a formula in x. Call it first, before you speak about it.",
    parameters: {
      type: "object",
      properties: {
        heading: BOARD_HEADING,
        kind: { type: "string", enum: ["bar", "line", "function"] },
        labels: {
          type: "array",
          items: { type: "string" },
          description: "For bar and line: two to eight short names, one per value."
        },
        values: {
          type: "array",
          items: { type: "number" },
          description: "For bar and line: one number per label. Only numbers from the material or simple made-up ones."
        },
        expression: {
          type: "string",
          description:
            "For function: the formula written with x, such as x^2 - 4, 2x + 1, sin(x) or sqrt(x). " +
            "When the material uses another letter such as t, write x in its place."
        },
        x_from: { type: "number", description: "For function: where the curve starts. Default -5." },
        x_to: { type: "number", description: "For function: where the curve ends. Default 5." },
        x_label: { type: "string", description: "Optional: what the bottom axis measures." },
        y_label: { type: "string", description: "Optional: what the side axis measures." },
        unit: { type: "string", description: "Optional: a short unit shown after the values, such as % or km." },
        important: {
          type: "integer",
          description: "Optional, for bar and line: position of the one value to colour, counting from 1."
        }
      },
      required: ["kind"]
    }
  },
  {
    type: "function",
    name: LIVE_TOOL_OPEN_CHAPTER,
    description:
      "Open another part of the learner's book: another chapter, another topic of the book, or a page number. " +
      "Call it only when the learner asks to go there.",
    parameters: {
      type: "object",
      properties: {
        topic: {
          type: "string",
          description:
            'What the learner wants to open, in their own words: a chapter\'s name, a topic, "the next chapter" or "page 50".'
        }
      },
      required: ["topic"]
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
