/**
 * Voice-command parsing for the guided Urdu assistant.
 * Speech recognition may return Urdu script, Roman Urdu, digits, or a mix.
 * These helpers normalize all of those into the same simple commands so a
 * family can complete the whole flow by speaking, without touch or clicks.
 */

const URDU_WORDS = {
  "ایک": "ek", "دو": "do", "تین": "teen", "چار": "chaar", "پانچ": "paanch",
  "چھ": "chhe", "سات": "saat", "آٹھ": "aath", "نو": "nau", "دس": "das",
  "گیارہ": "gyarah", "بارہ": "barah", "تیرہ": "terah", "چودہ": "chaudah",
  "پندرہ": "pandrah", "سولہ": "solah", "سترہ": "satrah", "اٹھارہ": "atharah",
  "انیس": "unnees", "بیس": "bees", "صفر": "sifar",
  "اگلا": "agla", "اگلے": "agla", "پیچھے": "peeche", "واپس": "wapas",
  "بند": "band", "دوبارہ": "dobara", "سنائیں": "sunain", "سناؤ": "sunao",
  "سنا": "suna", "منظور": "manzoor", "بھیج": "bhej", "بھیجیں": "bhej",
  "بدل": "badal", "بدلیں": "badlein", "نام": "naam", "نمبر": "number",
  "موبائل": "mobile", "بس": "bas",
  "کھانا": "khana", "راشن": "rashan", "دوا": "dawa", "صحت": "sehat",
  "بچے": "bachay", "بچوں": "bachay", "بزرگ": "buzurg", "بیوہ": "bewa",
  "بیماری": "bimari", "بیمار": "bimar", "حاملہ": "hamla", "اکیلا": "akela",
  "اکیلی": "akeli", "کوئی": "koi", "نہیں": "nahi", "آج": "aaj",
  "ہفتے": "haftay", "ہفتہ": "hafta", "مہینے": "maheenay", "مہینہ": "maheena",
  "اور": "aur", "مدد": "madad", "ٹھیک": "theek", "ہے": "hai", "ہیں": "hain",
  "اورنگی": "orangi", "ناظم": "nazim", "آباد": "abad", "نارتھ": "north",
  "گلشن": "gulshan", "اقبال": "iqbal", "کورنگی": "korangi", "لیاری": "lyari",
  "ملیر": "malir", "گلستان": "gulistan", "جوہر": "johar", "صدر": "saddar",
  "بلدیہ": "baldia",
};

const NUMBER_WORDS = {
  sifar: 0, zero: 0, ek: 1, aek: 1, one: 1, do: 2, dow: 2, two: 2,
  teen: 3, tin: 3, three: 3, chaar: 4, char: 4, four: 4,
  paanch: 5, panch: 5, five: 5, chhe: 6, chay: 6, che: 6, six: 6,
  saat: 7, sath: 7, seven: 7, aath: 8, ath: 8, eight: 8,
  nau: 9, no: 9, nine: 9, das: 10, dus: 10, ten: 10, gyarah: 11, eleven: 11,
  barah: 12, twelve: 12, terah: 13, thirteen: 13, chaudah: 14, fourteen: 14,
  pandrah: 15, fifteen: 15, solah: 16, sixteen: 16, satrah: 17, seventeen: 17,
  atharah: 18, eighteen: 18, unnees: 19, nineteen: 19, bees: 20, twenty: 20,
};

