// The codes on the cards. The encoder was checked against another one, module by
// module and for every mask; the prints below keep it from changing unnoticed.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { describe, test } from "node:test";
import { PRODUCTS } from "../src/content/site.js";
import { encode, qr } from "../src/qr.js";

const print = (rows) => createHash("sha256").update(rows.map((row) => row.map(Number).join("")).join("\n")).digest("hex").slice(0, 16);

describe("QR codes", () => {
  test("have their three squares and the right size", () => {
    const rows = encode("https://molfary.vercel.app/");
    assert.equal(rows.length, 29);
    for (const [x, y] of [[0, 0], [22, 0], [0, 22]]) {
      const square = rows.slice(y, y + 7).map((row) => row.slice(x, x + 7).map(Number).join(""));
      assert.deepEqual(square, ["1111111", "1000001", "1011101", "1011101", "1011101", "1000001", "1111111"]);
    }
  });

  test("are the same as those of the reference", () => {
    assert.equal(print(encode("https://molfary.vercel.app/", 0)), "413f9e46d2773ca0");
    assert.equal(print(encode("https://molfary.vercel.app/", 5)), "0cb3af303827f7cb");
    assert.equal(print(encode(`https://example.com/${"y".repeat(60)}`, 3)), "03272bbf03f2f747");
  });

  test("fit every address that asks for one", () => {
    const wanted = PRODUCTS.filter(({ phone }) => phone);
    assert.ok(wanted.length > 2);
    for (const { url } of wanted) assert.match(qr(url), /^<svg viewBox="-3 -3 \d+ \d+"[^>]*><path d="M\d+ \d+h\d+/);
    assert.throws(() => encode("x".repeat(200)));
  });
});
