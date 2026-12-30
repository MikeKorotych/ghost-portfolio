import assert from "node:assert/strict";
import { test } from "node:test";
import { createQueue, lastStanding, risen } from "../src/growth.js";

const [weeks, days] = [52, 7];

test("a day has come only when its tower stands, and all of them well before the growth ends", () => {
  let last = -Infinity;
  for (let growth = 0; growth <= 1; growth += 0.001) {
    const next = lastStanding(growth, weeks, days);
    assert.ok(next >= last);
    last = next;
    if (next >= 0) assert.ok(risen(growth, Math.floor(next / days), weeks) > 0.998);
  }
  assert.equal(lastStanding(0, weeks, days), -Infinity);
  assert.equal(lastStanding(1, weeks, days), weeks * days - 1);
  // the growth slows down: three fifths of its time are enough
  assert.equal(lastStanding(1 - 0.4 ** 3, weeks, days), weeks * days - 1);
});

test("screens that are due at once light up one after another", () => {
  const wait = createQueue(0.13);
  assert.deepEqual([5, 5, 5].map((now) => Number(wait(now).toFixed(2))), [0, 0.13, 0.26]);
  assert.equal(wait(9), 0);
});
