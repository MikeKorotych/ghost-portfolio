// The link in the Threads and Instagram bios is /links/?utm_source=…: it must
// lead to the main page whatever happens to the rest of the site.
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { SITE } from "../src/content/site.js";

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const vercel = JSON.parse(read("vercel.json"));

test("every old address of the links page goes to the main page", () => {
  // Vercel compiles these sources to the same regular expressions
  const target = (path) => vercel.redirects.find(({ source }) => new RegExp(`^${source}$`).test(path))?.destination;
  for (const path of ["/links", "/links/", "/links/index.html", "/links/assets/me.jpg"]) assert.equal(target(path), "/", path);
  for (const path of ["/", "/en/", "/linksy"]) assert.equal(target(path), undefined, path);
});

test("the redirect can be changed later", () => {
  // a permanent one would stay in the browsers of everybody who came from the bio
  for (const { permanent } of vercel.redirects) assert.equal(permanent, false);
});

test("without Vercel the page forwards by itself and keeps the utm tags", () => {
  const page = read("public/links/index.html");
  assert.match(page, /location\.replace\("\/" \+ location\.search\)/);
  assert.match(page, /http-equiv="refresh" content="\d; url=\/"/);
  assert.ok(page.includes(`<link rel="canonical" href="${SITE}/">`));
});

test("the browser code sticks to what the oldest supported Safari knows", () => {
  // the build lowers the syntax for safari15, but does not add missing methods
  const newer = /\.(at|findLast|findLastIndex|toSorted|toReversed|toSpliced|hasOwn|groupBy|replaceAll)\(|structuredClone|OffscreenCanvas|AbortSignal\.(timeout|any)[?(]/;
  const files = readdirSync(new URL("../src/", import.meta.url)).filter((name) => name !== "render.js" && name !== "template.js").map((name) => `src/${name}`);
  for (const file of files) if (file.endsWith(".js")) assert.doesNotMatch(read(file), newer, file);
  // dvh came with 15.4: without a twin in vh an older one drops the whole line, and the card grows off the screen
  const css = read("src/style.css");
  const heights = [...css.matchAll(/^ *(max-height: .*\ddvh.*;)$/gm)].map((m) => m[1]);
  assert.ok(heights.length);
  for (const line of heights) assert.ok(css.includes(line.replace("dvh", "vh")), line);
});

test("only files with a hash in their name are cached forever", () => {
  const forever = vercel.headers.filter(({ headers }) => headers.some(({ value }) => value.includes("immutable")));
  assert.deepEqual(forever.map(({ source }) => source), ["/assets/(.*)"]);
  assert.ok(!existsSync(new URL("../public/assets", import.meta.url)));
});
