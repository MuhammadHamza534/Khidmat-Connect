# Architecture

```text
Family (phone browser)
  │  Roman Urdu request
  ▼
Next.js UI (app/page.js)
  ├── POST /api/analyze   Gemini triage, Roman Urdu fallback if API is busy
  ├── POST /api/requests  validation, duplicate guard, Fairness Score
  ├── PATCH /api/requests verify → assign (capacity) → delivered
  ├── GET  /api/state     requests, centers, activity
  └── POST /api/admin/login  Supabase Auth admin login
        │
        ▼
lib/store.js  prototype server store
lib/fairness.js  transparent score + phone privacy helpers
lib/classifier.js  Roman Urdu fallback triage
lib/data.js  areas and statuses only; lib/db.js stores data in Supabase
```

## Design decisions

- **AI suggests, human decides.** Gemini proposes category/priority/summary.
  Staff verify every request. AI never decides eligibility.
- **Fairness is explainable.** Score = urgency + family size + waiting +
  vulnerability, capped at 98. Any queue position can be explained.
- **Triage never breaks.** No Gemini key or a busy API falls back to the
  built-in Roman Urdu classifier, and the UI honestly shows the source.
- **Privacy by default.** Staff dashboard masks phone numbers.
- **Production path.** Replace `lib/store.js` with Prisma + PostgreSQL;
  API contracts and UI stay the same. Add staff auth, WhatsApp/SMS intake,
  and CNIC-verified household records.
