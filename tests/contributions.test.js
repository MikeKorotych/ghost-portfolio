import assert from "node:assert/strict";
import { afterEach, describe, test } from "node:test";
import en from "../src/content/en.js";
import uk from "../src/content/uk.js";
import { DAYS, linesByDay, loadYear, loginOf, savedYear, skyline, weekAt, wording } from "../src/contributions.js";
import saved from "../src/data/contributions.json" with { type: "json" };
import written from "../src/data/lines.json" with { type: "json" };

const realFetch = globalThis.fetch;
afterEach(() => (globalThis.fetch = realFetch));

const answer = (body, ok = true) => (globalThis.fetch = async () => ({ ok, status: ok ? 200 : 503, json: async () => body }));
const someDays = (n) => Array.from({ length: n }, (_, i) => ({ date: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10), count: i, level: i % 5 }));

describe("the saved year", () => {
  const year = savedYear(saved);

  test("is 52 full weeks", () => {
    assert.equal(year.days.length, DAYS);
    assert.match(saved.levels, new RegExp(`^[0-4]{${DAYS}}$`));
    assert.ok(year.days.every((day) => Number.isInteger(day.count) && day.count >= 0));
  });

  test("has a window lit exactly on the days with work", () => {
    for (const day of year.days) assert.equal(day.level > 0, day.count > 0, day.date);
  });

  test("ends on its last day and skips no date", () => {
    assert.equal(year.days.at(-1).date, saved.until);
    for (let i = 1; i < DAYS; i++) assert.equal(Date.parse(year.days[i].date) - Date.parse(year.days[i - 1].date), 864e5);
  });

  test("adds up", () => {
    const sum = year.days.reduce((total, day) => total + day.count, 0);
    // GitHub's own total covers a day or two more than 52 weeks
    assert.ok(sum <= year.total && sum > year.total * 0.9, `${sum} of ${year.total}`);
  });
});

describe("the live year", () => {
  test("takes the last 52 weeks and GitHub's total", async () => {
    answer({ total: { lastYear: 999 }, contributions: someDays(370) });
    const { days, total } = await loadYear();
    assert.equal(days.length, DAYS);
    assert.equal(days.at(-1).count, 369);
    assert.equal(total, 999);
  });

  test("counts the total itself when there is none", async () => {
    answer({ contributions: someDays(DAYS) });
    assert.equal((await loadYear()).total, (DAYS * (DAYS - 1)) / 2);
  });

  test("refuses half an answer, so the saved year stays", async () => {
    answer({ total: { lastYear: 5 }, contributions: someDays(30) });
    await assert.rejects(loadYear());
    answer({}, false);
    await assert.rejects(loadYear(), /503/);
  });

  test("does not wait forever for an answer", async () => {
    globalThis.fetch = (url, { signal }) => new Promise((_, reject) => signal.addEventListener("abort", () => reject(new Error("too late"))));
    await assert.rejects(loadYear("octocat", 5), /too late/);
  });

  test("belongs to whoever is asked for", async () => {
    let asked = "";
    globalThis.fetch = async (url) => ((asked = url), { ok: false, status: 404 });
    await assert.rejects(loadYear("octocat"), { status: 404 });
    assert.match(asked, /\/octocat\?y=last$/);
  });
});

describe("the login of a visitor", () => {
  test("is found in whatever they type", () => {
    for (const text of ["octocat", " octocat ", "@octocat", "github.com/octocat", "https://github.com/octocat", "https://www.github.com/octocat/hello-world?tab=readme#top"]) assert.equal(loginOf(text), "octocat", text);
    assert.equal(loginOf("a-b-1"), "a-b-1");
  });

  test("is nothing else", () => {
    for (const text of ["", "@", "-a", "a-", "a--b", "a b", "a_b", "коротич", "../evil", "a".repeat(40), "https://example.com/octocat"]) assert.equal(loginOf(text), null, text);
  });
});

describe("the skyline of a card", () => {
  test("knows which of its bars is under the cursor", () => {
    const bars = [...skyline(savedYear(saved).days, "2026-08-01").matchAll(/ x="(\d+)"/g)].map((match) => Number(match[1]));
    assert.equal(bars.length, DAYS / 7);
    bars.forEach((x, week) => assert.equal(weekAt((x + 1.5) / 220), week));
    assert.equal(weekAt(-1), 0);
    assert.equal(weekAt(2), DAYS / 7 - 1);
  });
});

describe("a day in words", () => {
  const say = (texts, locale, count) => wording(texts.day, locale).day({ date: "2026-12-25", count });

  test("in Ukrainian", () => {
    assert.deepEqual(say(uk, "uk-UA", 1), { date: "25 грудня", count: "1 внесок" });
    assert.equal(say(uk, "uk-UA", 3).count, "3 внески");
    assert.equal(say(uk, "uk-UA", 11).count, "11 внесків");
    assert.equal(say(uk, "uk-UA", 21).count, "21 внесок");
    assert.equal(say(uk, "uk-UA", 0).count, "тиша");
  });

  test("in English", () => {
    assert.deepEqual(say(en, "en-US", 1), { date: "December 25", count: "1 contribution" });
    assert.equal(say(en, "en-US", 2).count, "2 contributions");
    assert.equal(say(en, "en-US", 0).count, "quiet");
  });

  test("and a week, with its sum", () => {
    const days = someDays(7);
    assert.deepEqual(wording(uk.day, "uk-UA").week(days), { date: "1–7 січня", count: "21 внесок" });
    assert.equal(wording(en.day, "en-US").week(days).count, "21 contributions");
  });
});

describe("lines of code", () => {
  const sample = { until: "2026-03-02", added: "5 0 1204", deleted: "1 0 310" };

  test("belong to their day", () => {
    const say = linesByDay(sample, en.lines, "en-US");
    assert.equal(say({ date: "2026-03-02" }), "+1,204 / −310 lines");
    assert.equal(say({ date: "2026-02-28" }), "+5 / −1 lines");
  });

  test("say nothing about a day without them", () => {
    const say = linesByDay(sample, uk.lines, "uk-UA");
    assert.equal(say({ date: "2026-03-01" }), "");
    assert.equal(say({ date: "2026-03-03" }), "");
  });

  test("the saved copy has two numbers for each day and nothing else", () => {
    assert.deepEqual(Object.keys(written), ["until", "added", "deleted"]);
    for (const key of ["added", "deleted"]) assert.match(written[key], new RegExp(`^\\d+( \\d+){${DAYS - 1}}$`));
  });
});
