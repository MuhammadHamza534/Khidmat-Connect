import { NextResponse } from "next/server";
import { findRequestByCode } from "../../../lib/db.js";
import {
  checkGlobalRateLimit,
  checkRateLimit,
  cleanText,
  hasSameOrigin,
  readJsonBody,
  normalizePakistaniMobile,
} from "../../../lib/security.js";

export const dynamic = "force-dynamic";

export async function POST(request) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json({ error: "Ye darkhwast is website se nahi ayi." }, { status: 403 });
  }
  if (!checkRateLimit(request, "track", 15) || !checkGlobalRateLimit("track", 120)) {
    return NextResponse.json(
      { error: "Bohat zyada koshishein ho gayi hain. Ek minute baad dobara karein." },
      { status: 429 }
    );
  }
  const { body, tooLarge } = await readJsonBody(request, 4096);
  if (tooLarge) {
    return NextResponse.json({ error: "Maloomat bohat zyada hain." }, { status: 413 });
  }
  const code = cleanText(body?.code, 20).toUpperCase();
  const last4 = String(body?.last4 || "").replace(/\D/g, "").slice(-4);
  let found = null;
  try { found = await findRequestByCode(code); } catch { found = null; }
  const phone = normalizePakistaniMobile(found?.phone);
  if (!found || last4.length !== 4 || !phone.endsWith(last4)) {
    return NextResponse.json(
      { error: "Code ya mobile ke aakhri 4 number sahi nahi hain." },
      { status: 404 }
    );
  }
  return NextResponse.json({
    request: {
      code: found.code,
      area: found.area,
      category: found.category,
      priority: found.priority,
      score: found.score,
      status: found.status,
      pack: found.pack,
      center: found.center,
    },
  });
}
