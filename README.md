# Khidmat Connect

**Help reaches the right family first.**
Madad, sahi ghar tak — bina sifarish, bina lambi line ke.

Built for **CodeStorm Karachi — Food & Welfare (Khidmat) track**, Saylani IT.

## Run it (2 commands)

```bash
npm install
npm run dev
```

Open http://localhost:3000

## Live Gemini (optional, for Best Use of Gemini)

Copy `.env.example` to `.env.local` and paste the Gemini key from CodeStorm credits:

```bash
GEMINI_API_KEY=your_key_here
```

Restart `npm run dev`. Without a key, the built-in Roman Urdu fallback classifier
answers instead — the demo never breaks either way. The AI result card honestly
shows which source answered.

## What it does

1. **Request in Roman Urdu** — big icon buttons, family size, urgency, vulnerability chips.
2. **Gemini triage** — category, priority, staff summary, suggested package, confidence.
3. **Fairness Score queue (0–100)** — urgency + family size + waiting + vulnerability.
   Transparent, same rule for everyone. **AI suggests, human decides.**
4. **Duplicate guard** — same phone + category cannot take two places in the queue.
5. **Center capacity** — assign only where stock exists; capacity decrements live.
6. **Family tracking** — KH code, Received → Verified → Assigned → Delivered.
7. **Research page** — 5 problems, 5 solutions, with sources.

## 90-second demo

1. Home → **Load demo story** → **Request help**.
   Fatima Bibi, Orangi, family of 7, Roman Urdu text.
2. Show AI triage: Food / Ration, High priority, ration package.
3. Submit again with the same number → **Duplicate stopped**.
4. Dashboard → her request is near the top by Fairness Score → **Verify** → **Assign center**.
5. Track tab → enter her KH code → timeline has moved.
6. Centers → capacity went down by one. Research → 5 problems, 5 solutions.

## Stack

Next.js (App Router) • React • Lucide icons • Gemini API route with safe fallback.
There is no sample data. Requests, centers and activity are stored in Supabase after setup. See SUPABASE_SETUP.md.
Reset it any time from the Dashboard.

## Next steps after CodeStorm

WhatsApp/SMS intake for families without smartphones, CNIC-verified household
records, volunteer delivery routes, donor impact reports, Urdu voice notes.

## Architecture

Full-stack Next.js: UI + API routes (`/api/analyze`, `/api/requests`,
`/api/state`, `/api/reset`), shared fairness/classifier libraries in `lib/`,
and automated tests in `tests/`. See `docs/ARCHITECTURE.md`.

```bash
npm test        # fairness + Roman Urdu triage tests
npm run build   # production build
```

## Deploy

Import the GitHub repo into Vercel, add `GEMINI_API_KEY` in project
environment variables, and deploy. For production data, swap
`lib/store.js` for Prisma + PostgreSQL — API contracts stay the same.
