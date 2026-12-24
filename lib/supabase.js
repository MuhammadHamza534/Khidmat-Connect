/**
 * Server-only Supabase helpers.
 *
 * Professional setup:
 * - Admin email/password are created in Supabase Authentication.
 * - Passwords are never written in this code.
 * - SUPABASE_SERVICE_ROLE_KEY stays only in server env vars.
 * - ADMIN_EMAILS is an allowlist of emails allowed into the admin dashboard.
 */

export function supabaseConfig() {
  return {
    url: String(process.env.SUPABASE_URL || "").replace(/\/$/, ""),
    // New Supabase names: publishable replaces anon, secret replaces service_role.
    anonKey: process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || "",
    serviceRoleKey: process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "",
    adminEmails: String(process.env.ADMIN_EMAILS || "")
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean),
  };
}

export function isSupabaseConfigured() {
  const config = supabaseConfig();
  return Boolean(config.url && config.anonKey && config.serviceRoleKey);
}

export function isAdminEmail(email) {
  const config = supabaseConfig();
  return Boolean(email && config.adminEmails.includes(String(email).toLowerCase()));
}

export async function supabaseFetch(path, options = {}, useServiceRole = true) {
  const config = supabaseConfig();
  if (!isSupabaseConfigured()) throw new Error("Supabase is not configured");
  const key = useServiceRole ? config.serviceRoleKey : config.anonKey;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(`${config.url}${path}`, {
      ...options,
      headers: {
        apikey: key,
        // New sb_publishable_/sb_secret_ keys are not JWTs: send them only
        // on apikey. Authorization is only for a signed-in user JWT or a
        // legacy eyJ... key.
        ...(options.accessToken
          ? { Authorization: `Bearer ${options.accessToken}` }
          : key.startsWith("eyJ")
            ? { Authorization: `Bearer ${key}` }
            : {}),
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
      signal: controller.signal,
      cache: "no-store",
    });
    const text = await response.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = text; }
    if (!response.ok) {
      const error = new Error("Supabase request failed");
      error.status = response.status;
      error.data = data;
      throw error;
    }
    return data;
  } finally {
    clearTimeout(timeout);
  }
}
