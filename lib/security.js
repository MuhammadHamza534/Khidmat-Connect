import { maskPhone } from "./fairness.js";

/**
 * Safety helpers for the prototype API.
 * Public responses never contain user requests. Names, summaries,
 * household flags, phone numbers and raw request text are admin-only.
 */

const rateBuckets = globalThis.__khidmatRateBuckets || new Map();
globalThis.__khidmatRateBuckets = rateBuckets;

export function cleanText(value, maxLength = 300) {
  return String(value || "").replace(/\s+/g, " ").trim().slice(0, maxLength);
}

export function normalizePakistaniMobile(phone) {
  let digits = String(phone || "").replace(/\D/g, "");
  if (digits.startsWith("92") && digits.length === 12) digits = `0${digits.slice(2)}`;
  return digits;
}

export function sanitizeRequestForClient(request) {
  if (!request) return null;
  const { phone, text, ...safe } = request;
  return { ...safe, phone: maskPhone(phone), text: "" };
}

export function sanitizeRequestsForClient(requests = []) {
  return requests.map(sanitizeRequestForClient);
}

export function sanitizePublicRequest(request, index = 0) {
  if (!request) return null;
  return {
    id: `queue-${index + 1}`,
    area: request.area,
    category: request.category,
    priority: request.priority,
    score: request.score,
    status: request.status,
    family: request.family,
    waiting: request.waiting,
  };
}

export function sanitizePublicRequests(requests = []) {
  return requests.map((request, index) => sanitizePublicRequest(request, index));
}

export function clientIp(request) {
  // Forwarded headers are attacker-controlled unless a trusted platform
  // sets them. Trusting them everywhere let a caller rotate fake IPs and
  // bypass per-IP rate limits. Vercel sets these headers itself; a local
  // or self-hosted server must opt in explicitly.
  const trustProxy = Boolean(process.env.VERCEL) || process.env.TRUST_PROXY_HEADERS === "true";
  if (!trustProxy) return "local";
  const forwarded = request.headers.get("x-forwarded-for") || "";
  return request.headers.get("x-real-ip") || forwarded.split(",")[0].trim() || "local";
}

function checkBucket(key, limit, windowMs) {
  const now = Date.now();
  const hits = (rateBuckets.get(key) || []).filter((time) => now - time < windowMs);
  if (hits.length >= limit) {
    rateBuckets.set(key, hits);
    return false;
  }
  hits.push(now);
  rateBuckets.set(key, hits);
  if (rateBuckets.size > 1000) {
    for (const [oldKey, oldHits] of rateBuckets) {
      if (!oldHits.some((time) => now - time < windowMs)) rateBuckets.delete(oldKey);
    }
  }
  return true;
}

export function checkRateLimit(request, bucket, limit, windowMs = 60000) {
  return checkBucket(`${bucket}:${clientIp(request)}`, limit, windowMs);
}

export function checkGlobalRateLimit(bucket, limit, windowMs = 60000) {
  return checkBucket(`${bucket}:global`, limit, windowMs);
}

export function hasSameOrigin(request) {
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite && !["same-origin", "same-site", "none"].includes(fetchSite)) return false;
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === request.headers.get("host");
  } catch {
    return false;
  }
}

export function isBodyTooLarge(request, maxBytes = 32768) {
  const length = Number(request.headers.get("content-length") || 0);
  return Number.isFinite(length) && length > maxBytes;
}

/**
 * Read a JSON body with a hard byte limit. Checking Content-Length alone
 * is not enough: a chunked request can omit it and stream an oversized
 * body into memory.
 */
export async function readJsonBody(request, maxBytes = 32768) {
  if (isBodyTooLarge(request, maxBytes)) return { body: null, tooLarge: true };
  if (!request.body) return { body: null, tooLarge: false };
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      try { await reader.cancel(); } catch { /* already closed */ }
      return { body: null, tooLarge: true };
    }
    chunks.push(value);
  }
  const text = Buffer.concat(chunks.map((chunk) => Buffer.from(chunk))).toString("utf8");
  try {
    return { body: text ? JSON.parse(text) : null, tooLarge: false };
  } catch {
    return { body: null, tooLarge: false };
  }
}
