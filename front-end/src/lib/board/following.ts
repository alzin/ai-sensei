import { pieceCues, pieceIsSaid, piecesHeard } from "./pieces";

export interface Following {
  total: number;
  atTheEnd: number;
  waitsForWords: boolean;
  reached(said: string, shown: number): number;
  isComing(words: string, shown: number): boolean;
}

export function followPieces(texts: string[]): Following {
  const cues = pieceCues(texts);
  return {
    total: cues.length,
    atTheEnd: cues.length,
    waitsForWords: false,
    reached: (said, shown) => piecesHeard(cues, said, shown),
    isComing: (words, shown) => pieceIsSaid(cues, words, shown)
  };
}

const WITHOUT_SPACES = "\\u3040-\\u30ff\\u3400-\\u9fff\\uac00-\\ud7af\\u0e00-\\u0e7f";
const UNIT = new RegExp(`[${WITHOUT_SPACES}]|(?:(?![${WITHOUT_SPACES}])[\\p{L}\\p{N}])+`, "gu");
const SINGLE_CHARACTER = new RegExp(`^[${WITHOUT_SPACES}]$`);
const OPENING_WORDS = 4;
const OPENING_CHARACTERS = 8;
const SHARE_OF_AN_OPENING = 0.75;
const ROOM_IN_AN_OPENING = 2;
const LONGER_IN_OTHER_WORDS = 1.6;
const WORDS_BEFORE_MOVING_ON = 12;

function unitsOf(text: string): string[] {
  return text.toLowerCase().match(UNIT) ?? [];
}

function openingOf(units: string[]): string[] {
  const characters = units.slice(0, OPENING_CHARACTERS).filter((unit) => SINGLE_CHARACTER.test(unit)).length;
  return units.slice(0, characters > OPENING_WORDS ? OPENING_CHARACTERS : OPENING_WORDS);
}

function keptInOrder(wanted: string[], heard: string[]): { kept: number; length: number } {
  let kept = 0;
  let length = 0;
  for (const unit of wanted) {
    const at = heard.indexOf(unit, length);
    if (at < 0) continue;
    kept += 1;
    length = at + 1;
  }
  return { kept, length };
}

function endOfOpening(opening: string[], heard: string[], share: number): number {
  if (opening.length === 0) return -1;
  const enough = Math.ceil(opening.length * share);
  for (let start = 0; start < heard.length; start++) {
    if (!opening.slice(0, 2).includes(heard[start]!)) continue;
    const { kept, length } = keptInOrder(opening, heard.slice(start, start + opening.length + ROOM_IN_AN_OPENING));
    if (kept >= enough) return start + length;
  }
  return -1;
}

export function followSentences(sentences: string[]): Following {
  const units = sentences.map(unitsOf);
  const openings = units.map(openingOf);
  let begun = 0;
  let heardUpTo = 0;

  const advance = (heard: string[]): boolean => {
    const since = heard.slice(heardUpTo);
    const next = endOfOpening(openings[begun] ?? [], since, SHARE_OF_AN_OPENING);
    if (next >= 0) {
      begun += 1;
      heardUpTo += next;
      return true;
    }
    const afterNext = endOfOpening(openings[begun + 1] ?? [], since, 1);
    if (afterNext >= 0) {
      begun += 2;
      heardUpTo += afterNext;
      return true;
    }
    const current = units[Math.max(0, begun - 1)] ?? [];
    const longest = Math.ceil(current.length * LONGER_IN_OTHER_WORDS) + WORDS_BEFORE_MOVING_ON;
    if (since.length < longest) return false;
    begun = Math.max(begun, 1) + 1;
    heardUpTo += longest;
    return true;
  };

  return {
    total: sentences.length,
    atTheEnd: sentences.length + 1,
    waitsForWords: true,
    reached: (said, shown) => {
      const heard = unitsOf(said);
      while (begun < sentences.length && advance(heard));
      return Math.min(sentences.length, Math.max(shown, begun));
    },
    isComing: () => false
  };
}
