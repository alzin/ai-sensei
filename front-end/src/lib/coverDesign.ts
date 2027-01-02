export type CoverMotif =
  | "shield"
  | "arches"
  | "letters"
  | "speech"
  | "cell"
  | "columns"
  | "curve"
  | "gear"
  | "hills"
  | "rings"
  | "waves";

export interface CoverColors {
  paper: string;
  ink: string;
  art: string;
  detail: string;
}

export interface CoverDesign {
  motif: CoverMotif;
  colors: CoverColors;
}

const WHITE = "oklch(0.99 0.009 86)";
const NIGHT = "oklch(0.215 0.04 277)";

const COLORS = {
  clay: { paper: "oklch(0.62 0.15 42)", ink: WHITE, art: "oklch(0.34 0.09 35)", detail: "oklch(0.74 0.13 50)" },
  cream: { paper: "oklch(0.95 0.03 85)", ink: NIGHT, art: "oklch(0.5 0.15 28)", detail: NIGHT },
  blue: { paper: "oklch(0.5 0.12 255)", ink: WHITE, art: "oklch(0.83 0.07 235)", detail: "oklch(0.36 0.09 255)" },
  forest: { paper: "oklch(0.33 0.065 165)", ink: WHITE, art: "oklch(0.72 0.13 160)", detail: "oklch(0.3 0.06 165)" },
  sun: { paper: "oklch(0.89 0.16 95)", ink: NIGHT, art: WHITE, detail: NIGHT },
  rose: { paper: "oklch(0.56 0.15 350)", ink: WHITE, art: "oklch(0.86 0.07 350)", detail: "oklch(0.45 0.15 350)" },
  walnut: { paper: "oklch(0.52 0.1 50)", ink: WHITE, art: "oklch(0.93 0.03 85)", detail: "oklch(0.87 0.15 88)" },
  violet: { paper: "oklch(0.48 0.14 290)", ink: WHITE, art: "oklch(0.82 0.1 290)", detail: "oklch(0.33 0.12 290)" }
} satisfies Record<string, CoverColors>;

const TOPICS: ReadonlyArray<{ about: RegExp; design: CoverDesign }> = [
  { about: /securit|privacy|sicherheit|セキュリティ|أمن|امن/iu, design: { motif: "shield", colors: COLORS.forest } },
  { about: /architect|architekt|building|建築|設計|عمار/iu, design: { motif: "arches", colors: COLORS.blue } },
  { about: /gramm|vocabular|spelling|writing|wortschatz|文法|単語|قواعد|مفردات/iu, design: { motif: "letters", colors: COLORS.cream } },
  { about: /english|german|deutsch|japanese|arabic|spanish|language|sprache|英語|日本語|会話|لغة|إنجليزي/iu, design: { motif: "speech", colors: COLORS.sun } },
  { about: /biolog|\bcells?\b|anatom|medic|health|生物|医学|أحياء|طب/iu, design: { motif: "cell", colors: COLORS.rose } },
  { about: /histor|ancient|\blaws?\b|geschicht|歴史|法律|تاريخ|قانون/iu, design: { motif: "columns", colors: COLORS.walnut } },
  { about: /math|statisti|algebra|calculus|physi|数学|統計|物理|رياضيات|إحصاء|فيزياء/iu, design: { motif: "curve", colors: COLORS.violet } },
  { about: /rust|python|java|program|coding|software|algorithm|engineering|プログラ|工学|برمج|هندسة/iu, design: { motif: "gear", colors: COLORS.clay } }
];

const PLAIN_MOTIFS: readonly CoverMotif[] = ["hills", "rings", "waves"];
const PLAIN_COLORS: readonly CoverColors[] = Object.values(COLORS);

const PAGE_IS_PLAIN_FROM = 0.84;
const WHITE_FROM = 232;

const TITLE_WIDTH_SHARE = 0.74;
const LETTER_WIDTH_EM = 0.62;
const LARGEST_TITLE = 0.125;
const SMALLEST_TITLE = 0.075;
const LONG_TITLE_CHARS = 42;
const LONG_TITLE_SIZE = 0.094;

function numberFrom(text: string): number {
  let hash = 2166136261;
  for (const char of text) hash = Math.imul(hash ^ char.codePointAt(0)!, 16777619) >>> 0;
  return hash;
}

export function coverDesign(title: string, id: string): CoverDesign {
  const topic = TOPICS.find(({ about }) => about.test(title));
  if (topic) return topic.design;
  const number = numberFrom(id);
  return {
    motif: PLAIN_MOTIFS[number % PLAIN_MOTIFS.length]!,
    colors: PLAIN_COLORS[Math.floor(number / PLAIN_MOTIFS.length) % PLAIN_COLORS.length]!
  };
}

export function coverTitleSize(title: string): number {
  const longestWord = Math.max(1, ...(title.match(/[\p{Script=Latin}\p{Script=Arabic}\p{N}]+/gu) ?? []).map((word) => word.length));
  const fitting = TITLE_WIDTH_SHARE / (longestWord * LETTER_WIDTH_EM);
  const largest = title.length > LONG_TITLE_CHARS ? LONG_TITLE_SIZE : LARGEST_TITLE;
  return Math.max(SMALLEST_TITLE, Math.min(largest, fitting));
}

export function isPlainPage(rgba: ArrayLike<number>): boolean {
  let white = 0;
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i]! >= WHITE_FROM && rgba[i + 1]! >= WHITE_FROM && rgba[i + 2]! >= WHITE_FROM) white += 1;
  }
  return white / (rgba.length / 4) >= PAGE_IS_PLAIN_FROM;
}
