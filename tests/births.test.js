// Project the actual labels, including the transparent margins of their textures.
import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { createBirths } from "../src/births.js";
import { PRODUCTS } from "../src/content/site.js";
import en from "../src/content/en.js";
import { savedYear } from "../src/contributions.js";
import { lastStanding } from "../src/growth.js";
import year from "../src/data/contributions.json" with { type: "json" };
import { plan } from "../src/plan.js";

const pen = new Proxy({ measureText: (s) => ({ width: 30 * s.length }) }, { get: (obj, key) => obj[key] ?? (() => {}) });
globalThis.document = { createElement: () => ({ getContext: () => pen }) };
const products = PRODUCTS.map(({ key, born }) => ({ name: en.products[key].name, born }));
const { days } = savedYear(year);
const { CITY, towerZ, VIEWS } = plan("wide", products.map((p) => p.born), year.until);

for (const [view, aspect, distance] of [["above", 1.6, 72], ["activity", 1.6, 55], ["activityTall", 4 / 3, 55]]) {
  test(`the dates and screens stay separate over a shared tower in ${view}`, () => {
    const births = createBirths({ products, clock: { value: 0 }, font: "mono" });
    births.place({
      ...CITY, days, heights: days.map((day) => day.level + 1),
      towerX: (i) => (Math.floor(i / 7) - 25.5) * CITY.step, towerZ,
    });
    const [zapas, puls] = births.marks.slice(-2);
    assert.ok(zapas.tower >= 0);
    assert.equal(zapas.tower, puls.tower);
    const camera = new THREE.PerspectiveCamera(55, aspect, 0.1, 400);
    const { phi, theta, look } = VIEWS[view];
    camera.position.setFromSphericalCoords(distance, THREE.MathUtils.degToRad(phi), THREE.MathUtils.degToRad(theta)).add(look);
    camera.lookAt(look);
    camera.updateMatrixWorld();
    const map = view === "above";
    const stop = map ? { kind: "product", product: 0 } : { kind: "activity" };
    const bounds = { left: -0.55, right: 0.55, top: 0.85, bottom: -0.85 };
    births.update({ camera, stop, mix: 1, bounds, boards: map ? null : () => 6.4 });
    const seen = [];
    for (const { label, wide, aside } of births.marks) {
      if (!label.visible) continue;
      const pos = label.position.clone();
      const size = label.scale.x / 1.12;
      pos.addScaledVector(new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), aside * size / 2);
      const depth = -pos.applyMatrix4(camera.matrixWorldInverse).z;
      const { x, y } = pos.applyMatrix4(camera.projectionMatrix);
      const w = (map ? wide * label.scale.x : size * 1.14) * camera.projectionMatrix.elements[0] / depth;
      const h = (map ? label.scale.y : size * 0.97) * camera.projectionMatrix.elements[5] / depth;
      for (const b of seen) assert.ok(Math.abs(b.x - x) > (b.w + w) / 2 || y + h < b.y || b.y + b.h < y);
      seen.push({ x, y, w, h });
    }
    assert.equal(seen.length, products.length - Number(map));
  });
}

/** The camera of a view, turned by `turn` degrees. */
function seenFrom({ phi, theta, look }, { distance = 62, aspect = 1.6, turn = 0 } = {}) {
  const camera = new THREE.PerspectiveCamera(55, aspect, 0.1, 400);
  camera.position.setFromSphericalCoords(distance, THREE.MathUtils.degToRad(phi), THREE.MathUtils.degToRad(theta + turn)).add(look);
  camera.lookAt(look);
  camera.updateMatrixWorld();
  return camera;
}

