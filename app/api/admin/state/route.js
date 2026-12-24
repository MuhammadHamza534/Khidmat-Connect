import { NextResponse } from "next/server";
import { requireAdmin } from "../../../../lib/admin-auth.js";
import { listAdminData } from "../../../../lib/db.js";
import { checkRateLimit } from "../../../../lib/security.js";

export const dynamic = "force-dynamic";

export async function GET(request) {
  if (!checkRateLimit(request, "admin-state", 60)) {
    return NextResponse.json({ error: "Too many attempts." }, { status: 429 });
  }
  const auth = await requireAdmin(request);
  if (!auth) {
    return NextResponse.json({ error: "Admin login required." }, { status: 401 });
  }
  try {
    const data = await listAdminData();
    const response = NextResponse.json({ admin: { email: auth.admin.email }, ...data });
    auth.cookies.forEach((cookie) => response.headers.append("Set-Cookie", cookie));
    return response;
  } catch {
    return NextResponse.json({ error: "Could not load admin data." }, { status: 503 });
  }
}
