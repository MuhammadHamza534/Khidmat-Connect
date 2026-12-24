import { NextResponse } from "next/server";
import { requireAdmin } from "../../../../lib/admin-auth.js";
import { addDbCenter } from "../../../../lib/db.js";
import {
  checkGlobalRateLimit,
  checkRateLimit,
  hasSameOrigin,
  readJsonBody,
} from "../../../../lib/security.js";

export const dynamic = "force-dynamic";

export async function POST(request) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  if (!checkRateLimit(request, "admin-center", 20) || !checkGlobalRateLimit("admin-center", 60)) {
    return NextResponse.json({ error: "Too many attempts." }, { status: 429 });
  }
  const auth = await requireAdmin(request);
  if (!auth) return NextResponse.json({ error: "Admin login required." }, { status: 401 });
  const { body, tooLarge } = await readJsonBody(request, 4096);
  if (tooLarge) {
    return NextResponse.json({ error: "Request is too large." }, { status: 413 });
  }
  try {
    const result = await addDbCenter(body || {});
    if (result.error) return NextResponse.json({ error: result.error }, { status: 422 });
    const response = NextResponse.json(result, { status: 201 });
    auth.cookies.forEach((cookie) => response.headers.append("Set-Cookie", cookie));
    return response;
  } catch {
    return NextResponse.json({ error: "Could not add the center." }, { status: 503 });
  }
}
