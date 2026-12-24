import { NextResponse } from "next/server";
import { logoutAdmin } from "../../../../lib/admin-auth.js";
import { hasSameOrigin } from "../../../../lib/security.js";

export const dynamic = "force-dynamic";

export async function POST(request) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const cookies = await logoutAdmin(request);
  const response = NextResponse.json({ ok: true });
  cookies.forEach((cookie) => response.headers.append("Set-Cookie", cookie));
  return response;
}
