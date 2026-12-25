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

test("voice is restored to the pre-animation version Muhammad confirmed was good", () => {
  // Gemini TTS receives the Roman Urdu text exactly as written. Converting
  // it to Urdu script / aeraab garbled the salam ("ila sima ula").
  assert.match(page, /body: JSON\.stringify\(\{ text: TTS_TEXT_OVERRIDES\[text\] \|\| text \}\)/);
  assert.doesNotMatch(page, /spokenScriptFor/);
  assert.doesNotMatch(page, /Assalaamu/);
  assert.match(page, /السلام علیکم۔ میں خدمت/);
  assert.match(route, /transcript is written in Roman Urdu/);
  assert.match(route, /Say Assalam u Alaikum with correct Urdu pronunciation/);
  assert.doesNotMatch(route, /Assalaamu|Sulafat/);
  assert.match(route, /"Kore"/);
  const modelList = route.slice(route.indexOf("const TTS_MODELS"), route.indexOf("const DEAD_TTS_MODELS"));
  assert.ok(modelList.indexOf("gemini-3.8-flash-lite-tts") < modelList.indexOf("gemini-3.8-flash-tts"));
});

test("old voice is pinned so leftover env lines cannot change it", () => {
  assert.doesNotMatch(route, /GEMINI_TTS_VOICE|GEMINI_TTS_MODEL/);
  assert.match(route, /voiceName: "Kore"/);
  assert.match(route, /kore-lite-first-v2/);
});

test("only the first sentence spelling is adjusted for TTS", () => {
  assert.match(page, /"Assalaam u Alaikum\. Main Khidmat Connect hoon\./);
  assert.match(page, /"Assalaam u Alaikum\. Khidmat Connect mein khush amdeed\."/);
  // Screen/guide text itself is unchanged.
  assert.match(page, /"Assalam u Alaikum\. Main Khidmat Connect hun\. Sharm ki koi baat nahi\./);
  const overrides = page.slice(page.indexOf("const TTS_TEXT_OVERRIDES"), page.indexOf("const URDU_SCRIPT_FALLBACK"));
  assert.equal((overrides.match(/Assalaam/g) || []).length, 2);
});
