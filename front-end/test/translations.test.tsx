import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

type Texts = { [key: string]: string | Texts };

const LANGUAGES = ["ar", "de", "ja"];
const PLURAL = /_(zero|one|two|few|many|other)$/;

const textsOf = (language: string) =>
  JSON.parse(
    readFileSync(path.resolve(import.meta.dirname, `../src/i18n/locales/${language}/common.json`), "utf8")
  ) as Texts;

function flat(texts: Texts, prefix = ""): [string, string][] {
  return Object.entries(texts).flatMap(([key, value]) =>
    typeof value === "string" ? [[prefix + key, value] as [string, string]] : flat(value, `${prefix}${key}.`)
  );
}

const names = (text: string) => [...text.matchAll(/\{\{(\w+)\}\}/g)].map(([, name]) => name).sort();
const english = new Map(flat(textsOf("en")).map(([key, text]) => [key.replace(PLURAL, ""), names(text)]));

for (const language of LANGUAGES) {
  test(`every text exists in ${language}, with the same values filled in`, () => {
    const translated = flat(textsOf(language));
    const keys = new Set(translated.map(([key]) => key.replace(PLURAL, "")));
    assert.deepEqual([...english.keys()].filter((key) => !keys.has(key)), []);
    assert.deepEqual([...keys].filter((key) => !english.has(key)), []);
    for (const [key, text] of translated) {
      const wanted = english.get(key.replace(PLURAL, ""))!;
      if (!PLURAL.test(key)) assert.deepEqual(names(text), wanted, key);
    }
  });
}
