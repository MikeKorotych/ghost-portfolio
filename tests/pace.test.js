import { test } from "node:test";
import assert from "node:assert/strict";
import { createPace } from "../src/pace.js";

/** Lets a device run for some seconds; `gap(pace)` is how long a frame takes on it. */
function run(pace, gap, seconds = 30) {
  let changes = 0;
  for (let t = 0; t < seconds; ) {
    const s = gap(pace);
    t += s;
    if (pace.tick(s)) changes += 1;
  }
  return changes;
}
/** A device held up by its card: `full` seconds for a frame with everything on it. */
const card = (full, most) => (pace) => Math.max(1 / 60, full * (pace.pixels / most) ** 2 * (pace.trace ? 1 : 0.75) * (pace.glow ? 1 : 0.8));

test("a fast device keeps the whole picture", () => {
  const pace = createPace(() => 2);
  pace.begin(8);
  assert.equal(run(pace, card(0.008, 2)), 0);
  assert.deepEqual([pace.level, pace.pixels, pace.trace, pace.glow], [0, 2, true, true]);
});

test("a slow card opens with less, and that is enough", () => {
  const pace = createPace(() => 2);
  pace.begin(50);
  assert.ok(pace.level > 0 && pace.pixels >= 1);
  run(pace, card(0.05, 2));
  assert.ok(card(0.05, 2)(pace) < 0.0235, "smooth in the end");
});

test("a card that slows down later loses resolution step by step", () => {
  const pace = createPace(() => 2);
  run(pace, card(0.04, 2));
  assert.ok(pace.pixels < 2);
  assert.ok(card(0.04, 2)(pace) < 0.0235);
});

test("who is not held up by the picture gets it back whole", () => {
  const pace = createPace(() => 2);
  run(pace, () => 1 / 30); // a phone that saves power
  assert.deepEqual([pace.level, pace.pixels], [0, 2]);
  assert.equal(run(pace, () => 1 / 30), 0, "and it stays so");
});

test("a start that was too careful is made good", () => {
  const pace = createPace(() => 2);
  pace.begin(60);
  const { level } = pace;
  run(pace, () => 1 / 60);
  assert.ok(level > 0 && pace.level === 0);
});

test("on a plain screen every step changes something", () => {
  const pace = createPace(() => 1);
  assert.ok(run(pace, card(0.2, 1), 60) > 0);
  assert.ok(pace.pixels < 1 && pace.pixels >= 0.5);
  assert.equal(pace.trace, false);
});

test("a pause in the background says nothing", () => {
  const pace = createPace(() => 2);
  for (let i = 0; i < 50; i++) assert.equal(pace.tick(3), false);
  assert.equal(pace.level, 0);
});
