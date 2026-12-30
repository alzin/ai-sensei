import { segmentText } from "@/lib/textSegmentation";
import { CaptionController } from "@/services/speech/CaptionController";
import type { SegmentedText, SpeechCaption } from "@/types";

const SENTENCE = /[^.!?。！？؟…]*[.!?。！？؟…]+["'”’」』)\]]*\s*/gu;
const MIN_WORD_SECONDS = 0.15;
const MAX_WORD_SECONDS = 0.8;
const MIN_WORDS_TO_CALIBRATE = 8;
const CALIBRATION_WEIGHT = 0.4;
const STARTING_WORD_SECONDS = 0.4;

export function takeSentences(buffer: string): { sentences: string[]; rest: string } {
  const sentences: string[] = [];
  let consumed = 0;
  for (const match of buffer.matchAll(SENTENCE)) {
    sentences.push(match[0].trim());
    consumed = (match.index ?? 0) + match[0].length;
  }
  return { sentences: sentences.filter(Boolean), rest: buffer.slice(consumed) };
}

export function calibrateWordSeconds(current: number, spokenMs: number, words: number): number {
  if (words < MIN_WORDS_TO_CALIBRATE || spokenMs <= 0) return current;
  const measured = spokenMs / 1000 / words;
  if (measured < MIN_WORD_SECONDS || measured > MAX_WORD_SECONDS) return current;
  return current * (1 - CALIBRATION_WEIGHT) + measured * CALIBRATION_WEIGHT;
}

export class LiveCaptionPacer {
  private readonly caption: CaptionController;
  private buffer = "";
  private queue: SegmentedText[] = [];
  private playing = false;
  private timer: number | null = null;
  private wordSeconds = STARTING_WORD_SECONDS;
  private playStartedAt = 0;
  private wordsQueued = 0;

  constructor(emit: (caption: SpeechCaption | null) => void) {
    this.caption = new CaptionController(emit);
  }

  push(delta: string): void {
    const { sentences, rest } = takeSentences(this.buffer + delta);
    this.buffer = rest;
    this.enqueue(sentences);
  }

  flush(): void {
    const tail = this.buffer.trim();
    this.buffer = "";
    this.enqueue(tail ? [tail] : []);
  }

  audioStarted(): void {
    if (this.playing) return;
    this.playing = true;
    this.playStartedAt = performance.now();
    this.advance();
  }

  audioFinished(): void {
    if (this.playing) {
      this.wordSeconds = calibrateWordSeconds(
        this.wordSeconds,
        performance.now() - this.playStartedAt,
        this.wordsQueued
      );
    }
    this.reset();
  }

  showLearner(words: string): void {
    if (this.playing) return;
    const segmented = segmentText(words);
    if (segmented.words.length === 0) return;
    this.caption.reveal(segmented, segmented.words.length * this.wordSeconds * 1000, "user");
  }

  reset(): void {
    this.clearTimer();
    this.playing = false;
    this.buffer = "";
    this.queue = [];
    this.wordsQueued = 0;
    this.caption.reset();
  }

  private enqueue(sentences: string[]): void {
    for (const sentence of sentences) {
      const segmented = segmentText(sentence);
      if (segmented.words.length === 0) continue;
      this.wordsQueued += segmented.words.length;
      this.queue.push(segmented);
    }
    this.advance();
  }

  private advance(): void {
    if (!this.playing || this.timer !== null) return;
    const segmented = this.queue.shift();
    if (!segmented) return;
    const durationMs = segmented.words.length * this.wordSeconds * 1000;
    this.caption.reveal(segmented, durationMs, "teacher");
    this.timer = window.setTimeout(() => {
      this.timer = null;
      this.advance();
    }, durationMs);
  }

  private clearTimer(): void {
    if (this.timer === null) return;
    window.clearTimeout(this.timer);
    this.timer = null;
  }
}
