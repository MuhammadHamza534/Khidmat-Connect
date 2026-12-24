# Khidmat Connect — Pitch Pack

## One line
Help reaches the right family first. A family asks in Roman Urdu, Gemini
suggests priority, staff verify with a transparent Fairness Score, and the
family tracks help with one code.

## 90-second spoken script (simple English, say it slowly)

"Assalamualaikum. I am Muhammad, and this is Khidmat Connect.

Saylani already serves around 250,000 meals every day. But one problem
remains: who gets help first? Today requests come on calls and WhatsApp.
There is no fair queue. One family can take ration from two centers,
and another family gets nothing.

Khidmat Connect fixes the queue. A mother in Orangi writes in Roman Urdu:
'ghar mein rashan khatam hai, paanch bachay hain.' Gemini reads it and
suggests category and priority. Then staff verify using our Fairness Score —
urgency, family size, waiting time, and vulnerability. Same rule for
everyone. No sifarish.

If the same number requests again, the system stops the duplicate.
Staff assign a center that actually has capacity. And the family tracks
everything with one code: Received, Verified, Assigned, Delivered.

Our rule is simple: AI suggests, human decides.

Saylani has the kitchens. Khidmat Connect makes every ration bag fair.
Thank you."

## Judge Q&A — short answers

**How is priority decided?**
Fairness Score: urgency, family size, waiting days, vulnerability
(children, elderly, widow, illness). Staff see the score and verify.
AI only suggests; it never decides eligibility.

**What if a family cannot write, use a website, or feels shy asking?**
That is exactly who this is for. They can tap the voice button and speak in
Urdu instead of writing, or a family member, neighbor, volunteer or masjid
can submit on their behalf — the form records who submitted it, and staff
call the family before anything is assigned, so dignity and consent stay
protected. Next step: WhatsApp voice-note and SMS intake, then a missed-call
callback for families with no smartphone at all.

**What is the voice assistant?**
On opening, Khidmat Connect shows exactly two Roman Urdu choices:
1) AI Agent Voice, or 2) Manual. Whichever they choose, they first hear
“Assalam u Alaikum” once. Manual then goes straight to the Roman Urdu form
with no agent questions. The voice is Gemini TTS directed to speak natural
Pakistani Urdu like a warm human welfare assistant, with correct Urdu
pronunciation of the Roman Urdu transcript; if Gemini voice is unavailable,
the browser Urdu voice reads an Urdu-script fallback. AI Agent Voice asks one question at a time in Urdu, waits for its own voice echo to finish, then automatically listens continuously with interim transcript display and five recognition alternatives, choosing the alternative that best fits the current question. Mobile numbers can be spoken in chunks and are accumulated digit by digit until complete. Options appear one by one with
numbers; the family can speak the option name or number, tap, click, or press the number key. It asks the
problem, family size, urgency, who is at home, area, then name and mobile number by voice, writes
the request itself, automatically reads the full request back at the review step, lets the family dictate a replacement for up to three minutes with a visible countdown and early stop by button or saying “Agla/Bas”, and only submits after the family
approves by saying “Manzoor, bhej dein.” This makes the full flow usable without touch or clicks, including for a blind user after the first AI Agent Voice selection and microphone permission. The whole website is in Roman Urdu because it is built for
Pakistan. No writing if they choose voice, no English, no shame.

**How do you stop fake requests?**
A fake text alone gets nobody anything. The request only enters the queue;
AI never approves eligibility. Before Verify unlocks, staff must tick all
three anti-fraud checks: called the family, confirmed area and family size,
and checked duplicate/past-help history. The duplicate guard also blocks the
same phone + category twice, and help is only assigned after verification and
collected with the tracking code at a center. Next step: CNIC-verified
household record and a delivery OTP.

**Is Gemini really live?**
Yes with the CodeStorm Gemini key in .env.local; the result card shows
"Google Gemini API (live)". Without a key, our Roman Urdu fallback
answers so the system never stops. We show the source honestly.

**Why will Saylani use this after tonight?**
It fits their existing centers. It does not replace kitchens or staff;
it makes allocation fair and visible across centers.

**What is your business / sustainability model?**
Free for families, always. Welfare organizations and donors sponsor
operations; impact reports show donors exactly where help reached.

## Devpost text

### Inspiration
Food insecurity affects 24.35% of Pakistan's households (HIES 2024–25)
and 29.42% in Sindh. Saylani serves about 250,000 meals daily, yet
requests still arrive scattered across calls and WhatsApp with no fair,
visible queue.

### What it does
Families request food, ration, medicine or health support in Roman Urdu.
Gemini triages category, priority and a staff summary. Staff work a
transparent Fairness Score queue with a duplicate guard and live center
capacity. Families track help with a KH code.

### How we built it
Next.js and React for a fast, phone-friendly web app, Lucide icons,
and a Gemini API route with a built-in Roman Urdu fallback classifier
so triage never breaks.

### Challenges
Designing priority that is fair without letting AI decide eligibility.
Our answer: AI suggests, human decides, and the score formula is visible.

### What's next
WhatsApp/SMS intake, CNIC-verified households, volunteer delivery
routes, and donor impact reporting.
