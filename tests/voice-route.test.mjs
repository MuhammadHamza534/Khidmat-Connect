import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const route = await readFile(new URL("../app/api/voice/route.js", import.meta.url), "utf8");
const page = await readFile(new URL("../app/page.js", import.meta.url), "utf8");

test("voice route uses current Gemini 3.8 TTS models, not the shut-down previews", () => {
  assert.match(route, /gemini-3\.8-flash-lite-tts/);
  assert.match(route, /gemini-3\.8-flash-tts/);
  // The old models may only be mentioned in the explanatory comment,
  // never in the model list that is actually called.
  const modelList = route.slice(route.indexOf("const TTS_MODELS"), route.indexOf("const DEAD_TTS_MODELS"));
  assert.doesNotMatch(modelList, /preview-tts/);
});

test("voice route sends verbatim transcript with style in speechMetadata", () => {
  assert.match(route, /speechMetadata: \{ style: URDU_STYLE \}/);
  assert.match(route, /languageCode = "ur-PK"/);
  assert.match(route, /responseModalities: \["AUDIO"\]/);
});

test("client stops calling Gemini voice after a failure", () => {
  assert.match(page, /state: "failed", failedAt: Date\.now\(\)/);
  assert.match(page, /error\?\.status !== 429/);
});

test("client warms salam and first question on page load", () => {
  assert.match(page, /warmVoice\(phrases\[0\]\);\s+warmVoice\(phrases\[1\]\);/);
  assert.match(page, /voiceRawCacheRef/);
});

test("client sends Urdu script to Gemini TTS for correct pronunciation", () => {
  assert.match(page, /spokenScriptFor\(text\)/);
  assert.match(page, /اَلسَّلَامُ/);
  assert.match(route, /native Pakistani Urdu/);
  const modelList = route.slice(route.indexOf("const TTS_MODELS"), route.indexOf("const DEAD_TTS_MODELS"));
  assert.ok(modelList.indexOf("gemini-3.8-flash-tts") < modelList.indexOf("gemini-3.8-flash-lite-tts"));
});

test("salam carries full diacritics so the u is pronounced", () => {
  assert.match(page, /اَلسَّلَامُ عَلَيْكُمْ/);
  assert.match(route, /Assalaamu Alaikum/);
  assert.match(route, /Sulafat/);
});
