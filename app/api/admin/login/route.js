import { NextResponse } from "next/server";
import { loginAdmin } from "../../../../lib/admin-auth.js";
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
  if (!checkRateLimit(request, "admin-login", 8) || !checkGlobalRateLimit("admin-login", 60)) {
    return NextResponse.json(
      { error: "Too many login attempts. Please wait one minute." },
      { status: 429 }
    );
  }
  const { body, tooLarge } = await readJsonBody(request, 4096);
  if (tooLarge) {
    return NextResponse.json({ error: "Request is too large." }, { status: 413 });
  }
  try {
    const { admin, cookies } = await loginAdmin(body?.email, body?.password);
    const response = NextResponse.json({ admin: { email: admin.email } });
    cookies.forEach((cookie) => response.headers.append("Set-Cookie", cookie));
    return response;
  } catch (error) {
    return NextResponse.json(
      { error: error.message || "Invalid email or password." },
      { status: error.status || 401 }
    );
  }
}
