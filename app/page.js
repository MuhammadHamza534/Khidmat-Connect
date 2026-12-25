"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AREAS, STATUSES } from "../lib/data";
import { isValidPakistaniMobile, maskPhone } from "../lib/fairness";
import {
  chooseBestVoiceTranscript, cleanSpokenName, hasVoicePhrase, normalizeVoiceText, parseSpokenNumber,
  parseSpokenPhone, parseVoiceArea, parseVoiceCategory, parseVoiceFlags,
  parseVoiceUrgency, romanUrduToUrduScript,
} from "../lib/voice-commands";
import {
  HandHeart, UtensilsCrossed, Pill, Stethoscope, Package, MapPin, Phone,
  Search, LayoutDashboard, Building2, BookOpenCheck, ClipboardList,
  ShieldCheck, Sparkles, Clock3, Users, CheckCircle2, Circle, ArrowRight,
  TriangleAlert, Scale, Languages, CopyCheck, EyeOff, Warehouse, RotateCcw,
  BadgeCheck, HeartHandshake, Timer, Filter, Mic, X, Volume2, Lock,
} from "lucide-react";

const CATEGORIES = [
  { name: "Food / Ration", icon: UtensilsCrossed, urdu: "Khana / Rashan", detail: "Rashan aur khana" },
  { name: "Medicine", icon: Pill, urdu: "Dawa", detail: "Dawa ki madad" },
  { name: "Health", icon: Stethoscope, urdu: "Sehat", detail: "Checkup aur ilaaj" },
  { name: "Other", icon: Package, urdu: "Aur Madad", detail: "Doosri zarurat" },
];

const CATEGORY_LABELS = Object.fromEntries(CATEGORIES.map((c) => [c.name, c.urdu]));
const PRIORITY_LABELS = { High: "Fori Madad", Medium: "Jald Madad", Low: "Aam Madad" };
const STATUS_LABELS = {
  Received: "Darkhwast Mil Gayi",
  Verified: "Jaanch Ho Gayi",
  Assigned: "Center Mil Gaya",
  Delivered: "Madad Mil Gayi",
};
const URGENCY_LABELS = { Today: "Aaj Hi", "This week": "Is Haftay", "This month": "Is Maheenay" };
const FLAG_LABELS = {
  Children: "Bachay",
  Elderly: "Buzurg",
  Widow: "Bewa",
  Illness: "Bimari",
  Pregnancy: "Hamla Khatoon",
  Alone: "Akela / Akeli",
};
const SUBMITTED_BY_LABELS = {
  Self: "Khud",
  "Family member": "Ghar Wala",
  Neighbor: "Parosi",
  "Volunteer / masjid": "Razakar / Masjid",
};
const labelOf = (labels, value) => labels[value] || value;
const priorityClass = (priority) =>
  ["High", "Medium", "Low"].includes(priority) ? priority.toLowerCase() : "medium";
const EMPTY_FORM = {
  name: "", phone: "", area: "Orangi", category: "Food / Ration",
  family: 5, urgency: "Today", text: "", flags: [], submittedBy: "Self",
};
const FLAG_OPTIONS = [
  { flag: "Children", detail: "Ghar mein chhotay bachay hain" },
  { flag: "Elderly", detail: "Ghar mein umar daraz buzurg hain" },
  { flag: "Widow", detail: "Khatoon ke shohar ka inteqal ho chuka hai" },
  { flag: "Illness", detail: "Ghar mein koi bimar hai" },
  { flag: "Pregnancy", detail: "Ghar mein hamla khatoon hain" },
  { flag: "Alone", detail: "Fard akela ya akeli rehta hai" },
];

const PROBLEMS = [
  {
    icon: EyeOff, title: "1. Zarurat nazar nahi aati",
    problem: "Bhookay ghar ko samajh nahi aata ke madad ke liye kahan jaye. Darkhwastein calls, WhatsApp aur center par aane walon mein bikhar jati hain, is liye staff ko poori line nazar nahi aati.",
    solution: "Madad mangne ka ek asaan darwaza — mobile par chale, ilaqay ke hisaab se ho, aur har ghar ko apna KH code mile.",
    feature: "Darkhwast form + KH code",
  },
  {
    icon: Scale, title: "2. Line mein insaf nahi hota",
    problem: "Jo pehle aa jaye, zyada zor se bole ya sifarish le aaye, woh paanch bachon wali bewa se aage nikal sakta hai. Pakistan mein asal haqdaar ghar aksar reh jata hai aur doosra faida le jata hai.",
    solution: "Zarurat, ghar ke afraad, intezar aur mushkil halat se Insaf Number banta hai. AI mashwara deta hai, staff jaanch karte hain. Zyada number wala ghar pehle aata hai.",
    feature: "Insaf Number wali line (0–100)",
  },
  {
    icon: CopyCheck, title: "3. Dohri darkhwast rashan kha jati hai",
    problem: "Ek hi ghar ek haftay mein do centers se rashan le sakta hai, jabke agli gali ko kuch nahi milta. Mushtarika record na ho to ye dohri madad nazar nahi aati.",
    solution: "Nayi darkhwast banne se pehle mobile number aur madad ki qisam check hoti hai. Staff ko purana code nazar aata hai, is liye madad do dafa nahi milti.",
    feature: "Dohri darkhwast ki rok",
  },
  {
    icon: Languages, title: "4. English form izzat aur asani rokta hai",
    problem: "Jin logon ko sab se zyada madad chahiye, woh aksar Roman Urdu bolte aur likhte hain, formal English nahi. Sab ke samne line mein kharay ho kar ghurbat batana bhi sharmindagi hai.",
    solution: "Jaisa bolte hain waisa likhein ya AI Agent Voice se bol dein: “rashan khatam hai, bachay bhookay hain.” Gemini baat samajh kar staff ke liye asaan khulasa bana deta hai. Ghar baithe, izzat ke saath madad mangain.",
    feature: "Roman Urdu + AI Agent Voice",
  },
  {
    icon: Warehouse, title: "5. Center mein jagah hai ya nahi, pata nahi chalta",
    problem: "Ek ghar Karachi ke doosre hisse tak jata hai, lekin wahan rashan dopahar ko hi khatam ho chuka hota hai. Staff ko doosre centers ki jagah nazar na aye to madad barabar nahi bant sakti.",
    solution: "Har center ki center mein baqi jagah nazar aati hai. Madad wahi di jati hai jahan jagah asal mein mojood ho, aur ghar har marhala dekh sakta hai: Darkhwast Mil Gayi → Tasdeeq Ho Gayi → Center Mil Gaya → Madad Mil Gayi.",
    feature: "Center ki jagah + halat",
  },
];

