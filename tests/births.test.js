// Project the actual labels, including the transparent margins of their textures.
import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { createBirths } from "../src/births.js";
import { PRODUCTS } from "../src/content/site.js";
import en from "../src/content/en.js";
import { savedYear } from "../src/contributions.js";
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
