/**
 * Transparent Fairness Score (0–100).
 * Same formula for every family — staff can explain any queue position.
 * AI suggests priority; a human always verifies before help is assigned.
 */
export function computeFairnessScore({ priority, family, urgency, flags = [], waiting = 0 }) {
  const priorityPoints = priority === "High" ? 36 : priority === "Medium" ? 22 : 10;
  const familyPoints = Math.min(21, Number(family || 1) * 3);
  const urgencyPoints = urgency === "Today" ? 20 : urgency === "This week" ? 11 : 4;
  const vulnerabilityPoints = Math.min(18, flags.length * 6);
  const waitingPoints = Math.min(8, Number(waiting || 0) * 2);
  return Math.min(
    98,
    Math.round(priorityPoints + familyPoints + urgencyPoints + vulnerabilityPoints + waitingPoints)
  );
}

export function maskPhone(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  return digits.length >= 7 ? `${digits.slice(0, 4)}-•••${digits.slice(-3)}` : phone;
}

export function isValidPakistaniMobile(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  return /^03\d{9}$/.test(digits) || /^923\d{9}$/.test(digits);
}
