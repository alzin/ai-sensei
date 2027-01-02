import { MAX_LESSON_PAGES } from "@/lib/constants";

export type GuideLanguage = "en" | "ja" | "de" | "ar";

export const GUIDE_LANGUAGES: readonly GuideLanguage[] = ["en", "ja", "de", "ar"];

export function toGuideLanguage(language: string | undefined): GuideLanguage {
  const short = (language ?? "en").slice(0, 2).toLowerCase();
  return (GUIDE_LANGUAGES as readonly string[]).includes(short) ? (short as GuideLanguage) : "en";
}

export type LibraryCommand =
  | { kind: "open"; documentId: string }
  | { kind: "continue" }
  | { kind: "upload" };

export type PageDialogCommand =
  | { kind: "pages"; pages: number[] }
  | { kind: "chapter"; index: number }
  | { kind: "continue" }
  | { kind: "start" }
  | { kind: "cancel" };

interface Titled {
  id: string;
  title: string;
}

const NUMBER_WORDS: Record<GuideLanguage, Record<string, number>> = {
  en: {
    one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
    second: 2, third: 3, fourth: 4, fifth: 5
  },
  de: {
    eins: 1, ein: 1, eine: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8,
    neun: 9, zehn: 10, zweite: 2, dritte: 3, vierte: 4, fünfte: 5
  },
  ja: {},
  ar: {
    واحد: 1, واحدة: 1, اثنين: 2, اثنان: 2, اثنتين: 2, الثانية: 2, ثلاثة: 3, ثلاث: 3, الثالثة: 3,
    أربعة: 4, أربع: 4, اربعة: 4, الرابعة: 4, خمسة: 5, خمس: 5, الخامسة: 5, ستة: 6, ست: 6,
    سبعة: 7, سبع: 7, ثمانية: 8, ثماني: 8, تسعة: 9, تسع: 9, عشرة: 10, عشر: 10
  }
};

const FIRST_WORDS: Record<GuideLanguage, string[]> = {
  en: ["first"],
  de: ["erste", "ersten", "erster"],
  ja: ["最初", "はじめ"],
  ar: ["أول", "اول", "الأولى", "الاولى"]
};

const ALL_WORDS: Record<GuideLanguage, string[]> = {
  en: ["all", "every", "everything"],
  de: ["alle", "alles"],
  ja: ["全部", "すべて", "全て"],
  ar: ["كل", "جميع"]
};

const RANGE_WORDS = ["to", "through", "until", "bis", "から", "إلى", "الى", "حتى"];

const CHAPTER_WORDS: Record<GuideLanguage, string[]> = {
  en: ["chapter", "section", "unit", "lesson"],
  de: ["kapitel", "abschnitt", "lektion"],
  ja: ["章", "チャプター"],
  ar: ["فصل", "الفصل", "باب", "الباب", "درس", "الدرس", "وحدة", "الوحدة"]
};

const PAGE_WORDS: Record<GuideLanguage, string[]> = {
  en: ["page", "pages"],
  de: ["seite", "seiten"],
  ja: ["ページ", "頁"],
  ar: ["صفحة", "الصفحة", "صفحات", "الصفحات"]
};

const RESUME_WORDS: Record<GuideLanguage, string[]> = {
  en: ["continue", "resume", "carry"],
  de: ["weiter", "weitermachen", "fortsetzen"],
  ja: ["続け", "つづけ", "続き", "つづき"],
  ar: ["تابع", "استمر", "أكمل", "اكمل", "واصل"]
};

const CHAPTER_TITLE_WORD_MIN_CHARS = 4;
const CHAPTER_NUMBER_WITHIN_CHARS = 14;

const KEYWORDS: Record<
  "continue" | "upload" | "start" | "cancel",
  Record<GuideLanguage, string[]>
