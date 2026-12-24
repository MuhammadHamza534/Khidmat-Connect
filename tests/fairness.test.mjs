import test from "node:test";
import assert from "node:assert/strict";
import { computeFairnessScore, isValidPakistaniMobile, maskPhone } from "../lib/fairness.js";
import { fallbackAnalyze } from "../lib/classifier.js";

test("widow with children scores above a low-urgency request", () => {
  const high = computeFairnessScore({
    priority: "High", family: 7, urgency: "Today", flags: ["Children", "Widow"],
  });
  const low = computeFairnessScore({
    priority: "Low", family: 2, urgency: "This month", flags: [],
  });
  assert.ok(high > 85);
  assert.ok(low < 30);
  assert.ok(high > low);
});

test("Roman Urdu ration request is triaged as high priority food", () => {
  const result = fallbackAnalyze({
    text: "Ghar mein rashan khatam hai, bachay bhookay hain",
    family: 7, urgency: "Today",
  });
  assert.equal(result.category, "Food / Ration");
  assert.equal(result.priority, "High");
});

test("Roman Urdu medicine request is triaged as medicine", () => {
  const result = fallbackAnalyze({ text: "Walid ki dawa khatam ho gayi", family: 4, urgency: "Today" });
  assert.equal(result.category, "Medicine");
});

test("phone validation and masking protect families", () => {
  assert.equal(isValidPakistaniMobile("03001234567"), true);
  assert.equal(isValidPakistaniMobile("12345"), false);
  assert.equal(maskPhone("03001234567"), "0300-•••567");
});

test("the word test alone never overrides the selected category", () => {
  const result = fallbackAnalyze({ text: "test", category: "Food / Ration", family: 5, urgency: "Today" });
  assert.equal(result.category, "Food / Ration");
});
