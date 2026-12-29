// Records the voice guide's fixed sentences, once per language and teacher,
// into public/guide. The app plays these files, so the guide costs nothing
// to run. Re-run after changing a sentence in the locale files:
//
//   OPENAI_API_KEY=... node tools/generate-guide-speech.mjs [--force]
//
// Existing files are kept unless --force is given.
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const force = process.argv.includes("--force");
const apiKey = process.env.OPENAI_API_KEY;
if (!apiKey) {
  console.error("OPENAI_API_KEY is not set.");
  process.exit(1);
}

const MODEL = process.env.OPENAI_SPEECH_MODEL || "gpt-4o-mini-tts";
// The same voices the lesson uses for each teacher.
const VOICES = {
  classic: process.env.OPENAI_SPEECH_VOICE || "alloy",
  human: process.env.OPENAI_SPEECH_VOICE_FEMALE || "coral"
};
const LANGUAGES = ["en", "ja", "de", "ar"];

async function exists(file) {
  try {
    await stat(file);
    return true;
  } catch {
    return false;
  }
}

let made = 0;
let kept = 0;
for (const language of LANGUAGES) {
  const locale = JSON.parse(
    await readFile(path.join(root, "src/i18n/locales", language, "common.json"), "utf8")
  );
  const { lines, linesHuman } = locale.voiceGuide;
  for (const [teacher, voice] of Object.entries(VOICES)) {
    for (const [line, text] of Object.entries(lines)) {
      const input = teacher === "human" ? linesHuman[line] ?? text : text;
      const file = path.join(root, "public/guide", teacher, language, `${line}.mp3`);
      if (!force && (await exists(file))) {
        kept += 1;
        continue;
      }
      const response = await fetch("https://api.openai.com/v1/audio/speech", {
        method: "POST",
        headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
        body: JSON.stringify({ model: MODEL, voice, input, response_format: "mp3" })
      });
      if (!response.ok) {
        console.error(`${teacher}/${language}/${line}: HTTP ${response.status}`);
        process.exit(1);
      }
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, Buffer.from(await response.arrayBuffer()));
      made += 1;
    }
  }
}
console.log(`recorded ${made} file(s), kept ${kept}`);
