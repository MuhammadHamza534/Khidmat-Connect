# CodeStorm Submission Checklist — Khidmat Connect

Deadline: **25 Dec, 8:00 AM PKT**. Submit early, do not wait for the last hour.

## 1. Final live test (10 minutes)

- [ ] Home → submit a real test request → **Admin Login**
  - AI triage shows Food / Ration, High priority, tracking code KH-1042
- [ ] Press **Request help** again with the same number
  - "Duplicate stopped" appears
- [ ] Dashboard → new request is in the Fairness Score queue
  - Verify → Assign center → capacity decreases
- [ ] Track → enter the KH code → timeline has moved
- [ ] Centers → capacity and directions work
- [ ] Research → 5 problems, 5 solutions
- [ ] `npm test` passes and `npm run build` passes

## 2. Gemini live key (Best Use of Gemini category)

Ask organizers/mentors for the Gemini credits/key. Then create `.env.local`:

```bash
GEMINI_API_KEY=paste_key_here
```

Restart `npm run dev`, submit a real test request, and confirm the AI card says
**Google Gemini API (live)**. Never commit `.env.local` to GitHub.

## 3. GitHub push

Create a new public repo named `khidmat-connect` on github.com
(no README, no .gitignore — the project already has them). Then in the
project folder:

```bash
git init
git add .
git commit -m "Khidmat Connect — fair welfare queue for Karachi (CodeStorm)"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/khidmat-connect.git
git push -u origin main
```

Check on github.com: files are there, `.env.local` and `node_modules` are NOT.

Repo description:
`Fair, trackable food and welfare help for Karachi — Roman Urdu request, Gemini triage, Fairness Score queue. CodeStorm Karachi, Saylani IT.`

Topics: `nextjs` `gemini` `hackathon` `karachi` `welfare` `food-security`

## 4. Deploy (optional but strong)

Vercel → Import GitHub repo → add `GEMINI_API_KEY` env var → Deploy.
Put the live URL in Devpost. If deploy fails, localhost demo + video is enough;
do not burn the night on deployment.

## 5. Devpost submission

- **Project name:** Khidmat Connect
- **Tagline:** Help reaches the right family first.
- **Tracks:** Khidmat — Community Welfare + Best Use of Google Gemini API
- **Story text:** copy from `PITCH.md` (Devpost section)
- **Built with:** Next.js, React, Lucide, Google Gemini API
- **Screenshots (in this order):** Home, Dashboard, Track, Centers, Research
- **Video:** 90 seconds, script in `PITCH.md`

## 6. 90-second demo order for judges

1. Home headline + Fairness queue (10s)
2. Submit a real request → Roman Urdu text → Admin Login → Verify (20s)
3. AI triage result + tracking code (15s)
4. Submit again → Duplicate stopped (10s)
5. Dashboard → Verify → Assign center (20s)
6. Track code → timeline moved (10s)
7. Closing line: "AI suggests, human decides. Saylani has the kitchens;
   Khidmat Connect makes every ration bag fair." (5s)

## 7. Before you sleep / submit

- [ ] Devpost submitted and confirmation screenshot saved
- [ ] GitHub repo public and pushed
- [ ] Laptop charged, project runs with one `npm run dev`
- [ ] Pitch script practiced out loud twice
