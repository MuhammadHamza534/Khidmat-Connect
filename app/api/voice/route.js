import { NextResponse } from "next/server";
import { checkGlobalRateLimit, checkRateLimit, cleanText, hasSameOrigin, readJsonBody } from "../../../lib/security.js";

// Khidmat Connect — natural Pakistani Urdu voice for the AI agent.
// The screen stays Roman Urdu.
//
// IMPORTANT (25 Dec 2026): the old preview TTS models
// (gemini-2.5-flash-preview-tts and gemini-3.1-flash-tts-preview) were shut
// down on 18 Dec 2026, so every call to them returned an error and this route
// answered 502. The current models are the Gemini 3.8 TTS pair. They read
// `text` verbatim, so delivery direction must go in speechMetadata.style —
// never inside the transcript, or the model speaks the direction aloud.
// If Gemini voice is unavailable, the browser falls back to its Urdu voice.

export const dynamic = "force-dynamic";

const voiceCache = globalThis.__khidmatVoiceCache || new Map();
globalThis.__khidmatVoiceCache = voiceCache;

// If every model just failed, do not hammer Google again for each question:
// answer immediately so the browser Urdu voice starts without a long wait.
const voiceFailure = globalThis.__khidmatVoiceFailure || { until: 0, detail: "" };
globalThis.__khidmatVoiceFailure = voiceFailure;

// Full-quality model first: Urdu pronunciation matters more than the
// small speed gain of the lite model. Lite stays as the fallback.
const TTS_MODELS = [
  "gemini-3.8-flash-tts",
  "gemini-3.8-flash-lite-tts",
];

// Ignore these if an old .env.local still names one: Google shut them down.
const DEAD_TTS_MODELS = new Set([
  "gemini-2.5-flash-preview-tts",
  "gemini-2.5-pro-preview-tts",
  "gemini-3.1-flash-tts-preview",
]);

function ttsModels() {
  return [...new Set([process.env.GEMINI_TTS_MODEL, ...TTS_MODELS].filter(Boolean))]
    .filter((model) => !DEAD_TTS_MODELS.has(model));
}

const URDU_STYLE =
  "You are a native Pakistani Urdu speaker from Karachi, a warm and respectful female welfare assistant " +
  "speaking gently to a worried family. The transcript is written in Urdu script. Pronounce every word " +
  "with correct native Pakistani Urdu pronunciation, proper zabar, zer and pesh, and natural Urdu " +
  "intonation. Never use an English, Hindi or Arabic accent. Say the salam with correct Urdu " +
  "pronunciation: always say the full greeting \"Assalaamu Alaikum\" with a clear \"u\" sound between the two words, never \"Assalam Alaikum\". Pronounce every word fully and separately; never swallow vowels or merge words together. Speak slowly and clearly, with small natural pauses between sentences, gentle human " +
  "warmth, and a kind questioning tone. Read names, areas and numbers clearly in Urdu.";

function pcmToWav(pcm, sampleRate = 24000) {
  const header = Buffer.alloc(44);
  const byteRate = sampleRate * 2;
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16); // PCM fmt chunk
  header.writeUInt16LE(1, 20); // PCM format
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(2, 32); // block align
  header.writeUInt16LE(16, 34); // bits per sample
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

function safeDetail(value) {
  return String(value || "")
    .replace(/AIza[0-9A-Za-z_-]+/g, "[key hidden]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 180);
}

async function callGeminiTts(model, text, apiKey, { withLanguageCode = true } = {}) {
  const speechConfig = {
    voiceConfig: {
      prebuiltVoiceConfig: {
        voiceName: process.env.GEMINI_TTS_VOICE || "Sulafat",
      },
    },
  };
  if (withLanguageCode) speechConfig.languageCode = "ur-PK";

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  let res;
  try {
    res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [{ text, speechMetadata: { style: URDU_STYLE } }],
            },
          ],
          generationConfig: {
            responseModalities: ["AUDIO"],
            speechConfig,
          },
        }),
        signal: controller.signal,
      }
    );
  } finally {
    clearTimeout(timeout);
  }

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    const code = data?.error?.status || data?.error?.code || "";
    const message = safeDetail(data?.error?.message);
    const error = new Error(`${model}: HTTP ${res.status}${code ? ` ${code}` : ""}${message ? ` — ${message}` : ""}`);
    error.status = res.status;
    throw error;
  }

  const data = await res.json();
  const part = data?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
  if (!part) {
    const reason = data?.candidates?.[0]?.finishReason || data?.promptFeedback?.blockReason || "no audio part";
    throw new Error(`${model}: empty reply (${safeDetail(reason)})`);
  }

  const audio = Buffer.from(part.inlineData.data, "base64");
  const mime = part.inlineData.mimeType || "";
  // Gemini 3.8 unary calls already return a complete WAV file.
  if (mime.includes("wav")) return { audio, contentType: "audio/wav" };
  if (mime.includes("mpeg") || mime.includes("mp3")) return { audio, contentType: "audio/mpeg" };
  const rate = Number(mime.match(/rate=(\d+)/)?.[1] || 24000);
  return { audio: pcmToWav(audio, rate), contentType: "audio/wav" };
}