/** The city with its plates, and a way to let time pass: 60 frames a second. */
function stage() {
  const births = createBirths({ products, clock: { value: 0 }, font: "mono" });
  const heights = days.map((day) => 0.06 + (day.count / Math.max(...days.map((d) => d.count))) * CITY.peak);
  const towerX = (i) => (Math.floor(i / 7) - 25.5) * CITY.step;
  births.place({ ...CITY, days, heights, towerX, towerZ });
  const roofs = days.map((_, i) => new THREE.Vector3(towerX(i), heights[i], CITY.z + towerZ(i % 7)));
  const bounds = { left: -0.6, right: 0.75, top: 0.85, bottom: -0.85 };
  const step = (stop, camera, target, more) =>
    births.update({ camera, target, stop, bounds, mix: 1 - Math.exp(-4 / 60), boards: stop.kind === "activity" ? () => 6.4 : null, ...more });
  /** Flies from one camera to another, `each` sees every frame. */
  const fly = (stop, from, target, each, more) => {
    const camera = from.clone();
    for (let n = 0; n < 180; n++) {
      camera.position.lerp(target.position, 1 - Math.exp(-2.8 / 60));
      camera.quaternion.slerp(target.quaternion, 1 - Math.exp(-2.8 / 60));
      camera.updateMatrixWorld();
      step(stop, camera, target, { ready: n > 15, ...more });
      each?.(camera, n);
    }
  };
  return { births, roofs, bounds, step, fly };
}
const activity = { kind: "activity" };
const slot = ({ rise, aside, lean, size }) => [rise, aside, lean, size].map((n) => n.toFixed(6)).join();
/** Screens with their plates and corners, in the picture. */
const screens = (births, camera) =>
  births.marks.map(({ label, aside }) => {
    const size = label.scale.x / 1.12;
    const at = label.position.clone().addScaledVector(new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), (aside * size) / 2);
    const depth = -at.clone().applyMatrix4(camera.matrixWorldInverse).z;
    const { x, y } = at.project(camera);
    return { x, y, w: (size * 1.1 * camera.projectionMatrix.elements[0]) / depth, h: (size * 0.97 * camera.projectionMatrix.elements[5]) / depth };
  });
const apart = (all) => all.every((a, i) => all.every((b, j) => j >= i || Math.abs(a.x - b.x) > (a.w + b.w) / 2 || a.y > b.y + b.h || b.y > a.y + a.h));

for (const [name, from, before] of [["the first stop", VIEWS.identity, { kind: "identity" }], ["a product", VIEWS.above, { kind: "product", product: 3 }]])
  test(`on the way from ${name} to the city a plate that can be seen does not move`, () => {
    const { births, fly, step } = stage();
    const [start, end] = [seenFrom(from), seenFrom(VIEWS.activity)];
    for (let n = 0; n < 200; n++) step(before, start, start);
    const old = births.marks.map(slot);
    const first = [];
    fly(activity, start, end, (_, n) =>
      births.marks.forEach((mark, i) => {
        if (!mark.label.visible) return;
        if (slot(mark) === old[i] && !first[i]) return; // still going out where it was
        first[i] ??= { place: slot(mark), n };
        assert.equal(slot(mark), first[i].place, `${products[i].name} in frame ${n}`);
      }));
    assert.equal(first.filter(Boolean).length, products.length);
    // the first screen is switched on after 0.7 s: by then all of them wait in their places
    assert.ok(first.every(({ n }) => n < 40), JSON.stringify(first.map(({ n }) => n)));
    assert.ok(apart(screens(births, end)));
  });

test("the screens hang over the roofs, inside the free room", () => {
  const { births, fly, roofs, bounds } = stage();
  const end = seenFrom(VIEWS.activity);
  fly(activity, seenFrom(VIEWS.identity), end);
  const tops = roofs.map((roof) => roof.clone().project(end));
  screens(births, end).forEach(({ x, y, w, h }, i) => {
    assert.ok(x - w / 2 >= bounds.left && x + w / 2 <= bounds.right && y + h <= bounds.top, products[i].name);
    for (const top of tops) if (Math.abs(top.x - x) < w / 2) assert.ok(top.y < y, `${products[i].name} covers a tower`);
  });
});

