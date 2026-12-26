// What the city plays has to end where it began: with the year as it is.
import assert from "node:assert/strict";
import { describe, test } from "node:test";

// enough of a page to draw a number on
const pen = new Proxy({}, { get: () => () => {}, set: () => true });
globalThis.document = { createElement: () => ({ getContext: () => pen }) };
const { createActs, PLAYS } = await import("../src/acts.js");
const { PRODUCTS } = await import("../src/content/site.js");

const COUNT = 52 * 7;
const own = (i) => 0.06 + (i % 11) * 0.4;
const stage = () => {
  const acts = createActs({ weeks: 52, peak: 6.5, place: (i) => [i, 0], frame: { half: 20, near: 3, far: -3 }, font: "mono", locale: "uk-UA", tall: 26 });
  acts.days = Array.from({ length: COUNT }, (_, i) => ({ count: i % 9 }));
  return acts;
};
const run = (acts, seconds, more = {}) => {
  let moved = 0;
  for (let t = 0; t < seconds; t += 1 / 60) {
    if (!acts.update({ dt: 1 / 60, heights: own, fixed: 5, power: 1, every: 99, live: true, ...more })) continue;
    moved += 1;
    for (const list of [acts.height, acts.light, acts.heat]) for (const value of list) assert.ok(Number.isFinite(value) && value >= -0.001 && value < 20, String(value));
  }
  return moved;
};
const atRest = (acts) => {
  for (let i = 0; i < COUNT; i++) {
    assert.ok(Math.abs(acts.height[i] - own(i)) < 1e-5, `tower ${i}`);
    assert.equal(acts.light[i], 1);
    assert.equal(acts.heat[i], 0);
  }
};

describe("the acts of the city", () => {
  for (const { id } of PRODUCTS)
    test(`${id} has one that comes and goes`, () => {
      const acts = stage();
      acts.play(id, 0.5);
      assert.ok(run(acts, 14) > 120, PLAYS[id]);
      atRest(acts);
      assert.equal(run(acts, 2), 0, "nothing is written to a city at rest");
    });

  test("one that is cut short leaves nothing behind", () => {
    const acts = stage();
    acts.play("molfary", 0);
    run(acts, 1.5);
    acts.play(null);
    run(acts, 3);
    atRest(acts);
  });

  test("the tower that the light comes from never moves", () => {
    const acts = stage();
    acts.play("sayful", 0);
    run(acts, 3);
    assert.ok(Math.abs(acts.height[5] - own(5)) < 1e-5);
  });

  test("without power the city stands still", () => {
    const acts = stage();
    acts.play("sayful", 0);
    run(acts, 3, { power: 0 });
    for (let i = 0; i < COUNT; i++) assert.ok(Math.abs(acts.height[i] - own(i)) < 1e-5);
  });
});