// Safe diagnostic: open /api/voice in the browser. Shows only whether a key
// is configured and which models will be tried — never the key itself.
export async function GET() {
  return NextResponse.json({
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    ttsModels: ttsModels(),
    voice: process.env.GEMINI_TTS_VOICE || "Sulafat",
    languageCode: "ur-PK",
    cachedPhrases: voiceCache.size,
    lastFailure: voiceFailure.until > Date.now() ? voiceFailure.detail : "",
  });
}

export async function POST(request) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json({ error: "Ye darkhwast is website se nahi ayi." }, { status: 403 });
  }
  const { body, tooLarge } = await readJsonBody(request, 8192);
  if (tooLarge) {
    return NextResponse.json({ error: "Maloomat bohat zyada hain." }, { status: 413 });
  }
  const text = cleanText(body?.text, 700);
  if (!text) {
    return NextResponse.json({ error: "Bolne ke liye text lazmi hai." }, { status: 400 });
  }

  // Already-generated phrases cost nothing and must stay instant, including
  // the page-load warm-up requests, so they bypass the rate limit.
  const cached = voiceCache.get(text);
  if (cached) {
    return new NextResponse(cached.audio, {
      headers: { "Content-Type": cached.contentType, "Cache-Control": "no-store" },
    });
  }

  if (!checkRateLimit(request, "voice", 40) || !checkGlobalRateLimit("voice", 160)) {
    return NextResponse.json(
      { error: "Bohat zyada voice koshishein ho gayi hain. Ek minute baad dobara karein." },
      { status: 429 }
    );
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "Gemini awaaz abhi available nahi hai.", detail: "GEMINI_API_KEY .env.local mein nahi mili." },
      { status: 503 }
    );
  }

  if (voiceFailure.until > Date.now()) {
    return NextResponse.json(
      { error: "Gemini awaaz abhi nahi mili. Browser ki Urdu awaaz use hogi.", detail: voiceFailure.detail },
      { status: 502 }
    );
  }

  const models = ttsModels();
  const attempts = [];

  for (const model of models) {
    try {
      let result;
      try {
        result = await callGeminiTts(model, text, apiKey);
      } catch (error) {
        // Some projects reject an explicit languageCode; retry the same
        // model once without it before giving up on that model.
        if (error?.status !== 400) throw error;
        result = await callGeminiTts(model, text, apiKey, { withLanguageCode: false });
      }
      if (voiceCache.size > 40) voiceCache.delete(voiceCache.keys().next().value);
      voiceCache.set(text, result);
      voiceFailure.until = 0;
      voiceFailure.detail = "";
      return new NextResponse(result.audio, {
        headers: { "Content-Type": result.contentType, "Cache-Control": "no-store" },
      });
    } catch (error) {
      const detail = safeDetail(error?.message || "unknown error");
      attempts.push(detail);
      // Server terminal only, and only model/status — never the key or text.
      console.error(`[khidmat voice] ${detail}`);
    }
  }

  const detail = attempts.join(" | ");
  voiceFailure.until = Date.now() + 45000;
  voiceFailure.detail = detail;
  return NextResponse.json(
    { error: "Gemini awaaz abhi nahi mili. Browser ki Urdu awaaz use hogi.", detail },
    { status: 502 }
  );
}