> = {
  continue: {
    en: ["continue", "yes", "yeah", "yep", "open", "resume", "last", "latest", "start", "go"],
    de: ["weiter", "ja", "öffnen", "öffne", "fortsetzen", "letzte", "letztes", "start"],
    ja: ["続け", "つづけ", "はい", "開い", "開く", "最新", "スタート", "始め"],
    ar: ["تابع", "نعم", "افتح", "استمر", "آخر", "ابدأ", "أكمل", "اكمل"]
  },
  upload: {
    en: ["upload", "new", "add"],
    de: ["hochladen", "neu", "neues", "upload"],
    ja: ["アップロード", "新しい"],
    ar: ["رفع", "ارفع", "جديد", "جديدا", "تحميل"]
  },
  start: {
    en: ["start", "begin", "go", "yes", "yeah", "ready", "ok", "okay"],
    de: ["start", "starten", "los", "beginnen", "ja", "fertig", "ok", "okay"],
    ja: ["スタート", "始め", "はじめ", "はい", "開始", "オーケー"],
    ar: ["ابدأ", "ابدا", "نعم", "هيا", "جاهز"]
  },
  cancel: {
    en: ["cancel", "back", "stop", "close"],
    de: ["abbrechen", "zurück", "stopp", "schließen"],
    ja: ["キャンセル", "戻る", "やめ", "閉じ"],
    ar: ["إلغاء", "الغاء", "رجوع", "توقف", "أغلق"]
  }
};

const KANJI_DIGITS: Record<string, number> = {
  一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9
};

function usesWordBoundaries(language: GuideLanguage): boolean {
  return language === "en" || language === "de";
}

function normalizeDigits(text: string): string {
  return text
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[０-９]/g, (digit) => String(digit.charCodeAt(0) - 0xff10));
}

function kanjiToNumber(run: string): number {
  let total = 0;
  let pending = 0;
  for (const char of run) {
    if (char === "十") {
      total += (pending || 1) * 10;
      pending = 0;
    } else {
      pending = KANJI_DIGITS[char] ?? 0;
    }
  }
  return total + pending;
}

function words(text: string): string[] {
  return text.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
}

function mentions(text: string, language: GuideLanguage, keywords: readonly string[]): boolean {
  if (usesWordBoundaries(language)) {
    const tokens = new Set(words(text));
    return keywords.some((keyword) => tokens.has(keyword));
  }
  return keywords.some((keyword) => text.includes(keyword));
}

function clean(text: string): string {
  return normalizeDigits(text).toLowerCase().trim();
}

function spellOutToDigits(text: string, language: GuideLanguage): string {
  let result = text.replace(/[一二三四五六七八九十]+/g, (run) => ` ${kanjiToNumber(run)} `);
  const table = NUMBER_WORDS[language];
  if (usesWordBoundaries(language)) {
    result = result.replace(/[\p{L}]+/gu, (word) =>
      table[word] !== undefined ? String(table[word]) : word
    );
  } else {
    for (const word of Object.keys(table).sort((a, b) => b.length - a.length)) {
      result = result.split(word).join(` ${table[word]} `);
    }
  }
  return result;
}

export function parsePages(spoken: string, language: GuideLanguage, pageCount: number): number[] {
  const text = spellOutToDigits(clean(spoken), language);
  const pages = new Set<number>();

  const separators = RANGE_WORDS.map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  const range = new RegExp(
    `(\\d+)\\s*(?:ページ|頁)?\\s*(?:[-–—~〜]|${separators})\\s*(\\d+)`,
    "gu"
  );
  const rest = text.replace(range, (_match, from: string, to: string) => {
    const low = Math.min(Number(from), Number(to));
    const high = Math.max(Number(from), Number(to));
    for (let page = low; page <= high && pages.size < 50; page += 1) pages.add(page);
    return " ";
  });

  const singles = (rest.match(/\d+/g) ?? []).map(Number);

  if (mentions(text, language, FIRST_WORDS[language])) {
    const count = pages.size === 0 && singles.length === 1 ? singles[0]! : 1;
    for (let page = 1; page <= count; page += 1) pages.add(page);
    if (count === 1) for (const page of singles) pages.add(page);
  } else {
    for (const page of singles) pages.add(page);
  }

  if (pages.size === 0 && mentions(text, language, ALL_WORDS[language])) {
    for (let page = 1; page <= Math.min(pageCount, MAX_LESSON_PAGES); page += 1) pages.add(page);
  }

  return [...pages]
    .filter((page) => Number.isInteger(page) && page >= 1 && page <= pageCount)
    .sort((a, b) => a - b)
    .slice(0, MAX_LESSON_PAGES);
}

