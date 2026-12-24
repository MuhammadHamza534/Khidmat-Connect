/**
 * Built-in Roman Urdu triage classifier.
 * Used when no Gemini key is configured, or as a safe fallback if the
 * Gemini API is busy — triage must never stop because an API did.
 */
const RULES = [
  {
    category: "Medicine",
    words: ["dawa", "dawai", "medicine", "bimari", "bimar", "hospital", "ilaaj", "insulin", "bukhar"],
    pack: "Dawa ki madad aur clinic ka rasta",
  },
  {
    category: "Health",
    words: ["doctor", "checkup", "pregnant", "hamla", "operation", "medical test", "blood test", "clinic"],
    pack: "Sehat checkup mein madad",
  },
  {
    category: "Food / Ration",
    words: ["rashan", "khana", "bhook", "roti", "aata", "atta", "chawal", "food", "ration", "dastarkhwan", "bachay bhookay"],
    pack: "Mahina bhar ka rashan bag (ghar ke afraad ke hisaab se)",
  },
];

const URGENT_WORDS = [
  "khatam", "aaj", "kal se", "do din", "bhookay", "emergency",
  "foran", "bachay", "budhi", "widow", "bewa", "yateem",
];

export function fallbackAnalyze({ text = "", category = "", family = 4, urgency = "This week" } = {}) {
  const t = String(text).toLowerCase();
  const hasWord = (word) => new RegExp(`(^|[^a-z])${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z]|$)`).test(t);
  const matched = RULES.find((rule) => rule.words.some(hasWord));
  const finalCategory = matched?.category || category || "Food / Ration";
  const urgentHits = URGENT_WORDS.filter(hasWord).length;

  let priority = "Medium";
  if (urgency === "Today" || urgentHits >= 2 || Number(family) >= 7) priority = "High";
  if (urgency === "This month" && urgentHits === 0) priority = "Low";

  const pack =
    matched?.pack ||
    (finalCategory === "Medicine"
      ? "Dawa ki madad aur clinic ka rasta"
      : finalCategory === "Health"
        ? "Sehat checkup mein madad"
        : finalCategory === "Other"
          ? "Zarurat ke mutabiq madad"
          : "Mahina bhar ka rashan bag (ghar ke afraad ke hisaab se)");

  const categoryLabel = {
    "Food / Ration": "khana / rashan",
    Medicine: "dawa",
    Health: "sehat",
    Other: "doosri madad",
  }[finalCategory] || "madad";
  const urgencyLabel = {
    Today: "aaj hi",
    "This week": "is haftay",
    "This month": "is maheenay",
  }[urgency] || "jald";
  return {
    category: finalCategory,
    priority,
    summary: `${family} afraad walay ghar ko ${categoryLabel} ki madad ${urgencyLabel} chahiye. Staff ko pehle jaanch karni hai.`,
    package: pack,
    confidence: matched ? 92 : 78,
    source: "Backup system ne jawab diya hai",
  };
}
