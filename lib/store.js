import { AREAS, STATUSES } from "./data.js";
import { computeFairnessScore } from "./fairness.js";
import { cleanText, normalizePakistaniMobile } from "./security.js";

/**
 * Empty in-memory fallback for local development before Supabase is connected.
 * It contains no sample data. When Supabase env vars are set, lib/db.js
 * stores all requests, centers and activity in Supabase instead.
 */
const CATEGORIES = ["Food / Ration", "Medicine", "Health", "Other"];
const PRIORITIES = ["High", "Medium", "Low"];
const URGENCIES = ["Today", "This week", "This month"];
const FLAGS = ["Children", "Elderly", "Widow", "Illness", "Pregnancy", "Alone"];
const SUBMITTED_BY = ["Self", "Family member", "Neighbor", "Volunteer / masjid"];

function freshStore() {
  return {
    requests: [],
    centers: [],
    activity: [],
    nextCode: 1001,
    nextId: 1,
    nextActivityId: 1,
  };
}

export function getStore() {
  if (!globalThis.__khidmatStore) globalThis.__khidmatStore = freshStore();
  return globalThis.__khidmatStore;
}

export function resetStore() {
  globalThis.__khidmatStore = freshStore();
  return globalThis.__khidmatStore;
}

function log(store, text) {
  store.activity = [
    { id: store.nextActivityId++, text, at: "Just now" },
    ...store.activity,
  ].slice(0, 12);
}

function pick(value, allowed, fallback) {
  return allowed.includes(value) ? value : fallback;
}

export function createRequest(store, { form = {}, ai = {} }) {
  const phone = normalizePakistaniMobile(form.phone);
  const category = pick(ai.category, CATEGORIES, pick(form.category, CATEGORIES, "Other"));
  const selectedCategory = pick(form.category, CATEGORIES, category);
  const priority = pick(ai.priority, PRIORITIES, "Medium");
  const urgency = pick(form.urgency, URGENCIES, "This week");
  const flags = [...new Set(Array.isArray(form.flags) ? form.flags : [])]
    .filter((flag) => FLAGS.includes(flag));
  const family = Math.min(20, Math.max(1, Number.parseInt(form.family, 10) || 1));

  const duplicate = store.requests.find((r) => {
    const samePhone = normalizePakistaniMobile(r.phone) === phone;
    const sameHelp = r.category === category || r.category === selectedCategory;
    return samePhone && sameHelp && r.status !== "Delivered";
  });
  if (duplicate) return { duplicate };

  const request = {
    id: store.nextId++,
    code: `KH-${store.nextCode++}`,
    name: cleanText(form.name, 80) || "Karachi ka ghar",
    phone,
    area: pick(form.area, AREAS, "Orangi"),
    category,
    priority,
    score: computeFairnessScore({ priority, family, urgency, flags }),
    status: "Received",
    family,
    waiting: 0,
    text: cleanText(form.text, 1200),
    summary: cleanText(ai.summary, 300) || "Staff verification is required.",
    pack: cleanText(ai.package, 160) || "Help according to need",
    center: "",
    flags,
    submittedBy: pick(form.submittedBy, SUBMITTED_BY, "Self"),
  };
  store.requests = [request, ...store.requests];
  log(store, `${request.code} received from ${request.area} — Fairness Score ${request.score}`);
  return { request };
}

export function advanceRequest(store, id) {
  const request = store.requests.find((r) => String(r.id) === String(id));
  if (!request) return { error: "Request not found." };
  const index = STATUSES.indexOf(request.status);
  if (index >= STATUSES.length - 1) return { request };

  const next = STATUSES[index + 1];
  if (next === "Assigned" && !request.center) {
    const best = store.centers
      .filter((c) => c.left > 0)
      .sort((a, b) => Number(b.area === request.area) - Number(a.area === request.area) || b.left - a.left)[0];
    if (!best) return { error: "No center has capacity available today." };
    best.left -= 1;
    request.center = best.name;
  }
  request.status = next;
  const statusLabel = {
    Received: "Received",
    Verified: "Verified",
    Assigned: "Center Assigned",
    Delivered: "Delivered",
  }[next] || next;
  log(store, `${request.code} → ${statusLabel}${next === "Assigned" ? ` — ${request.center}` : ""}`);
  return { request };
}
