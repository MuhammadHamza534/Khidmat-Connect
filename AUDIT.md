# Khidmat Connect — Deep Code Audit

Date: 25 Dec 2026

## Fixed in this audit

- Public API responses no longer return a family's full mobile number or raw request text. Phone numbers are masked on the server before leaving the API.
- Seed request data is no longer imported into the browser bundle. Sample phone numbers were changed to obvious sample numbers.
- Form and AI data are validated on the server: allowed categories, priorities, areas, urgency values, household flags, submitter types, family size limits, and text length limits.
- Duplicate detection now treats `0300...` and `+92 300...` as the same number and checks both selected and AI-detected help categories.
- Gemini analyze and voice routes have rate limits, input limits, timeouts, validated AI output, and generic error messages that do not reveal model or key details.
- Gemini prompt treats family text as data and ignores instructions inside it.
- Staff actions can be protected with `STAFF_ACCESS_CODE`. Live demo reset is disabled in production unless `ALLOW_DEMO_RESET=true` or a staff code is configured.
- Security headers were added. `.env` files are gitignored except `.env.example`.
- Double-submit protection, request timeouts, safe priority rendering, unique request/activity IDs, and a duplicated queue line were fixed.
- UI wording was simplified into easy Roman Urdu: Staff ka Page, Masla aur Hal, AI ki Raaye, Insaf Number, Jaanch Ho Gayi, center mein baqi jagah.

## Still required before real public use

- Real staff login with individual accounts and roles. `STAFF_ACCESS_CODE` is only a prototype guard.
- A real database with backups, audit logs, consent records, and data-retention rules. Current data lives in server memory and resets when the server restarts.
- Tracking-code protection such as a one-time code sent to the family phone. Anyone who knows a KH code can currently see its basic status, area, category, score, package, and center.
- Distributed rate limiting and abuse monitoring. Current limits are in one server's memory.
- Privacy notice explaining that request text is sent to Google Gemini for analysis and voice, and that browser speech recognition may use the browser provider's speech service.
- Rotate the Gemini key that was previously included in a shared zip, and never commit or share `.env.local`.

## Hacker-style retest rounds

### Round 1 — vulnerabilities found
1. Public `/api/state` exposed names, tracking codes, summaries, household flags, masked phones, submitted-by, packages and activity.
2. Production staff PATCH was open if `STAFF_ACCESS_CODE` was not set.
3. Mutating APIs accepted cross-origin requests.
4. Oversized JSON bodies were parsed before length checks.
5. Sequential tracking codes could be enumerated from public state.
6. Per-IP rate limits could be bypassed by rotating forwarded IP headers.
7. Create-request response returned every request.

### Fixes applied
- Public state is now anonymous: area, category, priority, score, status, family size and waiting days only.
- Staff data moved to `/api/staff-state`; production fails closed until `STAFF_ACCESS_CODE` is set.
- Tracking now requires KH code plus mobile last 4 digits, with rate limits.
- Same-origin checks, body-size limits, global rate caps, timing-safe staff-code comparison and CSP frame/object protections were added.
- Create response returns only the new code/score/status plus anonymous queue facts.

### Round 2 — attack retest results
- Public state: no name, code, summary, full phone or private text leak.
- Staff state/PATCH/reset without code in production: `401`.
- Wrong tracking last-4: `404`; correct last-4: `200`.
- Cross-origin create/analyze: `403`.
- Oversized analyze body: `413`.
- XSS payload in name/text/summary/package: not present in create response or public state; React rendering escapes stored text.
- Rotating forwarded IPs against analyze: global cap returned `429` after the limit.
- Correct staff code: staff state `200`, phone masked, raw text absent; staff PATCH `200`.

### Remaining production risks
- Set a strong `STAFF_ACCESS_CODE` on Vercel before judging/demo deployment; without it, live staff page/actions intentionally stay locked.
- Replace shared staff code with real staff login/roles for real use.
- Replace in-memory store with a database, transactions, backups and audit logs.
- Add CAPTCHA or phone OTP to reduce fake requests and tracking brute force.
- Add distributed rate limiting, monitoring, privacy notice and data-retention rules.
- Rotate the Gemini key that was included in shared zips.

## Admin + Supabase round

- All sample requests and sample centers were removed. The database starts empty.
- Public website no longer shows user requests at all. Public state returns only real centers added by admin.
- Dashboard is now an English Admin Dashboard behind Supabase Auth login.
- Admin email/password are created in Supabase Authentication. Passwords are never written in code.
- Only emails listed in `ADMIN_EMAILS` can enter, even if another Supabase user exists.
- Admin session uses HttpOnly SameSite cookies. Login has same-origin, body-size, per-IP and global rate limits, and generic errors.
- Requests, centers and activity are stored in Supabase when env vars are configured. RLS is enabled with no public policies; only the server service-role key can access tables.
- Admin can add real centers, verify requests, assign centers and mark delivery.