export function normalizeVoiceText(text = "") {
  let normalized = String(text)
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .toLowerCase();
  const urduWords = Object.entries(URDU_WORDS).sort((a, b) => b[0].length - a[0].length);
  for (const [urdu, roman] of urduWords) {
    normalized = normalized.split(urdu).join(` ${roman} `);
  }
  return normalized
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function hasVoicePhrase(text, phrase) {
  const normalized = ` ${normalizeVoiceText(text)} `;
  return normalized.includes(` ${normalizeVoiceText(phrase)} `);
}

export function parseSpokenNumber(text, min = 1, max = 20) {
  const normalized = normalizeVoiceText(text);
  const digitMatch = normalized.match(/\b\d{1,2}\b/);
  if (digitMatch) {
    const value = Number(digitMatch[0]);
    if (value >= min && value <= max) return value;
  }
  for (const token of normalized.split(" ")) {
    const value = NUMBER_WORDS[token];
    if (value !== undefined && value >= min && value <= max) return value;
  }
  return null;
}

export function parseSpokenPhone(text = "") {
  const normalized = normalizeVoiceText(text);
  let digits = "";
  for (const token of normalized.split(" ")) {
    if (/^\d+$/.test(token)) digits += token;
    else if (NUMBER_WORDS[token] !== undefined && NUMBER_WORDS[token] <= 9) {
      digits += String(NUMBER_WORDS[token]);
    }
  }
  if (digits.startsWith("92") && digits.length === 12) digits = `0${digits.slice(2)}`;
  if (digits.length === 10 && digits.startsWith("3")) digits = `0${digits}`;
  return digits;
}

export function cleanSpokenName(text = "") {
  let name = String(text).trim().replace(/[.!?،۔]+$/g, "");
  const prefixes = [
    /^mera naam\s+/i, /^meri naam\s+/i, /^naam\s+/i, /^main\s+/i,
    /^mein\s+/i, /^میرا نام\s+/, /^نام\s+/, /^میں\s+/,
  ];
  for (const prefix of prefixes) name = name.replace(prefix, "");
  name = name.replace(/\s+(hai|hun|hoon|ہے|ہوں)$/i, "").trim();
  if (/^[a-z\s'-]+$/i.test(name)) {
    name = name.replace(/\b\w/g, (letter) => letter.toUpperCase());
  }
  return name.slice(0, 60);
}

export function parseVoiceCategory(text = "") {
  const normalized = normalizeVoiceText(text);
  if (/\b(khana|rashan|rashun|ration|food|atta|chawal)\b/.test(normalized)) return "Food / Ration";
  if (/\b(dawa|dawai|dawaiyan|medicine|insulin|goli)\b/.test(normalized)) return "Medicine";
  if (/\b(sehat|sahat|health|doctor|checkup|hospital|ilaaj|ilaj)\b/.test(normalized)) return "Health";
  if (/\b(aur madad|doosri|dusri|other)\b/.test(normalized)) return "Other";
  const number = parseSpokenNumber(normalized, 1, 4);
  return ["Food / Ration", "Medicine", "Health", "Other"][number - 1] || null;
}

export function parseVoiceUrgency(text = "") {
  const normalized = normalizeVoiceText(text);
  if (/\b(aaj|aj|today|foran|abhi)\b/.test(normalized)) return "Today";
  if (/\b(haftay|hafte|hafta|week)\b/.test(normalized)) return "This week";
  if (/\b(maheenay|maheene|maheena|mahina|month)\b/.test(normalized)) return "This month";
  const number = parseSpokenNumber(normalized, 1, 3);
  return ["Today", "This week", "This month"][number - 1] || null;
}

export function parseVoiceArea(text = "", areas = []) {
  const normalized = normalizeVoiceText(text);
  const aliases = [
    ["Orangi", ["orangi town", "orangi"]],
    ["North Nazimabad", ["north nazimabad", "north nazim abad", "north"]],
    ["Nazimabad", ["nazimabad", "nazim abad"]],
    ["Gulshan-e-Iqbal", ["gulshan e iqbal", "gulshan iqbal", "gulshan"]],
    ["Korangi", ["korangi town", "korangi"]],
    ["Lyari", ["lyari town", "lyari"]],
    ["Malir", ["malir cantt", "malir"]],
    ["Gulistan-e-Johar", ["gulistan e johar", "gulistan johar", "johar"]],
    ["Saddar", ["saddar town", "saddar"]],
    ["Baldia", ["baldia town", "baldia"]],
  ];
  for (const [area, words] of aliases) {
    if (areas.includes(area) && words.some((word) => hasVoicePhrase(normalized, word))) return area;
  }
  const number = parseSpokenNumber(normalized, 0, 10);
  if (number === 0) return areas[9] || null;
  if (number >= 1 && number <= 10) return areas[number - 1] || null;
  return null;
}

const ROMAN_TO_URDU_SCRIPT = {
  assalam: "اَلسَّلَامُ", alaikum: "عَلَيْكُمْ", khidmat: "خِدْمَت", connect: "کَنِیکٹ",
  khush: "خوش", amdeed: "آمدید", dawa: "دوا", khatam: "ختم", ho: "ہو",
  gayi: "گئی", gaya: "گیا", hai: "ہے", hain: "ہیں", ke: "کے", ki: "کی",
  ka: "کا", ko: "کو", liye: "لیے", madad: "مدد", chahiye: "چاہیے",
  hum: "ہم", kul: "کل", afraad: "افراد", north: "نارتھ", nazimabad: "ناظم آباد",
  orangi: "اورنگی", korangi: "کورنگی", lyari: "لیاری", malir: "ملیر",
  gulshan: "گلشن", iqbal: "اقبال", gulistan: "گلستان", johar: "جوہر",
  saddar: "صدر", baldia: "بلدیہ", mein: "میں", rehte: "رہتے", ghar: "گھر",
  hamla: "حاملہ", khatoon: "خاتون", bimari: "بیماری", bimar: "بیمار",
  bachay: "بچے", buzurg: "بزرگ", bewa: "بیوہ", akela: "اکیلا", akeli: "اکیلی",
  is: "اس", haftay: "ہفتے", maheenay: "مہینے", aaj: "آج", hi: "ہی",
  rashan: "راشن", khana: "کھانا", banane: "بنانے", mushkil: "مشکل",
  sehat: "صحت", masla: "مسئلہ", checkup: "چیک اپ", aur: "اور", ilaaj: "علاج",
  tafseel: "تفصیل", staff: "اسٹاف", call: "کال", par: "پر", bata: "بتا",
  dunga: "دوں گا", dungi: "دوں گی", mera: "میرا", mere: "میرے", naam: "نام",
  shukriya: "شکریہ", number: "نمبر", mobile: "موبائل", darkhwast: "درخواست",
  theek: "ٹھیک", agla: "اگلا", sunain: "سنائیں", manzoor: "منظور", bhej: "بھیج",
  dein: "دیں", badlein: "بدلیں", aap: "آپ", ye: "یہ", agar: "اگر",
  sunna: "سننا", dobara: "دوبارہ", bol: "بول", dein_: "دیں",
  sifar: "صفر", ek: "ایک", do: "دو", teen: "تین", chaar: "چار",
  ab: "اب", apna: "اپنا", apni: "اپنی", ahista: "آہستہ", karke: "کر کے",
  minute: "منٹ", tak: "تک", bolte: "بولتے", rahein: "رہیں", baat: "بات",
  mukammal: "مکمل", jaye: "جائے", ya: "یا", bas: "بس", yehi: "یہی",
  button: "بٹن", daba: "دبا", wala: "والا", wali: "والی", se: "سے",
  neeche: "نیچے", likh: "لکھ", bhi: "بھی", sakte: "سکتے", chahein: "چاہیں",
  pehle: "پہلے", phir: "پھر", poochungi: "پوچھوں گی", suna: "سنا",
  rahi: "رہی", karachi: "کراچی", ilaqay: "علاقے", ilaqa: "علاقہ",
  kis: "کس", rehte: "رہتے", naam: "نام", zarurat: "ضرورت", koi: "کوئی",
  nahi: "نہیں", sharm: "شرم", pehle_: "پہلے", batayein: "بتائیں",
  cheez: "چیز", sirf: "صرف", masalan: "مثلاً", kab: "کب", halat: "حالت",
  jo: "جو", sahi: "صحیح", woh: "وہ", zyada: "زیادہ", in: "ان",
  to: "تو", jab: "جب", aakhri: "آخری", dafa: "دفعہ", dekh: "دیکھ",
  lein: "لیں", sab: "سب", badalna: "بدلنا", badlein_: "بدلیں", meri: "میری",
  ammi: "امی", abbu: "ابو", bacha: "بچہ", bachi: "بچی", ghar: "گھر",
  paisay: "پیسے", paisa: "پیسہ", kaam: "کام", nokri: "نوکری", kiraya: "کرایہ",
  bijli: "بجلی", paani: "پانی", khana_: "کھانا", bhook: "بھوک", bhookay: "بھوکے",
  kal: "کل", parson: "پرسوں", subah: "صبح", shaam: "شام", raat: "رات",
  din: "دن", haftay_: "ہفتے", maheena: "مہینہ", saal: "سال", umar: "عمر",
  beta: "بیٹا", beti: "بیٹی", shohar: "شوہر", biwi: "بیوی", walid: "والد",
  walida: "والدہ", bhai: "بھائی", behen: "بہن", dost: "دوست", parosi: "پڑوسی",
  masjid: "مسجد", razakar: "رضا کار", hospital: "ہسپتال", doctor: "ڈاکٹر",
  ilaaj_: "علاج", operation: "آپریشن", khoon: "خون", test: "ٹیسٹ", report: "رپورٹ",
  madad_: "مدد", darkhwast_: "درخواست", code: "کوڈ", center: "سینٹر",
  mil: "مل", milegi: "ملے گی", milega: "ملے گا", gaya_: "گیا", gayi_: "گئی",
  raha: "رہا", rahe: "رہے", kar: "کر", karein: "کریں", karna: "کرنا",
  hoga: "ہو گا", hogi: "ہو گی", hain_: "ہیں", tha: "تھا", thi: "تھی",
  bohat: "بہت", boht: "بہت", zyada_: "زیادہ", kam: "کم", thoda: "تھوڑا",
  kuch: "کچھ", sab_: "سب", har: "ہر", kisi: "کسی", koi_: "کوئی",
  wajah: "وجہ", isliye: "اس لیے", lekin: "لیکن", magar: "مگر", kyunke: "کیونکہ",
  agar_: "اگر", jab_: "جب", phir_: "پھر", ab_: "اب", pehle__: "پہلے",
  paanch: "پانچ", chhe: "چھ", saat: "سات", aath: "آٹھ", nau: "نو", das: "دس",
};

export function romanUrduToUrduScript(text = "") {
  const digitWords = ["صفر", "ایک", "دو", "تین", "چار", "پانچ", "چھ", "سات", "آٹھ", "نو"];
  return String(text).replace(/[A-Za-z]+|\d/g, (token) => {
    if (/^\d$/.test(token)) return digitWords[Number(token)];
    return ROMAN_TO_URDU_SCRIPT[token.toLowerCase()] || token;
  });
}

export function parseVoiceFlags(text = "") {
  const normalized = normalizeVoiceText(text);
  const flags = [];
  const rules = [
    ["Children", /\b(bachay|bache|bacha|bachon|children|kids)\b/],
    ["Elderly", /\b(buzurg|buzurgon|budha|budhi|elderly|old)\b/],
    ["Widow", /\b(bewa|bewah|widow)\b/],
    ["Illness", /\b(bimari|bemari|bimar|bimaar|illness|sick)\b/],
    ["Pregnancy", /\b(hamla|pregnant|pregnancy)\b/],
    ["Alone", /\b(akela|akeli|akelay|alone)\b/],
  ];
  for (const [flag, pattern] of rules) {
    if (pattern.test(normalized)) flags.push(flag);
  }
  const order = ["Children", "Elderly", "Widow", "Illness", "Pregnancy", "Alone"];
  for (const token of normalized.split(" ")) {
    const value = /^\d+$/.test(token) ? Number(token) : NUMBER_WORDS[token];
    if (value >= 1 && value <= 6 && !flags.includes(order[value - 1])) {
      flags.push(order[value - 1]);
    }
  }
  return flags;
}

/**
 * Chrome often returns several possible transcripts for one spoken answer.
 * Pick the alternative that actually makes sense for the current question,
 * instead of blindly trusting the first guess.
 */
export function chooseBestVoiceTranscript(alternatives = [], step, stage, areas = []) {
  const candidates = alternatives.map((text) => String(text || "").trim()).filter(Boolean);
  if (!candidates.length) return "";
  let best = candidates[0];
  let bestScore = -Infinity;
  candidates.forEach((candidate, index) => {
    const normalized = normalizeVoiceText(candidate);
    let score = -index; // earlier alternatives win ties
    if (/\b(agla|peeche|wapas|dobara|band karo|sunain|sunao|manzoor|badlein|bas)\b/.test(normalized)) score += 45;
    if (step === 0 && parseVoiceCategory(candidate)) score += 100;
    if (step === 1 && parseSpokenNumber(candidate, 1, 20)) score += 100;
    if (step === 2 && parseVoiceUrgency(candidate)) score += 100;
    if (step === 3) {
      score += parseVoiceFlags(candidate).length * 35;
      if (hasVoicePhrase(normalized, "koi nahi")) score += 100;
    }
    if (step === 4 && parseVoiceArea(candidate, areas)) score += 100;
    if (step === 5 && stage === "name") score += Math.min(cleanSpokenName(candidate).length, 40);
    if (step === 5 && stage === "phone") {
      const phone = parseSpokenPhone(candidate);
      score += phone.length * 12;
      if (/^03\d{9}$/.test(phone)) score += 100;
    }
    if (step === 6) score += Math.min(candidate.length, 80);
    if (step === 7 && /\b(manzoor|bhej|badlein|sunain|sunao)\b/.test(normalized)) score += 100;
    if (score > bestScore) {
      bestScore = score;
      best = candidate;
    }
  });
  return best;
}