function matchTitle(text: string, documents: readonly Titled[]): string | null {
  let best: { id: string; score: number } | null = null;
  for (const document of documents) {
    const title = clean(document.title);
    if (title.length < 3) continue;
    if (text.includes(title)) return document.id;
    const tokens = words(title).filter((token) => token.length >= 3);
    if (tokens.length === 0) continue;
    const said = new Set(words(text));
    const hits = tokens.filter((token) => said.has(token)).length;
    const score = hits / tokens.length;
    if (hits > 0 && score >= 0.6 && (!best || score > best.score)) {
      best = { id: document.id, score };
    }
  }
  return best?.id ?? null;
}

export function parseLibraryCommand(
  transcripts: readonly string[],
  language: GuideLanguage,
  documents: readonly Titled[]
): LibraryCommand | null {
  for (const spoken of transcripts) {
    const text = clean(spoken);
    const documentId = matchTitle(text, documents);
    if (documentId) return { kind: "open", documentId };
    if (mentions(text, language, KEYWORDS.upload[language])) return { kind: "upload" };
    if (mentions(text, language, KEYWORDS.continue[language])) return { kind: "continue" };
  }
  return null;
}

function numberAtTheStart(title: string): number {
  const digits = clean(title).replace(/[一二三四五六七八九十]+/g, (run) => String(kanjiToNumber(run)));
  const found = digits.match(new RegExp(`^\\D{0,${CHAPTER_NUMBER_WITHIN_CHARS}}(\\d+)`));
  return found ? Number(found[1]) : 0;
}

function chapterByNumber(spoken: string, language: GuideLanguage, titles: readonly string[]): number {
  const text = spellOutToDigits(clean(spoken), language);
  if (!mentions(text, language, CHAPTER_WORDS[language])) return -1;
  const number = Number(text.match(/\d+/)?.[0] ?? 0);
  if (number < 1) return -1;
  const numbered = titles.findIndex((title) => numberAtTheStart(title) === number);
  if (numbered >= 0) return numbered;
  return number <= titles.length ? number - 1 : -1;
}

function chapterByTitle(spoken: string, titles: readonly string[]): number {
  const text = clean(spoken);
  const said = new Set(words(text));
  const scores = titles.map((title) => {
    const cleaned = clean(title);
    if (cleaned.length >= CHAPTER_TITLE_WORD_MIN_CHARS && text.includes(cleaned)) return 1;
    const distinctive = words(cleaned).filter((word) => word.length >= CHAPTER_TITLE_WORD_MIN_CHARS);
    if (distinctive.length === 0) return 0;
    return distinctive.filter((word) => said.has(word)).length / distinctive.length;
  });
  const best = Math.max(0, ...scores);
  if (best < 0.5 || scores.filter((score) => score === best).length > 1) return -1;
  return scores.indexOf(best);
}

export function parsePageDialogCommand(
  transcripts: readonly string[],
  language: GuideLanguage,
  pageCount: number,
  chapterTitles: readonly string[] = []
): PageDialogCommand | null {
  for (const spoken of transcripts) {
    const index = chapterByNumber(spoken, language, chapterTitles);
    if (index >= 0) return { kind: "chapter", index };
  }
  for (const spoken of transcripts) {
    if (!mentions(clean(spoken), language, PAGE_WORDS[language])) continue;
    const pages = parsePages(spoken, language, pageCount);
    if (pages.length > 0) return { kind: "pages", pages };
  }
  for (const spoken of transcripts) {
    const index = chapterByTitle(spoken, chapterTitles);
    if (index >= 0) return { kind: "chapter", index };
  }
  for (const spoken of transcripts) {
    const pages = parsePages(spoken, language, pageCount);
    if (pages.length > 0) return { kind: "pages", pages };
  }
  for (const spoken of transcripts) {
    const text = clean(spoken);
    if (mentions(text, language, KEYWORDS.cancel[language])) return { kind: "cancel" };
    if (mentions(text, language, RESUME_WORDS[language])) return { kind: "continue" };
    if (mentions(text, language, KEYWORDS.start[language])) return { kind: "start" };
  }
  return null;
}