export default function Home({ initialView = "home" } = {}) {
  const [view, setView] = useState(initialView);
  const [staffRequests, setStaffRequests] = useState([]);
  const [adminUser, setAdminUser] = useState(null);
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [adminError, setAdminError] = useState("");
  const [centerForm, setCenterForm] = useState({ name: "", area: "Orangi", type: "Help Center", hours: "", total: "" });
  const [centers, setCenters] = useState([]);
  const [formState, setForm] = useState({ ...EMPTY_FORM, flags: [] });
  const [analysis, setAnalysis] = useState(null);
  const [created, setCreated] = useState(null);
  const [duplicate, setDuplicate] = useState(null);
  const [verifyChecks, setVerifyChecks] = useState({});
  const [busy, setBusy] = useState(false);
  const [trackCode, setTrackCode] = useState("");
  const [trackLast4, setTrackLast4] = useState("");
  const [tracked, setTracked] = useState(null);
  const [trackError, setTrackError] = useState("");
  const [query, setQuery] = useState("");
  const [fCategory, setFCategory] = useState("All");
  const [fStatus, setFStatus] = useState("All");
  const [toast, setToast] = useState("");
  const [activity, setActivity] = useState([]);
  const [formError, setFormError] = useState("");
  const [listening, setListening] = useState(false);
  const [showWelcome, setShowWelcome] = useState(initialView !== "dashboard");
  const [guideOpen, setGuideOpen] = useState(false);
  const [guideStep, setGuideStep] = useState(0);
  const [guide, setGuide] = useState(null);
  const [voiceStatus, setVoiceStatus] = useState("");
  const [lastHeard, setLastHeard] = useState("");
  const [dictationActive, setDictationActive] = useState(false);
  const [dictationSecondsLeft, setDictationSecondsLeft] = useState(180);
  const guideRef = useRef(null);
  const guideStepRef = useRef(0);
  const guideOpenRef = useRef(false);
  const recognitionRef = useRef(null);
  const recognitionSessionRef = useRef(0);
  const voiceStageRef = useRef(null);
  const dictationActiveRef = useRef(false);
  const dictationSessionRef = useRef(0);
  const dictationDeadlineRef = useRef(0);
  const dictationTimerRef = useRef(null);
  const dictationTextRef = useRef("");
  const dictationPreviousTextRef = useRef("");
  const phoneDigitsRef = useRef("");
  const busyRef = useRef(false);
  const audioContextRef = useRef(null);
  const audioSourceRef = useRef(null);
  const voiceCacheRef = useRef(new Map());
  const voiceRawCacheRef = useRef(new Map());
  const voiceTokenRef = useRef(0);
  // unknown -> working | failed. After one Gemini failure we stop calling
  // /api/voice for a while and speak with the browser Urdu voice at once,
  // instead of waiting on repeated 502s for every question.
  const geminiVoiceRef = useRef({ state: "unknown", failedAt: 0 });
  const formStateRef = { current: null };

  formStateRef.current = formState;
  guideRef.current = guide;
  guideStepRef.current = guideStep;
  guideOpenRef.current = guideOpen;

  useEffect(() => {
    fetch("/api/state")
      .then((r) => r.json())
      .then((data) => {
        if (data.centers) setCenters(data.centers);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 3600);
    return () => clearTimeout(t);
  }, [toast]);

  const dashboardRequests = staffRequests;
  const stats = useMemo(() => ({
    total: dashboardRequests.length,
    high: dashboardRequests.filter((r) => r.priority === "High" && r.status !== "Delivered").length,
    delivered: dashboardRequests.filter((r) => r.status === "Delivered").length,
    waiting: dashboardRequests.filter((r) => r.status === "Received").length,
    capacity: centers.reduce((a, c) => a + c.left, 0),
  }), [dashboardRequests, centers]);

  const analytics = useMemo(() => ({
    byCategory: CATEGORIES.map((c) => ({
      label: c.name,
      value: dashboardRequests.filter((r) => r.category === c.name).length,
    })),
    byStatus: STATUSES.map((status) => ({
      label: status,
      value: dashboardRequests.filter((r) => r.status === status).length,
    })),
  }), [dashboardRequests]);

  const staffQueue = useMemo(
    () => [...staffRequests].sort((a, b) =>
      Number(a.status === "Delivered") - Number(b.status === "Delivered") || b.score - a.score
    ),
    [staffRequests]
  );
  const filtered = useMemo(() => staffQueue.filter((r) => {
    const q = query.toLowerCase();
    return (fCategory === "All" || r.category === fCategory) &&
      (fStatus === "All" || r.status === fStatus) &&
      (!q || `${r.name || ""} ${r.code || ""} ${r.area} ${r.phone || ""}`.toLowerCase().includes(q));
  }), [staffQueue, query, fCategory, fStatus]);

  function toggleFlag(flag) {
    setForm((f) => ({ ...f, flags: f.flags.includes(flag) ? f.flags.filter((x) => x !== flag) : [...f.flags, flag] }));
  }

  function startVoice() {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
      setFormError("Is browser mein bol kar likhna available nahi hai. Chrome use karein, ya ghar walay / razakar se likhwa lein.");
      return;
    }
    const rec = new Recognition();
    rec.lang = "ur-PK";
    rec.interimResults = false;
    rec.onresult = (event) => {
      const spoken = event.results?.[0]?.[0]?.transcript || "";
      if (spoken) setForm((f) => ({ ...f, text: f.text ? `${f.text} ${spoken}` : spoken }));
    };
    rec.onerror = () => setFormError("Awaaz saaf sunai nahi di. Khamosh jagah par dobara koshish karein, ya Roman Urdu mein likh dein.");
    rec.onend = () => setListening(false);
    setListening(true);
    rec.start();
  }

  async function submitRequest(e, formOverride) {
    e?.preventDefault();
    if (busyRef.current) return;
    const form = formOverride || formStateRef.current;
    setFormError("");
    if (!String(form.name || "").trim() || !String(form.text || "").trim()) {
      setFormError("Naam aur apni baat lazmi likhein.");
      return;
    }
    if (!isValidPakistaniMobile(form.phone)) {
      setFormError("Sahi Pakistani mobile number likhein, masalan 03001234567.");
      return;
    }
    busyRef.current = true;
    setBusy(true); setDuplicate(null); setCreated(null);
    try {
      const analyzeController = new AbortController();
      const analyzeTimeout = setTimeout(() => analyzeController.abort(), 20000);
      let ai;
      try {
        const res = await fetch("/api/analyze", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: form.text, category: form.category, family: form.family, urgency: form.urgency }),
          signal: analyzeController.signal,
        });
        ai = await res.json();
        if (!res.ok) throw new Error(ai.error || "AI jawab nahi de saka. Dobara koshish karein.");
      } finally {
        clearTimeout(analyzeTimeout);
      }
      setAnalysis(ai);

      const createRes = await fetch("/api/requests", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ form, ai }),
      });
      const data = await createRes.json();
      if (createRes.status === 409 && data.duplicate) {
        setDuplicate(data.duplicate);
        setToast(`Dohri darkhwast rok di gayi. ${data.duplicate.code} pehle se line mein hai.`);
        return;
      }
      if (!createRes.ok) throw new Error(data.error || "Darkhwast nahi bheji ja saki.");
      setCreated(data.request);
      setTrackCode(data.request.code);
      setTrackLast4(String(form.phone || "").replace(/\D/g, "").slice(-4));
      setTracked(null);
      setToast(`Darkhwast mil gayi. Aap ka code ${data.request.code} hai.`);
      // Successful submit ke baad form saaf kar dein taake purana text,
      // naam, number aur selected options agli darkhwast mein na ayen.
      // Duplicate ya error par form nahi mitaya jata, taake user theek kar sake.
      setForm({ ...EMPTY_FORM, flags: [] });
      setGuide(null);
      setGuideStep(0);
      setLastHeard("");
      setVoiceStatus("");
      setFormError("");
    } catch (error) {
      setFormError(
        error.name === "AbortError"
          ? "Jawab anay mein dair ho gayi. Dobara koshish karein."
          : error.message || "Kuch masla ho gaya. Dobara koshish karein."
      );
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }


  // ---- Guided Urdu voice assistant ----
  const GUIDE_QUESTIONS = [
    "Assalam u Alaikum. Main Khidmat Connect hun. Sharm ki koi baat nahi. Pehle batayein, kis cheez ki madad chahiye: khana rashan, dawa, sehat, ya aur madad?",
    "Ghar mein kul kitne afraad hain? Sirf number bol dein, masalan saat.",
    "Madad kab chahiye? Bol dein: aaj hi, is haftay, ya is maheenay.",
    "Ab ghar ki halat batayein. Jo jo baat sahi hai, woh bol dein. Ek se zyada bhi bol sakte hain: bachay, buzurg, bewa, bimari, hamla khatoon, ya akela akeli. Agar in mein se koi nahi, to bol dein: koi nahi. Jab baat mukammal ho jaye, bol dein: Agla.",
    "Aap Karachi ke kis ilaqay mein rehte hain? Ilaqay ka naam ya number bol dein.",
    "Pehle apna naam bol dein. Phir main aap ka mobile number poochungi. Likhna chahein to neeche likh bhi sakte hain.",
    "Ye aap ki darkhwast hai. Main isay bol kar suna rahi hun.",
    "Aakhri dafa dekh lein. Sab theek hai to bol dein: Manzoor, bhej dein. Badalna ho to bol dein: Badlein.",
  ];
  const URDU_SCRIPT_FALLBACK = {
    "Assalam u Alaikum. Khidmat Connect mein khush amdeed.":
      "اَلسَّلَامُ عَلَيْكُمْ۔ خِدْمَت کَنِیکٹ میں خُوش آمَدِید۔",
    "Assalam u Alaikum. Main Khidmat Connect hun. Sharm ki koi baat nahi. Pehle batayein, kis cheez ki madad chahiye: khana rashan, dawa, sehat, ya aur madad?":
      "اَلسَّلَامُ عَلَيْكُمْ۔ میں خِدْمَت کَنِیکٹ ہوں۔ شَرْم کی کوئی بات نہیں۔ پہلے بتائیں، کِس چیز کی مَدَد چاہیے: کھانا راشَن، دَوا، صِحَّت، یا اور مَدَد؟",
    "Ghar mein kul kitne afraad hain? Sirf number bol dein, masalan saat.":
      "گھر میں کُل کِتنے اَفْراد ہیں؟ صِرف نَمْبَر بول دیں، مَثَلاً سات۔",
    "Madad kab chahiye? Bol dein: aaj hi, is haftay, ya is maheenay.":
      "مَدَد کب چاہیے؟ بول دیں: آج ہی، اِس ہفتے، یا اِس مہینے۔",
    "Ab ghar ki halat batayein. Jo jo baat sahi hai, woh bol dein. Ek se zyada bhi bol sakte hain: bachay, buzurg, bewa, bimari, hamla khatoon, ya akela akeli. Agar in mein se koi nahi, to bol dein: koi nahi. Jab baat mukammal ho jaye, bol dein: Agla.":
      "اب گھر کی حالَت بتائیں۔ جو جو بات صَحِیح ہے، وہ بول دیں۔ ایک سے زِیادہ بھی بول سکتے ہیں: بَچّے، بُزُرگ، بَیْوہ، بِیماری، حامِلہ خاتُون، یا اَکیلا اَکیلی۔ اگر اِن میں سے کوئی نہیں، تو بول دیں: کوئی نہیں۔ جب بات مُکَمَّل ہو جائے، بول دیں: اَگلا۔",
    "Aap Karachi ke kis ilaqay mein rehte hain? Ilaqay ka naam ya number bol dein.":
      "آپ کَراچی کے کِس عِلاقے میں رہتے ہیں؟ عِلاقے کا نام یا نَمْبَر بول دیں۔",
    "Pehle apna naam bol dein. Phir main aap ka mobile number poochungi. Likhna chahein to neeche likh bhi sakte hain.":
      "پہلے اَپنا نام بول دیں۔ پھر میں آپ کا موبائل نَمْبَر پوچھوں گی۔ لِکھنا چاہیں تو نیچے لِکھ بھی سکتے ہیں۔",
    "Ye aap ki darkhwast hai. Main isay bol kar suna rahi hun.":
      "یہ آپ کی دَرخْواست ہے۔ میں اِسے بول کر سُنا رہی ہوں۔",
    "Aakhri dafa dekh lein. Sab theek hai to bol dein: Manzoor, bhej dein. Badalna ho to bol dein: Badlein.":
      "آخِری جائِزہ ہے۔ سب ٹھیک ہے تو بول دیں: مَنظُور، بھیج دیں۔ بَدَلنا ہو تو بول دیں: بَدلیں۔",
    "Ab apna mobile number ahista ahista ek ek number karke bol dein.":
      "اب اَپنا موبائل نَمْبَر آہِستہ آہِستہ، ایک ایک نَمْبَر کر کے بول دیں۔",
    "Theek hai. Teen minute tak bolte rahein. Baat mukammal ho jaye to Agla ya Bas bol dein.":
      "ٹھیک ہے۔ تین مِنَٹ تک بولتے رہیں۔ بات مُکَمَّل ہو جائے تو اَگلا یا بَس بول دیں۔",
    "Bolte rahein. Baat mukammal ho jaye to Agla ya Bas bol dein.":
      "بولتے رہیں۔ بات مُکَمَّل ہو جائے تو اَگلا یا بَس بول دیں۔",
    "Theek hai. Teen minute tak bolte rahein. Baat mukammal ho jaye to Agla ya Bas bol dein, ya yehi button dobara daba dein.":
      "ٹھیک ہے۔ تین مِنَٹ تک بولتے رہیں۔ بات مُکَمَّل ہو جائے تو اَگلا یا بَس بول دیں، یا یہی بَٹَن دوبارہ دَبا دیں۔",
  };
  function ensureAudioContext() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!audioContextRef.current) audioContextRef.current = new AudioCtx();
      if (audioContextRef.current.state === "suspended") audioContextRef.current.resume();
      return audioContextRef.current;
    } catch {
      return null;
    }
  }
  function stopVoice() {
    voiceTokenRef.current += 1;
    try { audioSourceRef.current?.stop(); } catch { /* already stopped */ }
    audioSourceRef.current = null;
    try { window.speechSynthesis?.cancel(); } catch { /* voice is a helper */ }
  }
  // Gemini TTS pronounces Urdu script far more correctly than Roman Urdu,
  // which it tends to read with an English accent. Screen stays Roman Urdu;
  // only the spoken text is converted.
  function spokenScriptFor(text) {
    return URDU_SCRIPT_FALLBACK[text] || romanUrduToUrduScript(text);
  }
  function fetchVoiceRaw(text) {
    if (voiceRawCacheRef.current.has(text)) return voiceRawCacheRef.current.get(text);
    const gemini = geminiVoiceRef.current;
    if (gemini.state === "failed" && Date.now() - gemini.failedAt < 5 * 60 * 1000) {
      return Promise.reject(new Error("Gemini voice abhi band hai"));
    }
    const promise = (async () => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 25000);
      let res;
      try {
        res = await fetch("/api/voice", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: spokenScriptFor(text) }),
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timeout);
      }
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        const error = new Error(data.detail || data.error || "Gemini voice nahi mili");
        error.status = res.status;
        throw error;
      }
      const raw = await res.arrayBuffer();
      geminiVoiceRef.current = { state: "working", failedAt: 0 };
      return raw;
    })();
    voiceRawCacheRef.current.set(text, promise);
    promise.catch((error) => {
      voiceRawCacheRef.current.delete(text);
      // A 429 is only a short rate limit; do not disable Gemini voice for it.
      if (error?.status !== 429) {
        geminiVoiceRef.current = { state: "failed", failedAt: Date.now() };
      }
    });
    return promise;
  }
  // Warm the salam and guide questions as soon as the page loads, while the
  // user is still reading the two options. Fetching audio needs no click;
  // only playing it does. By the time AI Agent Voice is tapped, the first
  // question is already downloaded, so the agent starts almost instantly.
  function warmVoice(text) {
    if (!text || voiceRawCacheRef.current.has(text)) return;
    fetchVoiceRaw(text).catch(() => {});
  }
  async function fetchVoiceBuffer(text) {
    const ctx = ensureAudioContext();
    if (!ctx) throw new Error("Audio available nahi hai");
    if (voiceCacheRef.current.has(text)) return voiceCacheRef.current.get(text);
    const raw = await fetchVoiceRaw(text);
    const buffer = await ctx.decodeAudioData(raw.slice(0));
    voiceCacheRef.current.set(text, buffer);
    return buffer;
  }
  function waitForBrowserVoices(synth) {
    return new Promise((resolve) => {
      const voices = synth.getVoices();
      if (voices.length) { resolve(voices); return; }
      const done = () => resolve(synth.getVoices());
      synth.addEventListener?.("voiceschanged", done, { once: true });
      setTimeout(done, 700);
    });
  }
  async function speakBrowserUrdu(text, token = voiceTokenRef.current) {
    try {
      const synth = window.speechSynthesis;
      if (!synth) return;
      synth.cancel();
      const spokenText = spokenScriptFor(text);
      const voices = await waitForBrowserVoices(synth);
      const voice =
        voices.find((v) => v.lang?.toLowerCase() === "ur-pk") ||
        voices.find((v) => v.lang?.toLowerCase().startsWith("ur")) ||
        voices.find((v) => /urdu/i.test(v.name)) ||
        voices.find((v) => v.lang?.toLowerCase().startsWith("hi")) ||
        null;
      // Short chunks: Chrome can silently stop on one long utterance, and a
      // missing onend must never leave the guide stuck waiting forever.
      const chunks = spokenText.match(/[^۔.!?]+[۔.!?]?/g)?.map((c) => c.trim()).filter(Boolean) || [spokenText];
      for (const chunk of chunks) {
        if (token !== voiceTokenRef.current) return;
        await new Promise((resolve) => {
          const utter = new SpeechSynthesisUtterance(chunk);
          utter.lang = voice?.lang || "ur-PK";
          utter.rate = 0.92;
          utter.pitch = 1;
          if (voice) utter.voice = voice;
          let settled = false;
          const finish = () => { if (!settled) { settled = true; clearInterval(resumeTimer); resolve(); } };
          const resumeTimer = setInterval(() => { try { synth.resume(); } catch { /* helper */ } }, 4000);
          utter.onend = finish;
          utter.onerror = finish;
          setTimeout(finish, Math.max(5000, chunk.length * 220));
          try { synth.resume(); } catch { /* helper */ }
          synth.speak(utter);
        });
      }
    } catch {
      /* Browser voice is a fallback helper; the guide must keep moving. */
    }
  }
  async function speakUrdu(text) {
    const cleanText = String(text || "").trim();
    if (!cleanText) return;
    stopVoice();
    const token = voiceTokenRef.current;
    ensureAudioContext();
    setVoiceStatus(voiceRawCacheRef.current.has(cleanText) ? "Agent bol raha hai..." : "Awaaz tayyar ho rahi hai...");
    try {
      const ctx = ensureAudioContext();
      if (ctx?.state === "suspended") await ctx.resume();
      const buffer = await fetchVoiceBuffer(cleanText);
      if (token !== voiceTokenRef.current || !ctx) return;
      setVoiceStatus("Agent bol raha hai...");
      if (ctx.state === "suspended") await ctx.resume();
      await new Promise((resolve) => {
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(ctx.destination);
        audioSourceRef.current = source;
        source.onended = () => {
          if (audioSourceRef.current === source) audioSourceRef.current = null;
          resolve();
        };
        source.start(0);
      });
    } catch (error) {
      if (token === voiceTokenRef.current) {
        const detail = String(error?.message || "").slice(0, 140);
        setVoiceStatus(detail ? `Browser Urdu voice bol rahi hai. (${detail})` : "Browser Urdu voice bol rahi hai.");
        await speakBrowserUrdu(cleanText, token);
      }
    }
  }
  function prefetchVoice(text) {
    if (!text || voiceRawCacheRef.current.has(text)) return;
    if (geminiVoiceRef.current.state === "failed") return;
    warmVoice(text);
  }
  function stopListening() {
    recognitionSessionRef.current += 1;
    try { recognitionRef.current?.abort(); } catch { /* already stopped */ }
    recognitionRef.current = null;
    setListening(false);
  }
  function formatDictationTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = String(seconds % 60).padStart(2, "0");
    return `${mins}:${secs}`;
  }
  async function finishDictation({ proceed = false, confirm = true, restore = false } = {}) {
    if (!dictationActiveRef.current) return;
    dictationActiveRef.current = false;
    setDictationActive(false);
    dictationSessionRef.current += 1;
    if (dictationTimerRef.current) clearInterval(dictationTimerRef.current);
    dictationTimerRef.current = null;
    try { recognitionRef.current?.abort(); } catch { /* already stopped */ }
    recognitionRef.current = null;
    setListening(false);
    setDictationSecondsLeft(180);

    const spokenText = dictationTextRef.current.trim();
    const finalText = restore || !spokenText ? dictationPreviousTextRef.current : spokenText;
    const nextGuide = { ...(guideRef.current || {}), text: finalText };
    setGuide(nextGuide);
    guideRef.current = nextGuide;
    voiceStageRef.current = "command";

    if (proceed) {
      setGuideStep(7);
      return;
    }
    if (confirm && guideOpenRef.current && guideStepRef.current === 6) {
      await askThenListen(
        spokenText
          ? "Darkhwast likh li hai. Theek hai to Agla bol dein. Sunna ho to Sunain bol dein. Dobara badalna ho to Badlein bol dein."
          : "Koi nayi baat nahi mili, purani darkhwast rehne di hai. Theek hai to Agla bol dein. Sunna ho to Sunain bol dein.",
        6,
        "command"
      );
    }
  }
  function startDictationRecognition(session) {
    if (!dictationActiveRef.current || session !== dictationSessionRef.current) return;
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
      setVoiceStatus("Is browser mein bol kar likhna available nahi hai. Chrome use karein.");
      finishDictation({ restore: true, confirm: false });
      return;
    }
    const rec = new Recognition();
    recognitionRef.current = rec;
    rec.lang = "ur-PK";
    rec.interimResults = true;
    rec.continuous = true;
    rec.maxAlternatives = 3;
    let denied = false;
    rec.onstart = () => {
      if (session === dictationSessionRef.current) setListening(true);
    };
    rec.onresult = (event) => {
      if (session !== dictationSessionRef.current || !dictationActiveRef.current) return;
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const alternatives = Array.from(event.results[i] || [])
          .map((alt) => alt.transcript?.trim() || "")
          .filter(Boolean)
          .sort((a, b) => b.length - a.length);
        const chunk = alternatives[0] || "";
        if (!chunk) continue;
        if (!event.results[i].isFinal) {
          interim = chunk;
          continue;
        }
        const command = normalizeVoiceText(chunk);
        if (["agla", "theek hai"].includes(command)) {
          finishDictation({ proceed: true });
          return;
        }
        if (["bas", "band karo", "band kar dein", "ho gaya", "mukammal"].includes(command)) {
          finishDictation();
          return;
        }
        dictationTextRef.current = `${dictationTextRef.current} ${chunk}`.trim();
        setLastHeard(chunk);
      }
      const visibleText = `${dictationTextRef.current} ${interim}`.trim();
      setGuide((g) => ({ ...g, text: visibleText }));
      if (guideRef.current) guideRef.current = { ...guideRef.current, text: visibleText };
    };
    rec.onerror = (event) => {
      if (session !== dictationSessionRef.current) return;
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        denied = true;
        setVoiceStatus("Microphone ki ijazat nahi mili. Browser mein mic allow karein.");
        finishDictation({ restore: true, confirm: false });
      }
    };
    rec.onend = () => {
      if (session !== dictationSessionRef.current || !dictationActiveRef.current || denied) return;
      setListening(false);
      recognitionRef.current = null;
      if (Date.now() < dictationDeadlineRef.current) {
        setTimeout(() => startDictationRecognition(session), 500);
      }
    };
    try {
      rec.start();
    } catch {
      setTimeout(() => startDictationRecognition(session), 700);
    }
  }
  function startDictation(initialText = "") {
    stopListening();
    stopVoice();
    dictationPreviousTextRef.current = guideRef.current?.text || "";
    dictationTextRef.current = initialText.trim();
    dictationActiveRef.current = true;
    setDictationActive(true);
    setDictationSecondsLeft(180);
    dictationDeadlineRef.current = Date.now() + 180000;
    voiceStageRef.current = "dictation";
    const visibleText = dictationTextRef.current;
    setGuide((g) => ({ ...g, text: visibleText }));
    if (guideRef.current) guideRef.current = { ...guideRef.current, text: visibleText };
    setVoiceStatus("Bolte rahein — khatam ho to Agla ya Bas bol dein, ya button daba kar band karein");
    if (dictationTimerRef.current) clearInterval(dictationTimerRef.current);
    dictationTimerRef.current = setInterval(() => {
      const left = Math.max(0, Math.ceil((dictationDeadlineRef.current - Date.now()) / 1000));
      setDictationSecondsLeft(left);
      if (left <= 0) finishDictation();
    }, 250);
    const session = dictationSessionRef.current + 1;
    dictationSessionRef.current = session;
    startDictationRecognition(session);
  }
  async function askThenListen(text, step = guideStepRef.current, stage = voiceStageRef.current) {
    stopListening();
    voiceStageRef.current = stage;
    await speakUrdu(text);
    // Agent ki awaaz ki goonj khatam honay dein, warna mic agent ko hi sun leta hai.
    await new Promise((resolve) => setTimeout(resolve, 450));
    if (guideOpenRef.current && guideStepRef.current === step) {
      startGuideListening(step, stage);
    }
  }
  function startGuideListening(step = guideStepRef.current, stage = voiceStageRef.current) {
    if (!guideOpenRef.current || dictationActiveRef.current) return;
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
      setVoiceStatus("Is browser mein bol kar jawab available nahi hai. Chrome use karein ya option par click karein.");
      return;
    }
    stopListening();
    const session = recognitionSessionRef.current;
    const rec = new Recognition();
    recognitionRef.current = rec;
    voiceStageRef.current = stage;
    rec.lang = "ur-PK";
    rec.interimResults = true;
    rec.continuous = true;
    rec.maxAlternatives = 5;
    let handled = false;
    let denied = false;
    rec.onstart = () => {
      if (session !== recognitionSessionRef.current) return;
      setListening(true);
      setVoiceStatus(
        step === 5 && stage === "name" ? "Sun raha hun — mobile ke qareeb apna naam saaf bol dein"
          : step === 5 && stage === "phone" ? "Sun raha hun — mobile number ahista ahista ek ek digit bol dein"
          : "Sun raha hun — mobile ke qareeb saaf bol kar jawab dein"
      );
    };
    rec.onresult = (event) => {
      if (session !== recognitionSessionRef.current || handled) return;
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const alternatives = Array.from(result || [])
          .map((alt) => alt.transcript?.trim() || "")
          .filter(Boolean);
        if (!alternatives.length) continue;
        const transcript = chooseBestVoiceTranscript(alternatives, step, stage, AREAS);
        if (!result.isFinal) {
          setLastHeard(transcript);
          continue;
        }
        setLastHeard(transcript);

        if (step === 5 && stage === "phone") {
          const normalized = normalizeVoiceText(transcript);
          if (hasVoicePhrase(normalized, "dobara") || hasVoicePhrase(normalized, "saaf karo")) {
            phoneDigitsRef.current = "";
            setGuide((g) => ({ ...g, phone: "" }));
            setVoiceStatus("Number saaf kar diya hai — mobile number dobara ahista bol dein");
            continue;
          }
          const digitsChunk = parseSpokenPhone(transcript);
          if (digitsChunk) {
            const combined = digitsChunk.startsWith("03") && digitsChunk.length >= 7
              ? digitsChunk
              : `${phoneDigitsRef.current}${digitsChunk}`;
            phoneDigitsRef.current = combined.slice(0, 11);
            const partialPhone = phoneDigitsRef.current;
            setGuide((g) => ({ ...g, phone: partialPhone }));
            if (guideRef.current) guideRef.current = { ...guideRef.current, phone: partialPhone };
            if (isValidPakistaniMobile(partialPhone)) {
              handled = true;
              stopListening();
              handleVoiceAnswer(partialPhone, step, stage);
              return;
            }
            setVoiceStatus(`Number ke ${partialPhone.length} digits mil gaye hain — baqi number bol dein`);
            continue;
          }
        }

        handled = true;
        stopListening();
        handleVoiceAnswer(transcript, step, stage);
        return;
      }
    };
    rec.onerror = (event) => {
      if (session !== recognitionSessionRef.current) return;
      setListening(false);
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        denied = true;
        setVoiceStatus("Microphone ki ijazat nahi mili. Browser mein mic allow karein, ya option par click karein.");
      } else if (event.error === "no-speech") {
        setVoiceStatus("Awaaz nahi ayi — mobile ke qareeb aa kar saaf bol dein");
      }
    };
    rec.onend = () => {
      if (session !== recognitionSessionRef.current) return;
      setListening(false);
      recognitionRef.current = null;
      if (!handled && !denied && guideOpenRef.current && guideStepRef.current === step) {
        setTimeout(() => {
          if (session === recognitionSessionRef.current && guideOpenRef.current && guideStepRef.current === step) {
            startGuideListening(step, stage);
          }
        }, 350);
      }
    };
    try {
      rec.start();
    } catch {
      setVoiceStatus("Microphone shuru nahi ho saka. Neeche wala mic button dabayein ya option par click karein.");
    }
  }
  async function handleVoiceAnswer(transcript, step, stage) {
    const normalized = normalizeVoiceText(transcript);
    const currentGuide = guideRef.current || {};
    setVoiceStatus(`Aap ne kaha: ${transcript}`);

    if (hasVoicePhrase(normalized, "band karo") || hasVoicePhrase(normalized, "band kar dein")) {
      setGuideOpen(false);
      stopVoice();
      stopListening();
      return;
    }
    if (hasVoicePhrase(normalized, "peeche") || hasVoicePhrase(normalized, "wapas")) {
      if (step > 0) {
        voiceStageRef.current = null;
        setGuideStep(step - 1);
      }
      return;
    }
    if (hasVoicePhrase(normalized, "dobara") || hasVoicePhrase(normalized, "phir sunain")) {
      await askThenListen(GUIDE_QUESTIONS[step], step, stage);
      return;
    }

    if (step === 0) {
      const category = parseVoiceCategory(transcript);
      if (category) { guidePick({ category }, 1); return; }
    }
    if (step === 1) {
      const family = parseSpokenNumber(transcript, 1, 20);
      if (family) { guidePick({ family }, 2); return; }
    }
    if (step === 2) {
      const urgency = parseVoiceUrgency(transcript);
      if (urgency) { guidePick({ urgency }, 3); return; }
    }
    if (step === 3) {
      if (hasVoicePhrase(normalized, "koi nahi")) {
        guidePick({ flags: [] }, 4);
        return;
      }
      const spokenFlags = parseVoiceFlags(transcript);
      const wantsNext = hasVoicePhrase(normalized, "agla") || hasVoicePhrase(normalized, "aage");
      if (spokenFlags.length) {
        const remove = /\b(hata|nikal|nahi hai)\b/.test(normalized);
        const nextFlags = remove
          ? (currentGuide.flags || []).filter((flag) => !spokenFlags.includes(flag))
          : [...new Set([...(currentGuide.flags || []), ...spokenFlags])];
        setGuide((g) => ({ ...g, flags: nextFlags }));
        guideRef.current = { ...currentGuide, flags: nextFlags };
        if (wantsNext) {
          setGuideStep(4);
          return;
        }
        const names = nextFlags.map((flag) => labelOf(FLAG_LABELS, flag)).join(", ");
        await askThenListen(
          names
            ? `${names} choose ho gaya. Aur koi baat hai to bol dein. Mukammal ho jaye to Agla bol dein.`
            : "Theek hai. Aur koi baat hai to bol dein. Mukammal ho jaye to Agla bol dein.",
          3,
          null
        );
        return;
      }
      if (wantsNext) {
        setGuideStep(4);
        return;
      }
    }
    if (step === 4) {
      const area = parseVoiceArea(transcript, AREAS);
      if (area) { guidePick({ area }, 5); return; }
    }
    if (step === 5 && stage === "name") {
      const name = cleanSpokenName(transcript);
      if (name) {
        phoneDigitsRef.current = "";
        setGuide((g) => ({ ...g, name, phone: "" }));
        guideRef.current = { ...currentGuide, name, phone: "" };
        await askThenListen(
          `Shukriya, ${name}. Ab apna mobile number ahista ahista ek ek number karke bol dein.`,
          5,
          "phone"
        );
        return;
      }
    }
    if (step === 5 && stage === "phone") {
      const phone = parseSpokenPhone(transcript);
      if (isValidPakistaniMobile(phone)) {
        const nextGuide = { ...currentGuide, phone };
        if (!nextGuide.text) nextGuide.text = guideTemplate(nextGuide);
        setGuide(nextGuide);
        guideRef.current = nextGuide;
        voiceStageRef.current = "command";
        setGuideStep(6);
        return;
      }
      phoneDigitsRef.current = "";
      setGuide((g) => ({ ...g, phone: "" }));
      await askThenListen(
        "Number saaf samajh nahi aya. Baraye meharbani mobile number dobara ahista ahista ek ek number karke bol dein.",
        5,
        "phone"
      );
      return;
    }
    if (step === 6) {
      if (hasVoicePhrase(normalized, "sunain") || hasVoicePhrase(normalized, "sunao")) {
        const requestText = currentGuide.text || guideTemplate(currentGuide);
        await askThenListen(
          `Aap ki darkhwast ye hai. ${requestText} Agar theek hai to Agla bol dein. Dobara sunna ho to Sunain bol dein. Badalna ho to Badlein bol dein.`,
          6,
          "command"
        );
        return;
      }
      if (hasVoicePhrase(normalized, "agla") || hasVoicePhrase(normalized, "theek hai")) {
        if (!currentGuide.text) {
          const nextGuide = { ...currentGuide, text: guideTemplate(currentGuide) };
          setGuide(nextGuide);
          guideRef.current = nextGuide;
        }
        setGuideStep(7);
        return;
      }
      if (hasVoicePhrase(normalized, "badlein") || hasVoicePhrase(normalized, "badal dein")) {
        await speakUrdu("Theek hai. Teen minute tak bolte rahein. Baat mukammal ho jaye to Agla ya Bas bol dein.");
        if (guideOpenRef.current && guideStepRef.current === 6) startDictation();
        return;
      }
      if (transcript.trim().length >= 4) {
        await speakUrdu("Bolte rahein. Baat mukammal ho jaye to Agla ya Bas bol dein.");
        if (guideOpenRef.current && guideStepRef.current === 6) startDictation(transcript.trim());
        return;
      }
    }
    if (step === 7) {
      if (hasVoicePhrase(normalized, "sunain") || hasVoicePhrase(normalized, "sunao")) {
        await askThenListen(
          `${currentGuide.name}, ${currentGuide.area}, ${currentGuide.family} afraad. ${currentGuide.text}`,
          7,
          null
        );
        return;
      }
      if (hasVoicePhrase(normalized, "badlein") || hasVoicePhrase(normalized, "badal dein") || hasVoicePhrase(normalized, "edit")) {
        guideEdit();
        return;
      }
      if (
        hasVoicePhrase(normalized, "manzoor") ||
        hasVoicePhrase(normalized, "bhej dein") ||
        hasVoicePhrase(normalized, "bhej do") ||
        hasVoicePhrase(normalized, "submit")
      ) {
        guideApprove();
        return;
      }
    }

    await askThenListen(
      "Maazrat, baat saaf samajh nahi ayi. Baraye meharbani dobara ahista bol dein, ya option ka number bol dein.",
      step,
      stage
    );
  }
  function openGuide() {
    ensureAudioContext();
    setGuide({ ...formStateRef.current, flags: [...(formStateRef.current.flags || [])] });
    setGuideStep(0);
    setLastHeard("");
    setVoiceStatus("Agent bol raha hai...");
    phoneDigitsRef.current = "";
    voiceStageRef.current = null;
    setShowWelcome(false);
    setGuideOpen(true);
  }
  function openManual() {
    ensureAudioContext();
    setGuideOpen(false);
    setShowWelcome(false);
    setView("home");
    speakUrdu("Assalam u Alaikum. Khidmat Connect mein khush amdeed.");
    setTimeout(() => document.getElementById("request")?.scrollIntoView({ behavior: "smooth" }), 50);
  }
  function guidePick(patch, nextStep) {
    stopListening();
    setGuide((g) => ({ ...g, ...patch }));
    setGuideStep(nextStep);
  }
  function guideTemplate(g) {
    const need = {
      "Food / Ration": "Ghar mein rashan khatam hai, khana banane mein mushkil hai.",
      "Medicine": "Dawa khatam ho gayi hai, dawa ke liye madad chahiye.",
      "Health": "Sehat ka masla hai, checkup aur ilaaj ke liye madad chahiye.",
      "Other": "Madad chahiye, tafseel staff ko call par bata dunga/dungi.",
    }[g.category] || "Madad chahiye.";
    const who = g.flags?.length ? ` Ghar mein ${g.flags.map((f) => labelOf(FLAG_LABELS, f)).join(", ")} hain.` : "";
    return `${need} Hum kul ${g.family} afraad hain, ${g.area} mein rehte hain.${who} Madad ${g.urgency === "Today" ? "aaj hi" : g.urgency === "This week" ? "is haftay" : "is maheenay"} chahiye.`;
  }
  useEffect(() => {
    if (!guideOpen) return;
    let cancelled = false;
    const stage = guideStep === 5
      ? (guideRef.current?.name && !guideRef.current?.phone ? "phone" : "name")
      : guideStep === 6 ? "command" : null;
    voiceStageRef.current = stage;
    let spokenQuestion = GUIDE_QUESTIONS[guideStep];
    if (guideStep === 5 && stage === "phone") {
      spokenQuestion = "Ab apna mobile number ahista ahista ek ek number karke bol dein.";
    }
    if (guideStep === 6) {
      const currentGuide = guideRef.current || {};
      const requestText = currentGuide.text || guideTemplate(currentGuide);
      if (!currentGuide.text) {
        const nextGuide = { ...currentGuide, text: requestText };
        setGuide(nextGuide);
        guideRef.current = nextGuide;
      }
      spokenQuestion = `Ye aap ki darkhwast hai. Main isay bol kar suna rahi hun. ${requestText} Agar theek hai to Agla bol dein. Dobara sunna ho to Sunain bol dein. Badalna ho to Badlein bol dein.`;
    }
    (async () => {
      await speakUrdu(spokenQuestion);
      await new Promise((resolve) => setTimeout(resolve, 450));
      if (!cancelled && guideOpenRef.current && guideStepRef.current === guideStep) {
        startGuideListening(guideStep, stage);
      }
    })();
    const nextQuestion = GUIDE_QUESTIONS[guideStep + 1];
    const timer = nextQuestion ? setTimeout(() => prefetchVoice(nextQuestion), 300) : null;
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      if (dictationActiveRef.current) finishDictation({ confirm: false });
      stopListening();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guideOpen, guideStep]);
  useEffect(() => {
    if (initialView === "dashboard") return;
    const phrases = [
      "Assalam u Alaikum. Khidmat Connect mein khush amdeed.",
      ...GUIDE_QUESTIONS,
    ];
    // Salam + first question immediately; the rest staggered so page load
    // and the first click stay fast.
    warmVoice(phrases[0]);
    warmVoice(phrases[1]);
    const timers = phrases.slice(2).map((phrase, i) =>
      setTimeout(() => warmVoice(phrase), 700 * (i + 1))
    );
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!showWelcome || view !== "home" || guideOpen) return;
    function onWelcomeKey(e) {
      if (e.key === "1") openGuide();
      if (e.key === "2") openManual();
    }
    window.addEventListener("keydown", onWelcomeKey);
    return () => window.removeEventListener("keydown", onWelcomeKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showWelcome, view, guideOpen]);
  useEffect(() => {
    if (!guideOpen) return;
    function onKey(e) {
      const n = Number(e.key);
      if (Number.isNaN(n)) return;
      if (guideStep === 0 && n >= 1 && n <= 4) guidePick({ category: CATEGORIES[n - 1].name }, 1);
      else if (guideStep === 1 && n >= 1 && n <= 8) guidePick({ family: n }, 2);
      else if (guideStep === 2 && n >= 1 && n <= 3) guidePick({ urgency: ["Today", "This week", "This month"][n - 1] }, 3);
      else if (guideStep === 3 && n >= 1 && n <= 6) {
        const flag = FLAG_OPTIONS[n - 1].flag;
        setGuide((g) => ({ ...g, flags: g.flags.includes(flag) ? g.flags.filter((f) => f !== flag) : [...g.flags, flag] }));
      }
      else if (guideStep === 3 && n === 7) guidePick({ flags: [] }, 4);
      else if (guideStep === 4) { const idx = n === 0 ? 9 : n - 1; if (AREAS[idx]) guidePick({ area: AREAS[idx] }, 5); }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guideOpen, guideStep]);
  async function guideVoiceText() {
    if (dictationActiveRef.current) {
      await finishDictation();
      return;
    }
    stopListening();
    await speakUrdu("Theek hai. Teen minute tak bolte rahein. Baat mukammal ho jaye to Agla ya Bas bol dein, ya yehi button dobara daba dein.");
    if (guideOpenRef.current && guideStepRef.current === 6) startDictation();
  }
  function guideApprove() {
    const finalForm = { ...guide, text: guide.text || guideTemplate(guide) };
    setForm(finalForm);
    setGuideOpen(false);
    stopListening();
    stopVoice();
    submitRequest(null, finalForm);
    document.getElementById("request")?.scrollIntoView({ behavior: "smooth" });
  }
  function guideEdit() {
    setForm({ ...guide, text: guide.text || guideTemplate(guide) });
    setGuideOpen(false);
    stopListening();
    stopVoice();
    setTimeout(() => document.getElementById("request")?.scrollIntoView({ behavior: "smooth" }), 50);
  }

  async function adminFetch(url, options = {}) {
    return fetch(url, { ...options, credentials: "same-origin" });
  }

  async function loadAdminData() {
    const res = await adminFetch("/api/admin/state");
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Admin login required.");
    setAdminUser(data.admin);
    setStaffRequests(data.requests || []);
    setCenters(data.centers || []);
    setActivity(data.activity || []);
    return data;
  }

  async function adminLogin(e) {
    e.preventDefault();
    setAdminError("");
    try {
      const res = await adminFetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: adminEmail, password: adminPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Invalid email or password.");
      setAdminPassword("");
      await loadAdminData();
      setToast("Admin login successful.");
    } catch (error) {
      setAdminError(error.message || "Invalid email or password.");
    }
  }

  async function adminLogout() {
    await adminFetch("/api/admin/logout", { method: "POST" }).catch(() => {});
    setAdminUser(null);
    setStaffRequests([]);
    setActivity([]);
    setToast("Admin logged out.");
  }

  async function addCenter(e) {
    e.preventDefault();
    try {
      const res = await adminFetch("/api/admin/centers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(centerForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not add the center.");
      setCenters(data.centers || []);
      setCenterForm({ name: "", area: "Orangi", type: "Help Center", hours: "", total: "" });
      setToast("Center added.");
    } catch (error) {
      setToast(error.message || "Could not add the center.");
    }
  }

  async function advance(req) {
    try {
      const res = await adminFetch("/api/requests", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: req.id, expectedStatus: req.status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Tabdeeli nahi ho saki.");
      if (data.requests) setStaffRequests(data.requests);
      if (data.centers) setCenters(data.centers);
      if (data.activity) setActivity(data.activity);
      setToast(`${data.request.code} → ${data.request.status}${data.request.center && data.request.status === "Assigned" ? ` — ${data.request.center}` : ""}`);
    } catch (error) {
      setToast(error.message || "Could not update the request.");
    }
  }

  useEffect(() => {
    if (view !== "dashboard") return;
    let cancelled = false;
    (async () => {
      try {
        await loadAdminData();
      } catch {
        if (!cancelled) {
          setAdminUser(null);
          setStaffRequests([]);
        }
      }
    })();
    return () => { cancelled = true; };
  }, [view]);

  async function loadTracked() {
    setTrackError("");
    try {
      const res = await fetch("/api/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: trackCode, last4: trackLast4 }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Darkhwast nahi mili.");
      setTracked(data.request);
    } catch (error) {
      setTracked(null);
      setTrackError(error.message || "Darkhwast nahi mili.");
    }
  }

  const nav = [
    ...(initialView === "dashboard" ? [["dashboard", "Admin Dashboard", LayoutDashboard]] : []),
    ["home", "Madad Mangain", HandHeart],
    ["track", "Darkhwast Dekhein", Search],
    ["centers", "Madad Centers", Building2],
    ["research", "Masla aur Hal", BookOpenCheck],
  ];

  return (
    <div className="shell">
      <header className="topbar">
        <button className="brand" onClick={() => setView("home")}>
          <span className="logo"><HandHeart size={24} /></span>
          <span><strong>Khidmat Connect</strong><small>Karachi • Khana aur Madad</small></span>
        </button>
        <nav className="nav">
          {nav.map(([key, label, Icon]) => (
            <button key={key} className={view === key ? "active" : ""} onClick={() => setView(key)}>
              <Icon size={16} /> {label}
            </button>
          ))}
        </nav>
        <span className="live-badge"><span className="dot" /> Live Website</span>
      </header>

      {toast && <div className="toast"><BadgeCheck size={18} /> {toast}</div>}

      {view === "home" && (
        <main>
          <section className="hero">
            <div className="hero-copy">
              <p className="eyebrow"><Sparkles size={15} /> Khana aur Madad • Saylani IT CodeStorm</p>
              <h1>Madad sab se pehle <em>sahi ghar</em> tak.</h1>
              <p className="urdu-line">Bina sifarish, bina lambi line ke — har darkhwast insaf ke saath.</p>
              <p className="hero-sub">
                Ghar walay Roman Urdu mein likh kar ya AI Agent Voice se bol kar madad mangte hain.
                Gemini baat samajh kar batata hai ke madad kitni fori hai. Staff Insaf Number dekh kar jaanch karte hain, jis center mein jagah ho wahan se madad dete hain, aur ghar apne code se halat dekh sakta hai.
              </p>
              <div className="hero-actions">
                <a className="btn primary" href="#request">Madad Mangain <ArrowRight size={17} /></a>
                <button className="btn ghost" onClick={() => setView("dashboard")}>Insaf Wali Line Dekhein</button>
              </div>
              <div className="hero-stats">
                <div><strong>24.35%</strong><span>Pakistan ke gharon ko khana ki kami ka samna hai (HIES 2024–25)</span></div>
                <div><strong>29.42%</strong><span>Sindh mein ye masla bohat zyada hai</span></div>
                <div><strong>250,000</strong><span>rozana khanay Saylani Dastarkhwan se</span></div>
              </div>
            </div>
            <aside className="queue-card">
              <div className="queue-head">
                <span><ShieldCheck size={17} /> Aap ki maloomat mehfooz hai</span>
                <small>User requests website par show nahi hoti</small>
              </div>
              <div className="queue-row"><span className="rank">1</span><div className="queue-main"><strong>Darkhwast bhejein</strong><span>Roman Urdu form ya AI Agent Voice se</span></div></div>
              <div className="queue-row"><span className="rank">2</span><div className="queue-main"><strong>Staff jaanch karein</strong><span>Sirf admin dashboard mein darkhwast nazar ayegi</span></div></div>
              <div className="queue-row"><span className="rank">3</span><div className="queue-main"><strong>Code se halat dekhein</strong><span>Apna code aur mobile ke aakhri 4 number use karein</span></div></div>
              <p className="queue-note"><ShieldCheck size={15} /> Naam, mobile number aur likhi hui baat public website par show nahi hoti.</p>
            </aside>
          </section>

          <section className="steps">
            {[
              [ClipboardList, "1. Asani se mangain", "AI Agent Voice ya Manual form — dono Roman Urdu mein."],
              [Sparkles, "2. Gemini baat samjhe", "Madad ki qisam aur kitni fori hai, ye chand seconds mein samne aa jata hai."],
              [Scale, "3. Staff jaanch karein", "Insaf Number wali line, dohri darkhwast ki rok, aur center mein asal jagah."],
              [HeartHandshake, "4. Ghar halat dekhe", "Darkhwast Mil Gayi → Tasdeeq Ho Gayi → Center Mil Gaya → Madad Mil Gayi."],
            ].map(([Icon, title, text]) => (
              <article key={title}><Icon size={22} /><h3>{title}</h3><p>{text}</p></article>
            ))}
          </section>

          <section className="request-wrap" id="request">
            <form className="card form-card" onSubmit={submitRequest}>
              <div className="card-head">
                <div><h2>Madad ke liye darkhwast</h2><p>Sirf 1 minute lagega — Roman Urdu mein likhein</p></div>
              </div>

              <label>Aap ko kis cheez ki madad chahiye?</label>
              <div className="cat-grid">
                {CATEGORIES.map(({ name, icon: Icon, urdu, detail }) => (
                  <button type="button" key={name}
                    className={formState.category === name ? "cat active" : "cat"}
                    onClick={() => setForm({ ...formState, category: name })}>
                    <Icon size={22} /><strong>{urdu}</strong><small>{detail}</small>
                  </button>
                ))}
              </div>

              <div className="grid2">
                <label>Aap ka naam<input required maxLength={80} value={formState.name} onChange={(e) => setForm({ ...formState, name: e.target.value })} placeholder="Apna naam likhein" /></label>
                <label>Mobile number<input required maxLength={13} inputMode="tel" value={formState.phone} onChange={(e) => setForm({ ...formState, phone: e.target.value })} placeholder="03001234567" /></label>
                <label>Ilaqa<select value={formState.area} onChange={(e) => setForm({ ...formState, area: e.target.value })}>{AREAS.map((a) => <option key={a}>{a}</option>)}</select></label>
                <label>Ghar ke kul afraad<input type="number" min="1" max="20" value={formState.family} onChange={(e) => setForm({ ...formState, family: e.target.value })} /></label>
              </div>

              <label>Madad kab chahiye?</label>
              <div className="segment">
                {["Today", "This week", "This month"].map((u) => (
                  <button type="button" key={u} className={formState.urgency === u ? "active" : ""} onClick={() => setForm({ ...formState, urgency: u })}>
                    <Timer size={15} /> {labelOf(URGENCY_LABELS, u)}
                  </button>
                ))}
              </div>

              <label>Ghar mein kaun kaun hai? <small>(is se sahi ghar ko pehle madad dene mein asani hogi)</small></label>
              <div className="chips">
                {["Children", "Elderly", "Widow", "Illness", "Pregnancy", "Alone"].map((f) => (
                  <button type="button" key={f} className={formState.flags.includes(f) ? "chip active" : "chip"} onClick={() => toggleFlag(f)}>{labelOf(FLAG_LABELS, f)}</button>
                ))}
              </div>

              <label>Ye form kaun bhar raha hai?
                <select value={formState.submittedBy} onChange={(e) => setForm({ ...formState, submittedBy: e.target.value })}>
                  <option value="Self">Khud</option>
                  <option value="Family member">Ghar wala</option>
                  <option value="Neighbor">Parosi</option>
                  <option value="Volunteer / masjid">Razakar / Masjid</option>
                </select>
                <small>Sharm ki koi baat nahi — parosi ya razakar bhi kisi ghar ki taraf se madad mang sakta hai. Madad dene se pehle staff ghar walon ko call karte hain.</small>
              </label>

              <label>Apni baat apne alfaaz mein batayein <small>Roman Urdu bilkul theek hai — ya bol kar batayein</small>
                <textarea required maxLength={1200} rows={4} value={formState.text} onChange={(e) => setForm({ ...formState, text: e.target.value })}
                  placeholder="Ghar mein rashan khatam hai, bachay bhookay hain..." />
              </label>
              <button type="button" className="btn ghost voice-btn" onClick={startVoice} disabled={listening}>
                <Mic size={17} /> {listening ? "Sun rahe hain... boliye" : "Bol kar batayein"}
              </button>

              {formError && <p className="form-error" role="alert">{formError}</p>}
              <button className="btn primary big" disabled={busy}>
                {busy ? "Gemini parh raha hai..." : <>Madad Mangain <ArrowRight size={18} /></>}
              </button>
              <p className="privacy"><ShieldCheck size={14} /> Aap ki darkhwast public website par show nahi hoti. Sirf staff admin dashboard mein jaanch karte hain. AI sirf mashwara deta hai.</p>
            </form>

            <aside className="card ai-card">
              <div className="card-head"><div><h2><Sparkles size={20} /> AI ki Raaye</h2><p>Gemini jawab dega. Agar woh busy ho to backup system jawab dega.</p></div></div>
              {!analysis && !created && (
                <div className="empty">
                  <Languages size={40} />
                  <h3>Jaisa bolte hain, waisa likhein.</h3>
                  <p>“Dawa khatam hai” ya “rashan chahiye” — system baat samajh kar madad ki qisam aur ahmiyat batata hai, taake staff ko bohat saray messages ke bajaye ek saaf baat samajh aye.</p>
                </div>
              )}
              {analysis && (
                <div className="ai-result">
                  <div className="ai-row"><span>Madad ki qisam</span><strong>{labelOf(CATEGORY_LABELS, analysis.category)}</strong></div>
                  <div className="ai-row"><span>Ahmiyat</span><strong className={`pill ${priorityClass(analysis.priority)}`}>{labelOf(PRIORITY_LABELS, analysis.priority)}</strong></div>
                  <div className="ai-row"><span>Tajweez ki gayi madad</span><strong>{analysis.package}</strong></div>
                  <div className="ai-row"><span>AI kitna sure hai</span><strong>{analysis.confidence}%</strong></div>
                  <p className="ai-summary">{analysis.summary}</p>
                  <small>{analysis.source}</small>
                </div>
              )}
              {duplicate && (
                <div className="notice warn">
                  <TriangleAlert size={20} />
                  <div><strong>Dohri darkhwast rok di gayi</strong><p>Is number par {duplicate.code} pehle se mojood hai aur us ki halat “{labelOf(STATUS_LABELS, duplicate.status)}” hai. Ek ghar, line mein ek insaf wali jagah.</p></div>
                </div>
              )}
              {created && (
                <div className="notice success">
                  <CheckCircle2 size={22} />
                  <div>
                    <strong>Darkhwast mil gayi — {created.code}</strong>
                    <p>Insaf Number {created.score}/100 hai. Ye code sambhal kar rakhein, isi se madad ki halat dekhein ge.</p>
                    <div className="success-actions">
                      <button className="btn small" onClick={() => setView("track")}>{created.code} ki halat dekhein</button>
                      <button className="btn small" onClick={() => { navigator.clipboard?.writeText(created.code); setToast(`${created.code} copy ho gaya`); }}>Code copy karein</button>
                      <a className="btn small" target="_blank" rel="noreferrer"
                        href={`https://wa.me/?text=${encodeURIComponent(`Assalam u Alaikum, mera Khidmat Connect code ${created.code} hai. Baraye meharbani isay sambhal kar rakhein.`)}`}>
                        WhatsApp par code bhejein
                      </a>
                    </div>
                  </div>
                </div>
              )}
            </aside>
          </section>
        </main>
      )}

      {view === "track" && (
        <main className="page">
          <h1 className="page-title">Apni madad ki halat dekhein</h1>
          <p className="page-sub">Apna code aur mobile number ke aakhri 4 number likhein. Is se koi aur aap ki halat nahi dekh sakta.</p>
          <div className="card track-card">
            <div className="track-search">
              <Search size={19} />
              <input value={trackCode} onChange={(e) => setTrackCode(e.target.value.toUpperCase())} placeholder="KH-1001" aria-label="Darkhwast code" />
              <input value={trackLast4} onChange={(e) => setTrackLast4(e.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="Aakhri 4 number" inputMode="numeric" aria-label="Mobile ke aakhri 4 number" />
              <button type="button" className="btn primary small" onClick={loadTracked}>Halat Dekhein</button>
            </div>
            {trackError && <p className="form-error" role="alert">{trackError}</p>}
            {tracked ? (
              <>
                <div className="track-head">
                  <div><strong>{tracked.code}</strong><span>{labelOf(CATEGORY_LABELS, tracked.category)} • {tracked.area}</span></div>
                  <span className={`pill ${priorityClass(tracked.priority)}`}>{labelOf(PRIORITY_LABELS, tracked.priority)} • Insaf Number {tracked.score}</span>
                </div>
                <div className="timeline">
                  {STATUSES.map((s, i) => {
                    const done = i <= STATUSES.indexOf(tracked.status);
                    return (
                      <div key={s} className={done ? "step done" : "step"}>
                        {done ? <CheckCircle2 size={24} /> : <Circle size={24} />}
                        <strong>{labelOf(STATUS_LABELS, s)}</strong>
                        <small>{s === "Assigned" && tracked.center ? tracked.center : s === "Received" ? "Darkhwast insaf wali line mein hai" : s === "Verified" ? "Staff ne zarurat check kar li" : s === "Delivered" ? "Madad ghar tak pohanch gayi" : "Intezar hai"}</small>
                      </div>
                    );
                  })}
                </div>
                <p className="track-pack"><Package size={16} /> {tracked.pack}{tracked.center ? ` • ${tracked.center}` : ""}</p>
              </>
            ) : <p className="empty-text">Darkhwast bhejne ke baad jo code mila tha, woh aur mobile ke aakhri 4 number likh kar “Halat Dekhein” dabayein.</p>}
          </div>
        </main>
      )}

      {view === "dashboard" && (
        <main className="page">
          <div className="page-head">
            <div><h1 className="page-title">Admin Dashboard</h1><p className="page-sub">Verify requests, assign centers, and track delivery. User requests are never shown on the public website.</p></div>
            {adminUser && <button className="btn ghost" onClick={adminLogout}>Logout ({adminUser.email})</button>}
          </div>
          {!adminUser && (
            <form className="card form-card" onSubmit={adminLogin} style={{ maxWidth: 520, margin: "0 auto 24px" }}>
              <div className="card-head"><div><h2>Admin Login</h2><p>Use the admin account created in Supabase Authentication.</p></div></div>
              <label>Admin email<input required type="email" autoComplete="username" value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} placeholder="admin@example.com" /></label>
              <label>Admin password<input required type="password" autoComplete="current-password" value={adminPassword} onChange={(e) => setAdminPassword(e.target.value)} placeholder="Enter password" /></label>
              {adminError && <p className="form-error" role="alert">{adminError}</p>}
              <button className="btn primary big">Login</button>
              <p className="privacy"><ShieldCheck size={14} /> The password is checked by Supabase Auth. It is never stored in this code.</p>
            </form>
          )}
          {adminUser && <>
          <section className="stat-grid">
            {[
              [ClipboardList, stats.total, "Total Requests"],
              [TriangleAlert, stats.high, "Urgent Requests"],
              [Clock3, stats.waiting, "Waiting for Verification"],
              [CheckCircle2, stats.delivered, "Delivered"],
              [Warehouse, stats.capacity, "Center Capacity Left"],
            ].map(([Icon, value, label]) => (
              <article className="stat" key={label}><Icon size={21} /><strong>{value}</strong><span>{label}</span></article>
            ))}
          </section>

          <section className="analytics-grid">
            <article className="card analytics-card">
              <h3>Requests by Category</h3>
              {analytics.byCategory.map((row) => (
                <div className="chart-row" key={row.label}>
                  <span>{row.label}</span>
                  <div className="chart-bar"><i style={{ width: `${Math.max(6, (row.value / Math.max(1, dashboardRequests.length)) * 100)}%` }} /></div>
                  <strong>{row.value}</strong>
                </div>
              ))}
            </article>
            <article className="card analytics-card">
              <h3>Requests by Status</h3>
              {analytics.byStatus.map((row) => (
                <div className="chart-row" key={row.label}>
                  <span>{row.label}</span>
                  <div className="chart-bar amber"><i style={{ width: `${Math.max(6, (row.value / Math.max(1, dashboardRequests.length)) * 100)}%` }} /></div>
                  <strong>{row.value}</strong>
                </div>
              ))}
            </article>
            <article className="card analytics-card">
              <h3>Recent Activity</h3>
              <ul className="activity-list">
                {(activity.length ? activity : [{ id: 0, text: "No activity yet.", at: "" }]).slice(0, 5).map((item) => (
                  <li key={item.id}><span>{item.text}</span><small>{item.at}</small></li>
                ))}
              </ul>
            </article>
          </section>

          <form className="card form-card" onSubmit={addCenter} style={{ marginBottom: 18 }}>
            <div className="card-head"><div><h2>Add Help Center</h2><p>Add only real centers. There is no sample data.</p></div></div>
            <div className="grid2">
              <label>Center name<input required value={centerForm.name} onChange={(e) => setCenterForm({ ...centerForm, name: e.target.value })} placeholder="Center name" /></label>
              <label>Area<select value={centerForm.area} onChange={(e) => setCenterForm({ ...centerForm, area: e.target.value })}>{AREAS.map((a) => <option key={a}>{a}</option>)}</select></label>
              <label>Type<input value={centerForm.type} onChange={(e) => setCenterForm({ ...centerForm, type: e.target.value })} placeholder="Food, Ration, Medicine" /></label>
              <label>Hours<input value={centerForm.hours} onChange={(e) => setCenterForm({ ...centerForm, hours: e.target.value })} placeholder="9 AM - 5 PM" /></label>
              <label>Total capacity<input required type="number" min="0" value={centerForm.total} onChange={(e) => setCenterForm({ ...centerForm, total: e.target.value })} placeholder="100" /></label>
            </div>
            <button className="btn primary">Add Center</button>
          </form>

          <div className="filters card">
            <span><Filter size={16} /> Search</span>
            <input placeholder="Search name, code, area, or phone" value={query} onChange={(e) => setQuery(e.target.value)} />
            <select value={fCategory} onChange={(e) => setFCategory(e.target.value)} aria-label="Filter by category">
              <option value="All">All Categories</option>{CATEGORIES.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
            </select>
            <select value={fStatus} onChange={(e) => setFStatus(e.target.value)} aria-label="Filter by status">
              <option value="All">All Statuses</option>{STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>

          <section className="request-list">
            {filtered.map((r) => (
              <article className="request-row card" key={r.id}>
                <span className={`score big ${priorityClass(r.priority)}`} title="Fairness Score">{r.score}</span>
                <div className="request-main">
                  <div className="request-top">
                    <strong>{r.name}</strong><span className="code">{r.code}</span>
                    <span className={`pill ${priorityClass(r.priority)}`}>{r.priority} Priority</span>
                    <span className="pill status">{r.status}</span>
                  </div>
                  <p><strong>AI Summary:</strong> {r.summary}</p>
                  <p><strong>Original Request:</strong> {r.text}</p>
                  <p><strong>Suggested Help:</strong> {r.pack}</p>
                  <small>
                    <MapPin size={13} /> {r.area} • <Users size={13} /> {r.family} family members • <Phone size={13} /> {r.phone}
                    {r.center ? ` • ${r.center}` : ""} • waiting {r.waiting} day(s){r.submittedBy && r.submittedBy !== "Self" ? ` • Submitted by: ${r.submittedBy}` : ""}
                  </small>
                  <div className="flag-row">{r.flags.map((f) => <span key={f}>{f}</span>)}</div>
                  {r.status === "Received" && (
                    <div className="verify-checks">
                      <strong>Before verification, complete all 3 checks:</strong>
                      {["Called the family on their mobile number", "Confirmed area and family size", "Checked duplicate and previous help history"].map((label, i) => (
                        <label key={label}>
                          <input type="checkbox" checked={Boolean(verifyChecks[r.id]?.[i])}
                            onChange={(e) => setVerifyChecks((v) => ({ ...v, [r.id]: { ...v[r.id], [i]: e.target.checked } }))} />
                          {label}
                        </label>
                      ))}
                    </div>
                  )}
                </div>
                {r.status !== "Delivered" && (
                  <button className="btn primary small" onClick={() => advance(r)}
                    disabled={r.status === "Received" && ![0, 1, 2].every((i) => verifyChecks[r.id]?.[i])}
                    title={r.status === "Received" ? "Complete the 3 checks first" : ""}>
                    {r.status === "Received" ? "Verify Request" : r.status === "Verified" ? "Assign Center" : "Mark Delivered"}
                  </button>
                )}
              </article>
            ))}
            {!staffRequests.length && <p className="empty-text">No requests yet. New public requests will appear here after admin login.</p>}
            {staffRequests.length > 0 && !filtered.length && <p className="empty-text">No requests match this search.</p>}
          </section>
          </>}
        </main>
      )}

      {view === "centers" && (
        <main className="page">
          <h1 className="page-title">Madad Centers</h1>
          <p className="page-sub">Madad wahi dein jahan asal mein jagah ho — koi ghar khaali center tak safar na kare.</p>
          <section className="center-grid">
            {!centers.length && <p className="empty-text">Abhi koi center add nahi hua. Staff admin dashboard se asal center add karein ge.</p>}
            {centers.map((c) => {
              const pct = c.total > 0 ? Math.round((c.left / c.total) * 100) : 0;
              return (
                <article className="card center-card" key={c.id}>
                  <div className="center-top"><span className="center-icon"><Building2 size={21} /></span>
                    <span className={pct < 15 ? "pill high" : pct < 35 ? "pill medium" : "pill low"}>{c.left} jagah baqi</span></div>
                  <h3>{c.name}</h3>
                  <p><MapPin size={14} /> {c.area} • {c.type}</p>
                  <p><Clock3 size={14} /> {c.hours}</p>
                  <div className="bar"><span style={{ width: `${pct}%` }} /></div>
                  <small>Aaj {c.total} mein se {c.left} jagah baqi hain ({pct}%)</small>
                  <a className="directions" target="_blank" rel="noreferrer"
                    href={`https://www.google.com/maps/search/${encodeURIComponent(`${c.name} ${c.area} Karachi`)}`}>
                    <MapPin size={14} /> Rasta dekhein
                  </a>
                </article>
              );
            })}
          </section>
        </main>
      )}

      {view === "research" && (
        <main className="page">
          <h1 className="page-title">5 maslay, 5 hal</h1>
          <p className="page-sub">
            HIES 2024–25 ke mutabiq Pakistan ke 24.35% gharon ko khana ki kami ka samna hai, aur Sindh mein ye sharah 29.42% hai.
            Saylani pehle hi rozana taqreeban 250,000 khanay deta hai. Kami sirf khana ki nahi — asal zarurat ye hai ke madad insaf se aur saaf tareeqay se sahi ghar tak pohanchay.
          </p>
          <section className="problem-grid">
            {PROBLEMS.map(({ icon: Icon, title, problem, solution, feature }) => (
              <article className="card problem-card" key={title}>
                <span className="center-icon"><Icon size={22} /></span>
                <h3>{title}</h3>
                <p><strong>Masla:</strong> {problem}</p>
                <p><strong>Hal:</strong> {solution}</p>
                <span className="feature-tag">{feature}</span>
              </article>
            ))}
            <article className="card problem-card impact">
              <span className="center-icon"><HeartHandshake size={22} /></span>
              <h3>Ye project kyun kamyab ho sakta hai</h3>
              <p>Ye Saylani ke bawarchi khanon ki jagah nahi leta. Ye har rashan bag ko zyada insaf ke saath deta hai: saaf nazar aane wali line, dohri darkhwast ki rok, Roman Urdu aur AI Agent Voice se izzat wali asani, center mein baqi jagah, aur har ghar ke liye apna code.</p>
              <p><strong>Aagay ye add kar sakte hain:</strong> WhatsApp/SMS se darkhwast, CNIC se ghar ki pehchan, razakaron ke delivery rastay, aur madad dene walon ke liye report.</p>
              <span className="feature-tag">AI mashwara deta hai • Faisla insaan karta hai</span>
            </article>
          </section>
          <p className="sources">
            Hawalay: HIES 2024–25 ki khana ki kami wali report (Pakistan 24.35%, Sindh 29.42%, shehri ilaqay 20.58%);
            Saylani Welfare ke awami asar ke adaad (rozana 250,000 khanay, Karachi mein 80 se zyada centers, saal mein 15 lakh zindagiyan);
            Pakistan mein madad ka sahi ghar tak na pohanchna bhi ek bara masla hai. User darkhwastein public website par show nahi hoti.
          </p>
        </main>
      )}


      {showWelcome && view === "home" && (
        <div className="guide-backdrop" role="dialog" aria-modal="true" aria-label="Madad mangne ka tareeqa chunein">
          <div className="guide-card welcome-card">
            <div className="voice-orb welcome-orb"><HandHeart size={32} /></div>
            <h2>Madad ka tareeqa chunein</h2>
            <p>Ek option chunein. Dono tareeqon mein website Roman Urdu mein hogi.</p>
            <div className="welcome-options">
              <button className="welcome-option welcome-option-primary" onClick={openGuide}>
                <span className="guide-num">1</span>
                <span className="welcome-option-copy">
                  <strong>AI Agent Voice</strong>
                  <small>Agent pehle salam karega, phir Urdu mein sawal poochega. Aap bol kar, option par click karke, ya number daba kar jawab dein.</small>
                </span>
                <Mic size={24} />
              </button>
              <button className="welcome-option" onClick={openManual}>
                <span className="guide-num">2</span>
                <span className="welcome-option-copy">
                  <strong>Manual</strong>
                  <small>Sirf salam ki awaaz ayegi, agent sawal nahi poochega. Phir aap khud Roman Urdu form bhar kar darkhwast bhejein.</small>
                </span>
                <ClipboardList size={24} />
              </button>
            </div>
            <small className="welcome-note">Keyboard par 1 ya 2 bhi daba sakte hain.</small>
          </div>
        </div>
      )}

      {!guideOpen && (
        <button className="voice-fab" onClick={openGuide} aria-label="AI Agent Voice shuru karein">
          <Mic size={20} /> AI Agent Voice
        </button>
      )}

      {guideOpen && guide && (
        <div className="guide-backdrop" role="dialog" aria-modal="true" aria-label="AI Agent Voice">
          <div className="guide-card">
            <button className="guide-close" onClick={() => { setGuideOpen(false); stopListening(); stopVoice(); }} aria-label="Band karein"><X size={18} /></button>
            <div className="voice-orb small"><Volume2 size={24} /></div>
            <div className="guide-progress"><span style={{ width: `${((guideStep + 1) / 8) * 100}%` }} /></div>
            <p className="guide-question" key={guideStep}>{GUIDE_QUESTIONS[guideStep]}</p>
            <button
              type="button"
              className={`voice-status ${listening ? "listening" : ""}`}
              onClick={() => dictationActive ? finishDictation() : startGuideListening(guideStep, voiceStageRef.current)}
              aria-live="polite"
            >
              <Mic size={16} />
              <span>{voiceStatus || "Bol kar jawab dein"}</span>
            </button>
            {lastHeard && <small className="last-heard">Aap ki awaaz: {lastHeard}</small>}

            {guideStep === 0 && (
              <div className="guide-options">
                {CATEGORIES.map((c, i) => (
                  <button key={c.name} className="guide-option" style={{ animationDelay: `${i * 0.12}s` }} onClick={() => guidePick({ category: c.name }, 1)}>
                    <span className="guide-num">{i + 1}</span> {c.urdu} <small>{c.detail}</small>
                  </button>
                ))}
              </div>
            )}
            {guideStep === 1 && (
              <div className="guide-options grid">
                {[1,2,3,4,5,6,7,8].map((n, i) => (
                  <button key={n} className="guide-option" style={{ animationDelay: `${i * 0.08}s` }} onClick={() => guidePick({ family: n }, 2)}>
                    <span className="guide-num">{n}</span> {n === 8 ? "8 ya zyada" : `${n} afraad`}
                  </button>
                ))}
              </div>
            )}
            {guideStep === 2 && (
              <div className="guide-options">
                {[["Today","Aaj hi"],["This week","Is haftay"],["This month","Is maheenay"]].map(([value,label], i) => (
                  <button key={value} className="guide-option" style={{ animationDelay: `${i * 0.12}s` }} onClick={() => guidePick({ urgency: value }, 3)}>
                    <span className="guide-num">{i + 1}</span> {label}
                  </button>
                ))}
              </div>
            )}
            {guideStep === 3 && (
              <>
                <div className="guide-options grid">
                  {FLAG_OPTIONS.map(({ flag, detail }, i) => {
                    const selected = guide.flags.includes(flag);
                    return (
                      <button key={flag} className={`guide-option ${selected ? "selected" : ""}`} style={{ animationDelay: `${i * 0.08}s` }}
                        onClick={() => setGuide((g) => ({ ...g, flags: g.flags.includes(flag) ? g.flags.filter((f) => f !== flag) : [...g.flags, flag] }))}>
                        <span className="guide-num">{i + 1}</span>
                        <span className="guide-option-copy">
                          <strong>{labelOf(FLAG_LABELS, flag)}</strong>
                          <small>{detail}</small>
                          {selected && <small className="guide-selected-label">Chuna gaya</small>}
                        </span>
                        {selected ? <CheckCircle2 size={21} /> : <Circle size={21} />}
                      </button>
                    );
                  })}
                </div>
                <button className="guide-option guide-none-option" onClick={() => guidePick({ flags: [] }, 4)}>
                  <span className="guide-num">7</span>
                  <span className="guide-option-copy">
                    <strong>Koi nahi</strong>
                    <small>In mein se koi baat ghar par laagu nahi hoti</small>
                  </span>
                </button>
                <button className="btn primary big" onClick={() => { stopListening(); setGuideStep(4); }}>Agla <ArrowRight size={17} /></button>
              </>
            )}
            {guideStep === 4 && (
              <div className="guide-options grid">
                {AREAS.map((area, i) => (
                  <button key={area} className="guide-option" style={{ animationDelay: `${i * 0.06}s` }} onClick={() => guidePick({ area }, 5)}>
                    <span className="guide-num">{i === 9 ? 0 : i + 1}</span> {area}
                  </button>
                ))}
              </div>
            )}
            {guideStep === 5 && (
              <div className="guide-fields">
                <label>Naam<input maxLength={80} value={guide.name} onChange={(e) => setGuide({ ...guide, name: e.target.value })} placeholder="Apna naam" /></label>
                <button type="button" className="btn ghost guide-voice-button" onClick={() => askThenListen("Apna naam bol dein.", 5, "name")}>
                  <Mic size={16} /> Naam bol kar likhein
                </button>
                <label>Mobile number<input maxLength={13} inputMode="numeric" value={guide.phone} onChange={(e) => setGuide({ ...guide, phone: e.target.value })} placeholder="03001234567" /></label>
                <button type="button" className="btn ghost guide-voice-button" onClick={() => askThenListen("Apna mobile number ahista ahista ek ek number karke bol dein.", 5, "phone")}>
                  <Mic size={16} /> Mobile number bol kar likhein
                </button>
                <button className="btn primary big" disabled={!guide.name.trim() || !isValidPakistaniMobile(guide.phone)}
                  onClick={() => { stopListening(); if (!guide.text) setGuide((g) => ({ ...g, text: guideTemplate(g) })); setGuideStep(6); }}>
                  Agla <ArrowRight size={17} />
                </button>
              </div>
            )}
            {guideStep === 6 && (
              <div className="guide-fields">
                <textarea
                  maxLength={1200}
                  rows={4}
                  value={guide.text}
                  onChange={(e) => setGuide({ ...guide, text: e.target.value })}
                  placeholder={dictationActive ? "Bolte rahein, aap ki baat yahan likhi jayegi..." : "Aap ki darkhwast"}
                />
                {dictationActive && (
                  <div className="dictation-timer" aria-live="polite">
                    <span className="dictation-dot" />
                    Bolte rahein — band honay mein {formatDictationTime(dictationSecondsLeft)} baqi
                  </div>
                )}
                <div className="guide-actions">
                  <button className={`btn ${dictationActive ? "dictation-stop" : "ghost"}`} onClick={guideVoiceText}>
                    <Mic size={16} /> {dictationActive ? `Band karein • ${formatDictationTime(dictationSecondsLeft)}` : "Bol kar badlein"}
                  </button>
                  <button
                    className="btn ghost"
                    disabled={dictationActive}
                    onClick={() => askThenListen(`Aap ki darkhwast ye hai. ${guide.text} Agar theek hai to Agla bol dein. Dobara sunna ho to Sunain bol dein. Badalna ho to Badlein bol dein.`, 6, "command")}
                  >
                    <Volume2 size={16} /> Sunain
                  </button>
                  <button className="btn primary" onClick={() => { if (dictationActive) finishDictation({ proceed: true }); else { stopListening(); setGuideStep(7); } }}>
                    Agla <ArrowRight size={16} />
                  </button>
                </div>
              </div>
            )}
            {guideStep === 7 && (
              <div className="guide-fields">
                <div className="guide-summary">
                  <p><strong>{guide.name}</strong> • {guide.area} • {guide.family} afraad</p>
                  <p>{labelOf(CATEGORY_LABELS, guide.category)} • {labelOf(URGENCY_LABELS, guide.urgency)}{guide.flags.length ? ` • ${guide.flags.map((f) => labelOf(FLAG_LABELS, f)).join(", ")}` : ""}</p>
                  <p>{guide.text}</p>
                </div>
                <div className="guide-actions">
                  <button className="btn ghost" onClick={() => askThenListen(`${guide.name}, ${guide.area}, ${guide.family} afraad. ${guide.text}`, 7, null)}><Volume2 size={16} /> Sunain</button>
                  <button className="btn ghost" onClick={guideEdit}>Form mein edit karein</button>
                  <button className="btn primary" onClick={guideApprove} disabled={busy}>{busy ? "Bhej rahe hain..." : "Manzoor karke bhejein"}</button>
                </div>
              </div>
            )}
            {guideStep > 0 && guideStep < 7 && (
              <button className="guide-back" onClick={() => setGuideStep(guideStep - 1)}>← Peeche</button>
            )}
          </div>
        </div>
      )}

      <footer>
        <span><HandHeart size={16} /> Khidmat Connect — CodeStorm Karachi</span>
        <span>Next.js • React • Gemini AI ki Raaye • Insaf Score system</span>
        <span>AI mashwara deta hai. Faisla insaan karta hai. Madad sab se pehle sahi ghar tak.</span>
        {view !== "dashboard" && (
          <a className="staff-entry" href="/khidmat-staff-18siis6aad183wuhjlmr7i8i" aria-label="Staff login">
            <Lock size={12} /> Staff
          </a>
        )}
      </footer>
    </div>
  );
}
