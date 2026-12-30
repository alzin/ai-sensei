import assert from "node:assert/strict";
import { test } from "node:test";

import { buildLiveSessionConfig } from "@/infrastructure/services/ai/openai-live-session.service";
import { QuoteLocator } from "@/domain/logic/citation/quote-locator";
import { longestSharedRun } from "@/domain/logic/citation/shared-run";
import { TextNormalizer } from "@/domain/logic/citation/text-normalizer";
import { TokenSimilarity } from "@/domain/logic/citation/token-similarity";

const locator = new QuoteLocator(new TextNormalizer(), new TokenSimilarity());

const FURIGANA_PAGE = [
  "ほん よ",
  "1 A:あのう、この本 を読 んでもいいですか?",
  "B:どうぞ。",
  "まど あ",
  "2 A:すみません、窓 を開 けてもいいですか?",
  "B:ええ、いいですよ。"
].join("\n");

function located(pageText: string, quote: string): string | null {
  const span = locator.locate(pageText, quote);
  return span ? pageText.slice(span.start, span.end) : null;
}

test("a quote without the spaces that furigana leaves after kanji is still found", () => {
  assert.equal(
    located(FURIGANA_PAGE, "A:あのう、この本を読んでもいいですか?"),
    "A:あのう、この本 を読 んでもいいですか"
  );
});

test("a quote with a wrong item number is found on the line it nearly matches", () => {
  assert.equal(
    located(FURIGANA_PAGE, "3 A:すみません、窓を開けてもいいですか?"),
    "A:すみません、窓 を開 けてもいいですか"
  );
});

test("a sentence that is not on the page stays unfound", () => {
  assert.equal(located(FURIGANA_PAGE, "今日は天気がいいので公園へ散歩に行きましょう"), null);
});

test("words that a scan split in two are still found", () => {
  const page = "Evapo ration is faster on warm, windy days than on cold, still ones.";
  assert.equal(
    located(page, "Evaporation is faster on warm, windy days"),
    "Evapo ration is faster on warm, windy days"
  );
});

test("a quote that only shares its opening words with the page stays unfound", () => {
  const page = "Water moves through the environment in a continuous cycle.";
  assert.equal(located(page, "Water moves through pipes under the city streets"), null);
});

test("the longest shared run reports where it starts in the searched text", () => {
  assert.deepEqual(longestSharedRun("xbcdy", "aabcdz"), { length: 3, start: 2 });
  assert.deepEqual(longestSharedRun("abc", "xyz"), { length: 0, start: 0 });
});

const SESSION_REQUEST = { instructions: "Teach.", voice: "alloy", language: "JA" };

test("a live session does not transcribe the learner unless a model is named", () => {
  const config = buildLiveSessionConfig(SESSION_REQUEST, {
    model: "gpt-realtime-2.1-mini",
    transcriptionModel: ""
  }) as { audio: { input: Record<string, unknown> } };
  assert.equal("transcription" in config.audio.input, false);
  assert.ok(config.audio.input.turn_detection);
});

test("a live session transcribes the learner in the lesson language when a model is named", () => {
  const config = buildLiveSessionConfig(SESSION_REQUEST, {
    model: "gpt-realtime-2.1-mini",
    transcriptionModel: "gpt-transcribe"
  }) as { audio: { input: { transcription: unknown } } };
  assert.deepEqual(config.audio.input.transcription, { model: "gpt-transcribe", languages: ["ja"] });
});
