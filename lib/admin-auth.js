import { isAdminEmail, isSupabaseConfigured, supabaseFetch } from "./supabase.js";

const ACCESS_COOKIE = "khidmat_admin_access";
const REFRESH_COOKIE = "khidmat_admin_refresh";

function parseCookies(request) {
  const header = request.headers.get("cookie") || "";
  return Object.fromEntries(
    header.split(";").map((part) => {
      const [name, ...rest] = part.trim().split("=");
      return [name, decodeURIComponent(rest.join("=") || "")];
    }).filter(([name]) => name)
  );
}

function cookie(name, value, maxAge) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

export function adminSessionCookies(session) {
  const expiresIn = Math.max(60, Number(session.expires_in) || 3600);
  return [
    cookie(ACCESS_COOKIE, session.access_token, expiresIn),
    cookie(REFRESH_COOKIE, session.refresh_token, 60 * 60 * 24 * 7),
  ];
}

export function clearAdminCookies() {
  return [cookie(ACCESS_COOKIE, "", 0), cookie(REFRESH_COOKIE, "", 0)];
}

async function verifyAccessToken(accessToken) {
  if (!accessToken || !isSupabaseConfigured()) return null;
  try {
    const user = await supabaseFetch("/auth/v1/user", { accessToken }, false);
    if (!user?.email || !isAdminEmail(user.email)) return null;
    return { id: user.id, email: user.email };
  } catch {
    return null;
  }
}

async function refreshSession(refreshToken) {
  if (!refreshToken || !isSupabaseConfigured()) return null;
  try {
    const session = await supabaseFetch(
      "/auth/v1/token?grant_type=refresh_token",
      { method: "POST", body: JSON.stringify({ refresh_token: refreshToken }) },
      false
    );
    const admin = await verifyAccessToken(session.access_token);
    if (!admin) return null;
    return { admin, cookies: adminSessionCookies(session) };
  } catch {
    return null;
  }
}

export async function loginAdmin(email, password) {
  if (!isSupabaseConfigured()) {
    const error = new Error("Admin login is not configured yet.");
    error.status = 503;
    throw error;
  }
  const cleanEmail = String(email || "").trim().toLowerCase();
  // Always attempt the Supabase login, even for a non-allowlisted email,
  // so response timing does not reveal which email is the admin. The
  // allowlist is enforced on the verified user below.
  let session;
  try {
    session = await supabaseFetch(
      "/auth/v1/token?grant_type=password",
      {
        method: "POST",
        body: JSON.stringify({ email: cleanEmail, password: String(password || "") }),
      },
      false
    );
  } catch {
    const error = new Error("Invalid email or password.");
    error.status = 401;
    throw error;
  }
  const admin = await verifyAccessToken(session.access_token);
  if (!admin) {
    const error = new Error("Invalid email or password.");
    error.status = 401;
    throw error;
  }
  return { admin, cookies: adminSessionCookies(session) };
}

export async function requireAdmin(request) {
  const cookies = parseCookies(request);
  const admin = await verifyAccessToken(cookies[ACCESS_COOKIE]);
  if (admin) return { admin, cookies: [] };
  return refreshSession(cookies[REFRESH_COOKIE]);
}

export async function logoutAdmin(request) {
  const cookies = parseCookies(request);
  if (cookies[ACCESS_COOKIE] && isSupabaseConfigured()) {
    try {
      await supabaseFetch(
        "/auth/v1/logout",
        { method: "POST", accessToken: cookies[ACCESS_COOKIE] },
        false
      );
    } catch {
      // Cookie clearing still logs the browser out locally.
    }
  }
  return clearAdminCookies();
}
