import { NextResponse } from "next/server";
import { requireAdmin } from "../../../lib/admin-auth.js";
import { advanceDbRequest, createDbRequest } from "../../../lib/db.js";
import { isValidPakistaniMobile } from "../../../lib/fairness.js";
import { fallbackAnalyze } from "../../../lib/classifier.js";
import { verifyAiResult } from "../../../lib/ai-result.js";
import {
  checkGlobalRateLimit,
  checkRateLimit,
  cleanText,
  hasSameOrigin,
  readJsonBody,
} from "../../../lib/security.js";

export const dynamic = "force-dynamic";

export async function POST(request) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json({ error: "Ye darkhwast is website se nahi ayi." }, { status: 403 });
  }
  if (!checkRateLimit(request, "create-request", 10) || !checkGlobalRateLimit("create-request", 40)) {
    return NextResponse.json(
      { error: "Bohat zyada darkhwastein bhej di gayi hain. Ek minute baad dobara koshish karein." },
      { status: 429 }
    );
  }
  const { body, tooLarge } = await readJsonBody(request, 32768);
  if (tooLarge) {
    return NextResponse.json({ error: "Maloomat bohat zyada hain." }, { status: 413 });
  }
  if (!body?.form) {
    return NextResponse.json({ error: "Form ki maloomat mukammal nahi hain." }, { status: 400 });
  }
  if (!cleanText(body.form.name, 80) || !cleanText(body.form.text, 1200)) {
    return NextResponse.json({ error: "Naam aur apni baat lazmi likhein." }, { status: 422 });
  }
  if (!isValidPakistaniMobile(body.form.phone)) {
    return NextResponse.json(
      { error: "Sahi Pakistani mobile number likhein, masalan 03001234567." },
      { status: 422 }
    );
  }
  // Never trust a browser-supplied AI result: only the signed result from
  // /api/analyze counts. A forged or edited result is replaced by the
  // server-side classifier, so nobody can fake "High priority".
  const signedAi = verifyAiResult(body.ai?.aiToken, body.form);
  const ai = signedAi || fallbackAnalyze({
    text: body.form.text,
    category: body.form.category,
    family: body.form.family,
    urgency: body.form.urgency,
  });
  try {
    const result = await createDbRequest({ form: body.form, ai });
    if (result.duplicate) {
      return NextResponse.json(
        { duplicate: { code: result.duplicate.code, status: result.duplicate.status } },
        { status: 409 }
      );
    }
    return NextResponse.json(
      {
        request: {
          code: result.request.code,
          score: result.request.score,
          status: result.request.status,
        },
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: "Darkhwast save nahi ho saki. Thori dair baad dobara koshish karein." },
      { status: 503 }
    );
  }
}

// Admin-only status changes.
export async function PATCH(request) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  if (!checkRateLimit(request, "admin-action", 60) || !checkGlobalRateLimit("admin-action", 180)) {
    return NextResponse.json({ error: "Too many attempts. Please wait." }, { status: 429 });
  }
  const auth = await requireAdmin(request);
  if (!auth) {
    return NextResponse.json({ error: "Admin login required." }, { status: 401 });
  }
  const { body, tooLarge } = await readJsonBody(request, 4096);
  if (tooLarge) {
    return NextResponse.json({ error: "Request is too large." }, { status: 413 });
  }
  if (!body?.id) return NextResponse.json({ error: "Request id is required." }, { status: 400 });
  try {
    const result = await advanceDbRequest(body.id, body.expectedStatus);
    if (result.error) return NextResponse.json({ error: result.error }, { status: 422 });
    const response = NextResponse.json(result);
    auth.cookies.forEach((cookie) => response.headers.append("Set-Cookie", cookie));
    return response;
  } catch {
    return NextResponse.json({ error: "Could not update the request." }, { status: 503 });
  }
}
