import test from "node:test";
import assert from "node:assert/strict";
import {
  chooseBestVoiceTranscript,
  cleanSpokenName,
  parseSpokenNumber,
  parseSpokenPhone,
  parseVoiceArea,
  parseVoiceCategory,
  parseVoiceFlags,
  parseVoiceUrgency,
  romanUrduToUrduScript,
} from "../lib/voice-commands.js";

const AREAS = [
  "Orangi", "Nazimabad", "North Nazimabad", "Gulshan-e-Iqbal", "Korangi",
  "Lyari", "Malir", "Gulistan-e-Johar", "Saddar", "Baldia",
];

test("voice answers work in Roman Urdu and Urdu script", () => {
  assert.equal(parseVoiceCategory("mujhe rashan chahiye"), "Food / Ration");
  assert.equal(parseVoiceCategory("دوا"), "Medicine");
  assert.equal(parseSpokenNumber("سات افراد", 1, 20), 7);
  assert.equal(parseVoiceUrgency("آج ہی"), "Today");
  assert.equal(parseVoiceArea("میں اورنگی میں رہتا ہوں", AREAS), "Orangi");
});

test("multiple household options can be spoken together", () => {
  assert.deepEqual(
    parseVoiceFlags("bachay, bewa aur bimari hai"),
    ["Children", "Widow", "Illness"]
  );
  assert.deepEqual(parseVoiceFlags("ایک اور چار"), ["Children", "Illness"]);
});

test("spoken name and phone number are cleaned for the form", () => {
  assert.equal(cleanSpokenName("mera naam ayesha khan hai"), "Ayesha Khan");
  assert.equal(
    parseSpokenPhone("sifar teen sifar sifar ek do teen chaar paanch chhe saat"),
    "03001234567"
  );
  assert.equal(parseSpokenPhone("۰۳۰۰۱۲۳۴۵۶۷"), "03001234567");
});

test("best recognition alternative is chosen for the current question", () => {
  assert.equal(
    chooseBestVoiceTranscript(["fashion chahiye", "mujhe rashan chahiye"], 0, null, AREAS),
    "mujhe rashan chahiye"
  );
  assert.equal(
    chooseBestVoiceTranscript(["0300", "sifar teen sifar sifar ek do teen chaar paanch chhe saat"], 5, "phone", AREAS),
    "sifar teen sifar sifar ek do teen chaar paanch chhe saat"
  );
  assert.equal(
    chooseBestVoiceTranscript(["bachay", "bachay aur bewa agla"], 3, null, AREAS),
    "bachay aur bewa agla"
  );
});

test("request text can fall back to Urdu script for browser voice", () => {
  assert.equal(
    romanUrduToUrduScript("Dawa khatam ho gayi hai. Hum kul 5 afraad hain."),
    "دوا ختم ہو گئی ہے. ہم کل پانچ افراد ہیں."
  );
});
