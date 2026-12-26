// Both layouts of the scene have to hold any number of products.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { PRODUCTS } from "../src/content/site.js";
import { cornersOf, plan } from "../src/plan.js";

for (const layout of ["wide", "street"]) {
  describe(layout, () => {
    const scene = plan(layout, PRODUCTS.map((p) => p.born), "2026-12-26");
    const { CITY, SCREEN, VIEWS, spots, towerZ } = scene;

    test("has a place for every product, and its views show something", () => {
      assert.equal(spots.length, PRODUCTS.length);
      for (const view of [VIEWS.identity, VIEWS.activity]) {
        assert.ok(!view.box.isEmpty());
        assert.ok(cornersOf(view.box).every((point) => view.box.containsPoint(point)));
      }
    });

    test("the towers of one week do not touch", () => {
      const row = Array.from({ length: CITY.days }, (_, day) => towerZ(day));
      row.slice(1).forEach((z, i) => assert.ok(z - row[i] > CITY.cell, `day ${i + 1}`));
    });

    if (layout === "wide")
      test("from above every screen stands in order and in sight", () => {
        const { SKY } = scene;
        for (const scale of [3, 4.3, 6]) {
          const stand = PRODUCTS.map((_, i) => SKY.spot(i, scale));
          stand.slice(1).forEach(({ x }, i) => assert.ok(x > stand[i].x));
          const x = SKY.points(scale).map((point) => point.x);
          for (const spot of stand) for (const side of [-1, 1]) {
            const edge = spot.x + (side * SCREEN.w * scale) / 2;
            assert.ok(edge > Math.min(...x) && edge < Math.max(...x), `${edge} at scale ${scale}`);
          }
        }
      });

    if (layout === "street")
      test("the visitor and the screens fit between the houses, inside the year", () => {
        spots.forEach((_, i) => assert.ok(!VIEWS.product(i).box.isEmpty(), `product ${i}`));
        const half = (CITY.weeks * CITY.step) / 2;
        for (const { at } of spots) assert.ok(Math.abs(at.x) < half);
        const road = towerZ(3) - towerZ(2) - CITY.cell;
        assert.ok(road > SCREEN.w, `${road} for a screen of ${SCREEN.w}`);
        spots.slice(1).forEach(({ at }, i) => assert.ok(at.x > spots[i].at.x + 10));
      });
  });
}
