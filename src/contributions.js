// A year on GitHub, as the towers of the city: the author's, live or from the
// saved copy, or that of a visitor.

export const GITHUB_USER = "MikeKorotych";
export const DAYS = 364; // 52 weeks

/** The login in what somebody typed: a name, @name or a link to the profile; null if there is none. */
export function loginOf(text) {
  const name = text.trim().replace(/^(?:https?:\/\/)?(?:www\.)?github\.com\//i, "").replace(/^@/, "").replace(/[/?#].*$/, "");
  return /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i.test(name) ? name : null;
}

/** The last 52 weeks, oldest first: { days: [{ date, count, level }], total }. */
export async function loadYear(user = GITHUB_USER, patience = 8000) {
  const late = new AbortController(); // AbortSignal.timeout is too new for Safari 15
  const timer = setTimeout(() => late.abort(), patience);
  try {
    const res = await fetch(`https://github-contributions-api.jogruber.de/v4/${user}?y=last`, { signal: late.signal });
    if (!res.ok) throw Object.assign(new Error(`GitHub contributions API answered ${res.status}`), { status: res.status });
    const { contributions, total } = await res.json();
    const days = contributions.slice(-DAYS);
    if (days.length < DAYS) throw new Error("GitHub contributions API returned less than a year");
    return { days, total: total?.lastYear ?? days.reduce((sum, day) => sum + day.count, 0) };
  } finally {
    clearTimeout(timer);
  }
}

/** The same shape from src/data/contributions.json, for when the API is down. */
export function savedYear({ until, total, levels, counts }) {
  const last = Date.parse(`${until}T12:00:00Z`);
  const days = counts.split(" ").map((count, i, all) => ({
    date: new Date(last - (all.length - 1 - i) * 864e5).toISOString().slice(0, 10),
    count: Number(count),
    level: Number(levels[i]),
  }));
  return { days, total };
}

/** Returns { day, week }: they say "25 December" and "14 contributions" for a day,
 * "19 – 25 December" and the sum for the days of a week. */
export function wording(texts, locale) {
  const rules = new Intl.PluralRules(locale);
  const date = new Intl.DateTimeFormat(locale, { day: "numeric", month: "long" });
  const noon = (day) => new Date(`${day.date}T12:00:00`);
  const count = (n) => (n ? texts[rules.select(n)].replace("{n}", n.toLocaleString(locale)) : texts.none);
  return {
    day: (day) => ({ date: date.format(noon(day)), count: count(day.count) }),
    week: (days) => ({ date: date.formatRange(noon(days[0]), noon(days[days.length - 1])), count: count(days.reduce((sum, day) => sum + day.count, 0)) }),
  };
}

/** How many full days have passed since the day "2026-04-29"; the first day is 1. */
export const dayNumber = (born, today = new Date().toISOString().slice(0, 10)) => Math.round((Date.parse(today) - Date.parse(born)) / 864e5) + 1;

const [BARS, BAR] = [10, 4]; // where the bars of the skyline begin, and how far apart they are

/** The week under a point of the skyline; `part` goes from 0 at its left edge to 1. */
export const weekAt = (part) => Math.min(DAYS / 7 - 1, Math.max(0, Math.floor((part * 220 - BARS) / BAR)));

/** The year as a small skyline, a bar for each week, with the week of the first
 * commit lit. Older products stand before the first bar. Returns SVG markup. */
export function skyline(days, born) {
  const weeks = Array.from({ length: DAYS / 7 }, (_, w) => days.slice(w * 7, w * 7 + 7));
  const sums = weeks.map((week) => week.reduce((sum, day) => sum + day.count, 0));
  const max = Math.max(1, ...sums);
  const first = weeks.findIndex((week) => week[week.length - 1].date >= born);
  const early = born < days[0].date;
  const bars = sums.map((sum, w) => {
    const h = (1 + 25 * Math.sqrt(sum / max)).toFixed(1);
    const kind = !early && w === first ? "first" : early || w > first ? "alive" : "";
    return `<rect class="${kind}" style="--w:${w}" x="${BARS + w * BAR}" y="${(32 - h).toFixed(1)}" width="3" height="${h}"/>`;
  });
  const x = early ? 3 : BARS + 1.5 + first * BAR;
  return `${bars.join("")}<path class="pin" d="M${x} 32V4M${x - 2.5} 1h5l-2.5 4z"/>`;
}

/** Returns a function that says "+1,204 / −310 lines" for a day, "" for a day
 * that src/data/lines.json does not know or on which nothing was written. */
export function linesByDay({ until, added, deleted }, text, locale) {
  const last = Date.parse(`${until}T12:00:00Z`);
  const minus = deleted.split(" ");
  const days = new Map(added.split(" ").map((plus, i) => [new Date(last - (minus.length - 1 - i) * 864e5).toISOString().slice(0, 10), [Number(plus), Number(minus[i])]]));
  return ({ date }) => {
    const [plus, less] = days.get(date) ?? [0, 0];
    if (!plus && !less) return "";
    return text.replace("{added}", `+${plus.toLocaleString(locale)}`).replace("{deleted}", `−${less.toLocaleString(locale)}`);
  };
}
