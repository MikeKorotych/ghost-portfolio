// The lists of improvements and the numbers that belong to them.
import assert from "node:assert/strict";
import { test } from "node:test";
import { EARLIER, FRESH, KEPT, KEYS, START, extra } from "../src/extras.js";
import { DEFAULTS, SETTINGS } from "../src/look.js";

const lines = [FRESH, KEPT].flatMap((groups) => Object.values(groups).flatMap(Object.entries));

test("every improvement is listed once, with a name and a description", () => {
  assert.equal(new Set(KEYS).size, KEYS.length);
  for (const [key, [name, about]] of lines) assert.ok(name && about, key);
});

test("a visitor gets everything, and the latest round is what was not there before", () => {
  assert.ok(KEYS.every((key) => START[key]));
  assert.deepEqual(extra, START);
  assert.deepEqual([...EARLIER, ...Object.values(FRESH).flatMap(Object.keys)].sort(), [...KEYS].sort());
});

test("the numbers under the checkboxes exist, and each has one place", () => {
  const knobs = lines.flatMap(([, [, , own = []]]) => own);
  for (const knob of knobs) assert.ok(knob in DEFAULTS, knob);
  assert.equal(new Set(knobs).size, knobs.length);
  // what is in no list could not be reached in the panel at all
  assert.deepEqual(Object.keys(SETTINGS["Улучшения"]).filter((knob) => !knobs.includes(knob)), []);
});
