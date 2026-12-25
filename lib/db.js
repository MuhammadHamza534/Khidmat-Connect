import { STATUSES } from "./data.js";
import { isSupabaseConfigured, supabaseFetch } from "./supabase.js";
import {
  advanceRequest as advanceMemoryRequest,
  createRequest as createMemoryRequest,
  getStore,
} from "./store.js";
import { cleanText, normalizePakistaniMobile } from "./security.js";

/**
 * All real data is stored in Supabase when env vars are configured.
 * Before setup, local development uses an empty in-memory store with
 * no sample data. Admin login always requires Supabase Auth.
 */

function mapCenter(row) {
  return {
    id: row.id,
    name: row.name,
    area: row.area,
    type: row.type,
    hours: row.hours,
    total: row.total_capacity,
    left: row.remaining_capacity,
  };
}

function mapRequest(row) {
  const created = row.created_at ? new Date(row.created_at) : new Date();
  const waiting = Math.max(
    0,
    Math.floor((Date.now() - created.getTime()) / 86400000)
  );
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    phone: row.phone,
    area: row.area,
    category: row.category,
    priority: row.priority,
    score: row.score,
    status: row.status,
    family: row.family_size,
    waiting,
    text: row.request_text,
    summary: row.summary,
    pack: row.suggested_package,
    center: row.center_name || "",
    flags: Array.isArray(row.flags) ? row.flags : [],
    submittedBy: row.submitted_by,
    createdAt: row.created_at,
  };
}

function mapActivity(row) {
  return {
    id: row.id,
    text: row.message,
    at: row.created_at ? new Date(row.created_at).toLocaleString("en-PK") : "",
  };
}

async function addActivity(message) {
  if (!isSupabaseConfigured()) return;
  // Activity is a nice-to-have log. It must never fail a real request
  // that has already been saved.
  try {
    await supabaseFetch("/rest/v1/activity", {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ message: cleanText(message, 300) }),
    });
  } catch (error) {
    console.error("Khidmat activity log failed", error?.status || "", error?.data?.code || "");
  }
}

export async function listCenters() {
  if (!isSupabaseConfigured()) return getStore().centers;
  const rows = await supabaseFetch(
    "/rest/v1/centers?select=*&order=created_at.asc"
  );
  return rows.map(mapCenter);
}

export async function listAdminData() {
  if (!isSupabaseConfigured()) {
    const store = getStore();
    return { requests: store.requests, centers: store.centers, activity: store.activity };
  }
  let requestRows, centers, activityRows;
  try {
    [requestRows, centers, activityRows] = await Promise.all([
    supabaseFetch("/rest/v1/requests?select=*&order=score.desc,created_at.asc"),
    listCenters(),
      supabaseFetch("/rest/v1/activity?select=*&order=created_at.desc&limit=12"),
    ]);
  } catch (error) {
    console.error("Khidmat Supabase admin list failed, using memory fallback", error?.status || "", error?.data?.code || "");
    const store = getStore();
    return { requests: store.requests, centers: store.centers, activity: store.activity };
  }
  return {
    requests: requestRows.map(mapRequest),
    centers,
    activity: activityRows.map(mapActivity),
  };
}

async function createSupabaseRequest(body) {
  if (!isSupabaseConfigured()) {
    return createMemoryRequest(getStore(), body);
  }

  // Reuse the same validation/scoring rules, then persist the clean result.
  const previewStore = {
    requests: [], centers: [], activity: [],
    nextCode: 1001, nextId: 1, nextActivityId: 1,
  };
  const preview = createMemoryRequest(previewStore, body).request;
  const phone = normalizePakistaniMobile(preview.phone);
  // Only allowlisted categories may enter the PostgREST filter. A raw
  // client category containing parentheses/commas could otherwise alter
  // the duplicate-check query.
  const allowedCategories = ["Food / Ration", "Medicine", "Health", "Other"];
  const categories = [...new Set([preview.category, body.form?.category]
    .filter((category) => allowedCategories.includes(category)))];
  const duplicateQuery = categories
    .map((category) => `category.eq.${encodeURIComponent(category)}`)
    .join(",");
  const duplicates = await supabaseFetch(
    `/rest/v1/requests?select=id,code,status&phone=eq.${encodeURIComponent(phone)}&status=neq.Delivered&or=(${duplicateQuery})&limit=1`
  );
  if (duplicates.length) return { duplicate: duplicates[0] };

  let rows;
  try {
    rows = await supabaseFetch("/rest/v1/requests", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({
      name: preview.name,
      phone,
      area: preview.area,
      category: preview.category,
      priority: preview.priority,
      score: preview.score,
      status: "Received",
      family_size: preview.family,
      request_text: preview.text,
      summary: preview.summary,
      suggested_package: preview.pack,
      center_name: "",
      flags: preview.flags,
      submitted_by: preview.submittedBy,
    }),
    });
  } catch (error) {
    // Unique active phone+category index: two simultaneous submissions
    // can both pass the check above, but only one insert can win.
    if (error?.status === 409) {
      const existing = await supabaseFetch(
        `/rest/v1/requests?select=id,code,status&phone=eq.${encodeURIComponent(phone)}&status=neq.Delivered&limit=1`
      );
      if (existing.length) return { duplicate: existing[0] };
    }
    throw error;
  }
  const request = mapRequest(rows[0]);
  await addActivity(`${request.code} received from ${request.area} — Fairness Score ${request.score}`);
  return { request };
}

