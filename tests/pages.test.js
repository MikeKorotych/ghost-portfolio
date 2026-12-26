// What must hold for every page: complete texts, working addresses, no
// references to files that do not exist. The pages are rendered the same way
// as in the build, so nothing has to be built first.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { describe, test } from "node:test";
import { LANGS, PRODUCTS, SITE, paths } from "../src/content/site.js";
import { renderPage, texts } from "../src/render.js";

const root = new URL("../", import.meta.url);
const pages = LANGS.map((lang) => ({ lang, html: renderPage(lang) }));
const all = (html, regex) => [...html.matchAll(regex)].map((match) => match[1]);
const unescape = (text) => text.replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

/** Every file of ours that a page asks for, absolute addresses included. */
function files(html) {
  const found = [
    ...all(html, /\s(?:src|href)="(\/[^"#?]*)"/g),
    ...all(html, /\ssrcset="([^"]+)"/g).flatMap((set) => set.split(",").map((part) => part.trim().split(/\s+/)[0])),
    ...all(html, /<script type="application\/json"[^>]*>([\s\S]*?)<\/script>/g).flatMap((json) => all(json, /"(\/[^"]+\.\w+)"/g)),
    ...all(html, new RegExp(`content="${SITE}(/[^"]+\\.\\w+)"`, "g")),
  ];
  return [...new Set(found)];
}

for (const { lang, html } of pages) {
  describe(`the page in ${lang}`, () => {
    test("is a complete document in its language", () => {
      assert.match(html, new RegExp(`^<!doctype html>\\s*<html lang="${lang}"`));
      assert.equal(all(html, /<(h1)[\s>]/g).length, 1);
      assert.match(html, /<meta name="description" content="[^"]{50,}"/);
      assert.match(html, /<meta property="og:title" content="[^"]+"/);
    });

    test("has no holes in the texts", () => {
      assert.doesNotMatch(html, /undefined|NaN|\[object/);
      // "{n}" and friends may only stay in what the scripts read
      const visible = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/\sdata-(text|saved)="[^"]*"/g, "");
      assert.doesNotMatch(visible, /\{\w+\}/);
    });

    test("names itself for search engines and links to its translation", () => {
      assert.deepEqual(all(html, /<link rel="canonical" href="([^"]+)"/g), [SITE + paths[lang]]);
      for (const l of LANGS) assert.ok(html.includes(`<link rel="alternate" hreflang="${l}" href="${SITE}${paths[l]}">`));
      const other = LANGS.find((l) => l !== lang);
      assert.match(html, new RegExp(`<a [^>]*href="${paths[other]}"[^>]* hreflang="${other}"`));
    });

    test("asks only for files that exist", () => {
      const missing = files(html).filter((file) => {
        if (Object.values(paths).includes(file)) return false; // a page
        const place = /^\/(src|node_modules)\//.test(file) ? `.${file}` : `./public${file}`;
        return !existsSync(new URL(place, root));
      });
      assert.deepEqual(missing, []);
    });

    test("links inside the page lead somewhere", () => {
      const ids = new Set(all(html, /\sid="([^"]+)"/g));
      assert.equal(ids.size, all(html, /\sid="([^"]+)"/g).length, "ids repeat");
      for (const anchor of all(html, /\shref="#([^"]*)"/g)) assert.ok(ids.has(anchor), `#${anchor}`);
      for (const label of all(html, /\saria-labelledby="([^"]+)"/g)) assert.ok(ids.has(label), label);
    });

    test("opens other sites over https, in a new tab, without handing over the window", () => {
      const links = all(html, /(<a\s[^>]*href="(?!\/|#|mailto:)[^>]*>)/g);
      assert.ok(links.length >= PRODUCTS.length);
      for (const link of links) assert.match(link, /href="https:\/\/[^"]+"[^>]*target="_blank" rel="noopener"/);
    });

    test("shows every product with all its links", () => {
      const plain = unescape(html);
      for (const product of PRODUCTS) {
        const text = texts[lang].products[product.key];
        assert.ok(plain.includes(text.name), text.name);
        assert.ok(plain.includes(text.line), text.line);
        for (const fact of text.facts) assert.ok(plain.includes(fact), fact);
        for (const button of product.buttons) assert.ok(html.includes(`href="${button.href}"`), button.href);
      }
    });

    test("has no music and no typewriter quotes", () => {
      assert.doesNotMatch(html, /t\.o\.d|odesli|музик|\bmusic/i);
      const words = html.replace(/<(script|template)[\s\S]*?<\/\1>/g, "").replace(/<[^>]+>/g, " ");
      assert.doesNotMatch(words, /[a-zа-яіїєґ]'[a-zа-яіїєґ]/i);
    });

    test("names the person behind it for search engines", () => {
      const [json] = all(html, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g);
      const person = JSON.parse(json);
      assert.equal(person.name, texts[lang].fullName);
      assert.equal(person.owns.length, PRODUCTS.length);
      assert.ok(existsSync(new URL(`./public${person.image.replace(SITE, "")}`, root)));
    });
  });
}

test("the city opens only where the browser can draw and place it", () => {
  const [code] = all(pages[0].html, /<script>([^<]*WebGL2RenderingContext[^<]*)<\/script>/g);
  const opens = (webgl, translate) => {
    const names = new Set();
    const classList = { add: (name) => names.add(name), remove: (name) => names.delete(name), contains: (name) => names.has(name) };
    const page = { documentElement: { classList, dataset: {} }, querySelector: () => null };
    new Function("window", "document", "navigator", "CSS", "addEventListener", "setTimeout", code)(webgl ? { WebGL2RenderingContext: 1 } : {}, page, { userAgent: "" }, { supports: () => translate }, () => {}, () => {});
    return names.has("live");
  };
  assert.deepEqual([opens(true, true), opens(false, true), opens(true, false)], [true, false, false]);
});

describe("texts", () => {
  /** "city.boot.0", "products.brain.line", …; counts of facts may differ. */
  const keys = (value, path = "") =>
    typeof value === "object"
      ? Object.entries(value).flatMap(([key, inner]) => (/facts$|^day$/.test(path) ? [] : keys(inner, path ? `${path}.${key}` : key)))
      : [path];

  test("both languages say everything", () => {
    assert.deepEqual(keys(texts.uk).sort(), keys(texts.en).sort());
  });

  test("nothing is left empty or untranslated", () => {
    const values = (value) => (typeof value === "object" ? Object.values(value).flatMap(values) : [value]);
    for (const lang of LANGS) for (const value of values(texts[lang])) assert.ok(String(value).trim());
    assert.ok(values(texts.en).every((value) => !/[а-яіїєґ]/i.test(value)), "Cyrillic in the English texts");
  });

  test("every number of contributions has its form", () => {
    for (const lang of LANGS)
      for (let n = 1; n < 130; n++) assert.ok(texts[lang].day[new Intl.PluralRules(lang).select(n)], `${lang} ${n}`);
  });
});