test("who leaves the city sees the plates go out where they are, and the screens before them", () => {
  const { births, fly } = stage();
  const [city, head] = [seenFrom(VIEWS.activity), seenFrom(VIEWS.identity)];
  for (const [stop, end] of [[{ kind: "identity" }, head], [{ kind: "product", product: 2 }, seenFrom(VIEWS.above)]]) {
    fly(activity, head, city);
    const places = births.marks.map(slot);
    let lit = 0;
    fly(stop, city, end, (_, n) => n < 40 && births.marks.forEach((mark, i) => assert.equal(slot(mark), places[i], `frame ${n}`)), { busy: () => lit++ < 40 * products.length });
  }
});

test("a turn of the city moves few plates, smoothly, and leaves them apart", () => {
  for (const way of [-1, 1]) {
    const { births, fly, step } = stage();
    const start = seenFrom(VIEWS.activity);
    fly(activity, start, start);
    const moved = new Set();
    let last = births.marks.map(({ label }) => label.position.clone());
    const watch = (camera) =>
      births.marks.forEach(({ label }, i) => {
        const far = label.position.distanceTo(last[i]);
        if (far > 0.05) moved.add(i);
        assert.ok(far < 1.6, `${products[i].name} jumps by ${far.toFixed(2)}`);
        last[i].copy(label.position);
      });
    for (let turn = 0; turn <= 10; turn += 0.1) {
      const camera = seenFrom(VIEWS.activity, { turn: turn * way });
      step(activity, camera, camera);
      watch(camera);
    }
    assert.ok(moved.size <= 4, `${[...moved]} moved after ten degrees`);
    let camera;
    for (let turn = 10; turn <= 30; turn += 0.1) {
      camera = seenFrom(VIEWS.activity, { turn: turn * way });
      step(activity, camera, camera);
      watch(camera);
    }
    for (let n = 0; n < 200; n++) step(activity, camera, camera);
    assert.ok(apart(screens(births, camera)));
  }
});

test("without motion, or on a slow start, a screen that is there first still gets its place", () => {
  for (const before of [null, { kind: "product", product: 3 }]) {
    const { births, step } = stage();
    const [above, city] = [seenFrom(VIEWS.above), seenFrom(VIEWS.activity)];
    if (before) step(before, above, above, { mix: 1 });
    for (let n = 0; n < 3; n++) step(activity, city, city, { mix: 1, busy: () => true });
    assert.ok(births.marks.every(({ mode, label }) => mode === "boards" && label.visible));
    assert.ok(apart(screens(births, city)));
  }
});

test("the places are worked out once for a flight, however long it takes", () => {
  const { births, fly } = stage();
  let asked = 0;
  // one question a frame, whether anything has changed, and one for each screen when they are arranged
  fly(activity, seenFrom(VIEWS.identity), seenFrom(VIEWS.activity), null, { boards: () => (asked++, 6.4) });
  assert.equal(asked, 180 + products.length);
  assert.ok(births.marks.every(({ to }) => to));
});

test("who comes while the city still grows sees the plates light up with their towers, each in its place", () => {
  const { births, step } = stage();
  const [from, city] = [seenFrom(VIEWS.identity), seenFrom(VIEWS.activity)];
  const lit = [];
  const places = [];
  for (let n = 0; n < 150; n++) {
    from.position.lerp(city.position, 0.05);
    from.quaternion.slerp(city.quaternion, 0.05);
    from.updateMatrixWorld();
    const until = lastStanding(1 - (1 - Math.min(1, n / 132)) ** 3, CITY.weeks, CITY.days); // 2.2 s
    step(activity, from, city, { until });
    births.marks.forEach((mark, i) => {
      if (mark.tower > until) assert.ok(!mark.label.visible && !mark.beam.visible, `${products[i].name} is lit before its tower stands`);
      if (!mark.label.visible) return;
      lit[i] ??= n;
      places[i] ??= slot(mark);
      assert.equal(slot(mark), places[i], `${products[i].name} moves in frame ${n}`);
    });
  }
  assert.equal(lit.filter((n) => n !== undefined).length, products.length);
  assert.ok(Math.min(...lit) < 36, "the first one does not wait for the others");
  assert.ok(Math.max(...lit) < 90, "nobody waits for the end of the growth");
  assert.ok(new Set(lit).size >= 4, "they come one after another");
  assert.ok(apart(screens(births, city)));
});