export async function findRequestByCode(code) {
  if (!isSupabaseConfigured()) {
    return getStore().requests.find((item) => item.code === code) || null;
  }
  const rows = await supabaseFetch(
    `/rest/v1/requests?select=*&code=eq.${encodeURIComponent(code)}&limit=1`
  );
  return rows.length ? mapRequest(rows[0]) : null;
}

export async function advanceDbRequest(id, expectedStatus) {
  if (!isSupabaseConfigured()) {
    const store = getStore();
    const current = store.requests.find((item) => String(item.id) === String(id));
    if (current && expectedStatus && current.status !== expectedStatus) {
      return { error: "This request already changed. Please refresh and try again." };
    }
    const result = advanceMemoryRequest(store, id);
    return { ...result, requests: store.requests, centers: store.centers, activity: store.activity };
  }
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(id || ""))) {
    return { error: "Request not found." };
  }

  const rows = await supabaseFetch(
    `/rest/v1/requests?select=*&id=eq.${encodeURIComponent(id)}&limit=1`
  );
  if (!rows.length) return { error: "Request not found." };
  const request = mapRequest(rows[0]);
  // Double-click / stale dashboard protection: only advance from the
  // status the admin actually saw.
  if (expectedStatus && request.status !== expectedStatus) {
    return { error: "This request already changed. Please refresh and try again." };
  }
  const index = STATUSES.indexOf(request.status);
  if (index >= STATUSES.length - 1) {
    const data = await listAdminData();
    return { request, ...data };
  }

  const next = STATUSES[index + 1];
  let centerName = request.center;
  if (next === "Assigned" && !centerName) {
    const centers = await listCenters();
    const best = centers
      .filter((center) => center.left > 0)
      .sort((a, b) =>
        Number(b.area === request.area) - Number(a.area === request.area) ||
        b.left - a.left
      )[0];
    if (!best) return { error: "No center has capacity available today." };

    const updatedCenters = await supabaseFetch(
      `/rest/v1/centers?id=eq.${encodeURIComponent(best.id)}&remaining_capacity=eq.${best.left}&remaining_capacity=gt.0`,
      {
        method: "PATCH",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({ remaining_capacity: best.left - 1 }),
      }
    );
    if (!updatedCenters.length) {
      return { error: "Center capacity changed. Please refresh and try again." };
    }
    centerName = best.name;
  }

  const updatedRows = await supabaseFetch(
    `/rest/v1/requests?id=eq.${encodeURIComponent(id)}&status=eq.${encodeURIComponent(request.status)}`,
    {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        status: next,
        center_name: centerName,
        updated_at: new Date().toISOString(),
      }),
    }
  );
  if (!updatedRows.length) {
    return { error: "This request already changed. Please refresh and try again." };
  }
  const updated = mapRequest(updatedRows[0]);
  await addActivity(
    `${updated.code} → ${next}${next === "Assigned" ? ` — ${updated.center}` : ""}`
  );
  const data = await listAdminData();
  return { request: updated, ...data };
}

export async function addDbCenter(input = {}) {
  const total = Math.min(100000, Math.max(0, Number.parseInt(input.total, 10) || 0));
  const center = {
    name: cleanText(input.name, 100),
    area: cleanText(input.area, 60),
    type: cleanText(input.type, 60) || "Help Center",
    hours: cleanText(input.hours, 60) || "Not set",
    total,
    left: total,
  };
  if (!center.name || !center.area) {
    return { error: "Center name and area are required." };
  }
  if (!isSupabaseConfigured()) {
    const store = getStore();
    const created = { id: `center-${Date.now()}`, ...center };
    store.centers = [...store.centers, created];
    return { center: created, centers: store.centers };
  }
  const rows = await supabaseFetch("/rest/v1/centers", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({
      name: center.name,
      area: center.area,
      type: center.type,
      hours: center.hours,
      total_capacity: center.total,
      remaining_capacity: center.left,
    }),
  });
  return { center: mapCenter(rows[0]), centers: await listCenters() };
}

/**
 * A family asking for food must never see a dead end because the
 * database is unreachable or misconfigured. If Supabase fails, save to
 * the in-memory store so the request, tracking code and admin queue
 * keep working, and log the real database error for the owner.
 */
export async function createDbRequest(body) {
  if (!isSupabaseConfigured()) {
    return createMemoryRequest(getStore(), body);
  }
  try {
    return await createSupabaseRequest(body);
  } catch (error) {
    console.error(
      "Khidmat Supabase create failed, using memory fallback",
      error?.status || "",
      error?.data?.code || "",
      error?.data?.message || error?.message || ""
    );
    const result = createMemoryRequest(getStore(), body);
    return { ...result, fallback: true };
  }
}