### Login attack retest
- Admin state without login: `401`.
- Admin state with forged cookie: `401`.
- Login before Supabase setup: `503` setup-required, no bypass.
- SQL-injection style login: blocked/generic, no login.
- Cross-origin login: `403`.
- Password spray: rate limit returned `429`.
- Non-allowlisted email with Supabase env present: generic `401`.
- Public state after creating a request: centers only, no request/name/code leak.
- Tracking wrong last-4: `404`; correct last-4: `200`.
- Admin PATCH/add-center without login: `401`.
- Real Supabase login still must be tested by Muhammad after creating his admin user and env vars; no real credentials were available during this audit.

## Hacker round 3 — latest code (25 Dec 2026, ~04:15 PKT)

Authorized attack test on Muhammad's own latest code, run locally.
The zip contained no `.env.local`. Live Supabase was not attacked;
database protections were audited in code/schema instead.

### Attacks that failed (already safe)
- Admin state / PATCH / add-center without login: 401.
- Forged admin access+refresh cookies: 401.
- Cross-origin admin login: 403.
- Public state after creating a request: only centers, no request/name/code/phone leak.
- Tracking with wrong mobile last-4: 404; correct last-4: limited fields only.
- Duplicate phone + category: 409.
- Declared oversized body: 413.
- Secret scan: no real Gemini/Supabase keys in code; no `dangerouslySetInnerHTML`.

### Vulnerabilities found and fixed
1. **Fake AI queue-jump (high):** `/api/requests` trusted the browser's AI
   object, so a crafted request could claim High priority and a fake
   package (score 95 in the test). Fix: `/api/analyze` now HMAC-signs its
   result for the exact form input; unsigned/tampered results are replaced
   by the server classifier. Retest: fake AI score 95 -> 17, fake package
   gone; genuine signed result still works.
2. **Rate-limit IP spoofing:** `X-Forwarded-For` was trusted everywhere,
   so rotating fake IPs bypassed per-IP limits (12/12 login attempts
   passed). Fix: forwarded headers are trusted only on Vercel or with
   `TRUST_PROXY_HEADERS=true`. Retest: attempts 9-12 return 429.
3. **Chunked oversized body:** body limit relied on `Content-Length`,
   which a chunked request can omit. Fix: streaming `readJsonBody` hard
   limit on every API route. Retest: chunked 40 KB body -> 413.
4. **Duplicate race:** two simultaneous submissions could both pass the
   duplicate check. Fix: unique partial index on active
   `(phone, category)` in `supabase/schema.sql` plus 409 handling.
   Existing databases must run the new index statement once (see below).
5. **Admin double-advance:** double-click/stale dashboard could advance a
   request twice. Fix: client sends `expectedStatus`; server only
   advances from that exact status, with a status-guarded database PATCH.
6. **PostgREST filter injection surface:** raw client category entered the
   duplicate-check filter. Fix: category allowlist; admin request id must
   be a UUID before it enters a database filter.
7. **Admin-email timing leak:** non-allowlisted emails returned instantly
   while the real admin email took a Supabase round-trip. Fix: login is
   always attempted; the allowlist is enforced on the verified user.

### Database / admin audit notes
- RLS is enabled on all tables, no public policies, `anon` and
  `authenticated` grants revoked, sequence revoked. Only the server
  secret/service-role key (env vars, never code/browser) can read/write.
- Admin password exists only in Supabase Authentication; session cookies
  are HttpOnly + SameSite=Lax (+ Secure in production).
- The hidden admin URL is obscurity only: anyone with public source code
  can find the route folder. Password + `ADMIN_EMAILS` allowlist + rate
  limits are the real protection.
- Still required for real production: CAPTCHA/phone OTP, distributed
  rate limiting, privacy notice/data retention, backups/audit logs,
  public-signup disabled in Supabase, and rotating the Gemini key that
  was shared in earlier zips.

### One SQL statement for the existing database
Run once in Supabase SQL Editor (if it errors because duplicate active
rows already exist, deliver/remove those duplicates first):

```sql
create unique index if not exists requests_active_phone_category_unique
  on public.requests (phone, category)
  where status <> 'Delivered';
```

### Verification
- Tests: 22/22 passed.
- Production build: passed.
- Live local retests: fake AI downgraded, signed AI accepted, chunked
  oversized body 413, IP-rotation login attempts 429 after the limit,
  admin without login/forged cookie 401, public state leak-free.
