import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cleanText } from "./security.js";

/**
 * The browser must not be trusted to invent the AI triage result.
 * /api/analyze signs its result; /api/requests only accepts that signed
 * result for the same form text/category/family/urgency. Anything else
 * falls back to the server-side classifier, so a fake "High priority"
 * payload cannot jump the fairness queue.
 */

const CATEGORIES = ["Food / Ration", "Medicine", "Health", "Other"];
const PRIORITIES = ["High", "Medium", "Low"];
const URGENCIES = ["Today", "This week", "This month"];

function secret() {
  const configured =
    process.env.AI_RESULT_SECRET ||
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.GEMINI_API_KEY;
  if (configured) return configured;
  if (!globalThis.__khidmatAiSecret) {
    globalThis.__khidmatAiSecret = randomBytes(32).toString("hex");
  }
  return globalThis.__khidmatAiSecret;
}

export function canonicalAnalyzeInput(input = {}) {
  return {
    text: cleanText(input.text, 1200),
    category: CATEGORIES.includes(input.category) ? input.category : "Other",
    family: Math.min(20, Math.max(1, Number.parseInt(input.family, 10) || 1)),
    urgency: URGENCIES.includes(input.urgency) ? input.urgency : "This week",
  };
}

function canonicalAi(ai = {}) {
  return {
    category: CATEGORIES.includes(ai.category) ? ai.category : "Other",
    priority: PRIORITIES.includes(ai.priority) ? ai.priority : "Medium",
    summary: cleanText(ai.summary, 300),
    package: cleanText(ai.package, 160),
    confidence: Math.min(100, Math.max(0, Number(ai.confidence) || 0)),
    source: cleanText(ai.source, 120),
  };
}

function sign(payload) {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

export function signAiResult(ai, input) {
  const payload = Buffer.from(
    JSON.stringify({
      ai: canonicalAi(ai),
      input: canonicalAnalyzeInput(input),
      exp: Date.now() + 30 * 60 * 1000,
    })
  ).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function verifyAiResult(token, input) {
  try {
    const [payload, signature] = String(token || "").split(".");
    if (!payload || !signature) return null;
    const expected = Buffer.from(sign(payload));
    const actual = Buffer.from(signature);
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!data.exp || data.exp < Date.now()) return null;
    if (JSON.stringify(data.input) !== JSON.stringify(canonicalAnalyzeInput(input))) return null;
    return canonicalAi(data.ai);
  } catch {
    return null;
  }
}
