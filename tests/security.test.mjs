import test from "node:test";
import assert from "node:assert/strict";
import {
  hasSameOrigin,
  isBodyTooLarge,
  normalizePakistaniMobile,
  sanitizePublicRequest,
  sanitizeRequestForClient,
} from "../lib/security.js";
import { createRequest } from "../lib/store.js";

test("public request response hides full phone and raw text", () => {
  const safe = sanitizeRequestForClient({
    id: 1,
    code: "KH-1042",
    name: "Ayesha Khan",
    phone: "03001234567",
    text: "Private family message",
    summary: "Rashan chahiye",
  });
  assert.equal(safe.phone, "0300-•••567");
  assert.equal(safe.text, "");
  assert.equal(JSON.stringify(safe).includes("03001234567"), false);
  assert.equal(JSON.stringify(safe).includes("Private family message"), false);
});

test("phone formats normalize to the same Pakistani mobile", () => {
  assert.equal(normalizePakistaniMobile("+92 300 1234567"), "03001234567");
  assert.equal(normalizePakistaniMobile("0300-1234567"), "03001234567");
});

test("store rejects fake flags and duplicate phone in another format", () => {
  const store = {
    requests: [{
      id: 1, code: "KH-1041", phone: "03001234567", category: "Food / Ration",
      status: "Received",
    }],
    centers: [], activity: [], nextCode: 1042, nextId: 1000, nextActivityId: 1,
  };
  const duplicate = createRequest(store, {
    form: {
      name: "Ayesha", phone: "+923001234567", area: "Orangi",
      category: "Medicine", family: 5, urgency: "Today",
      text: "Rashan chahiye", flags: ["Children", "FakeFlag"],
    },
    ai: { category: "Food / Ration", priority: "High", summary: "Rashan", package: "Bag" },
  });
  assert.equal(duplicate.duplicate.code, "KH-1041");

  const created = createRequest(store, {
    form: {
      name: "  Maryam  ", phone: "03210000000", area: "Fake Area",
      category: "Medicine", family: 99, urgency: "Fake",
      text: "Dawa chahiye", flags: ["Illness", "FakeFlag", "Illness"],
      submittedBy: "Fake",
    },
    ai: { category: "Fake", priority: "Fake", summary: "x".repeat(500), package: "Dawa" },
  });
  assert.equal(created.request.area, "Orangi");
  assert.equal(created.request.category, "Medicine");
  assert.equal(created.request.priority, "Medium");
  assert.equal(created.request.family, 20);
  assert.deepEqual(created.request.flags, ["Illness"]);
  assert.equal(created.request.summary.length, 300);
});

test("public queue hides name, code, summary, flags and phone", () => {
  const safe = sanitizePublicRequest({
    id: 9, code: "KH-1042", name: "Ayesha Khan", phone: "03001234567",
    area: "Orangi", category: "Food / Ration", priority: "High", score: 89,
    status: "Received", family: 7, waiting: 0,
    summary: "Private summary", flags: ["Widow"], text: "Private text",
  });
  assert.deepEqual(Object.keys(safe).sort(), [
    "area", "category", "family", "id", "priority", "score", "status", "waiting",
  ]);
  assert.equal(JSON.stringify(safe).includes("Ayesha"), false);
  assert.equal(JSON.stringify(safe).includes("KH-1042"), false);
});

test("cross-origin and oversized requests are rejected by helpers", () => {
  const crossOrigin = new Request("http://localhost:3000/api/requests", {
    method: "POST",
    headers: { host: "localhost:3000", origin: "https://evil.example" },
  });
  assert.equal(hasSameOrigin(crossOrigin), false);
  const huge = new Request("http://localhost:3000/api/requests", {
    method: "POST",
    headers: { "content-length": "999999" },
  });
  assert.equal(isBodyTooLarge(huge), true);
});

import { clientIp, readJsonBody } from "../lib/security.js";
import { signAiResult, verifyAiResult } from "../lib/ai-result.js";

test("spoofed forwarded IP does not change the rate-limit identity locally", () => {
  const a = new Request("http://localhost:3000/api/admin/login", {
    headers: { "x-forwarded-for": "10.0.0.1" },
  });
  const b = new Request("http://localhost:3000/api/admin/login", {
    headers: { "x-forwarded-for": "10.0.0.2" },
  });
  assert.equal(clientIp(a), clientIp(b));
});

test("signed AI result verifies only for the same form and untampered result", () => {
  const input = { text: "rashan khatam hai", category: "Food / Ration", family: 5, urgency: "Today" };
  const ai = { category: "Food / Ration", priority: "High", summary: "Rashan chahiye", package: "Bag", confidence: 90, source: "test" };
  const token = signAiResult(ai, input);
  assert.equal(verifyAiResult(token, input).priority, "High");
  assert.equal(verifyAiResult(token, { ...input, text: "dawa chahiye" }), null);
  const [payload, signature] = token.split(".");
  const forged = Buffer.from(JSON.stringify({
    ai: { ...ai, priority: "High", summary: "FAKE" },
    input,
    exp: Date.now() + 60000,
  })).toString("base64url");
  assert.equal(verifyAiResult(`${forged}.${signature}`, input), null);
  assert.equal(verifyAiResult("not-a-token", input), null);
});

test("chunked oversized JSON body is rejected without Content-Length", async () => {
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('{"x":"' + "A".repeat(5000) + '"}'));
      controller.close();
    },
  });
  const request = new Request("http://localhost:3000/api/requests", {
    method: "POST",
    body: stream,
    duplex: "half",
    headers: { "content-type": "application/json" },
  });
  const { tooLarge } = await readJsonBody(request, 4096);
  assert.equal(tooLarge, true);
});
