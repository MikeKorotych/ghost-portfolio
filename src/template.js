// The neon city. The HTML is a plain readable page with all
// texts and links; main.js turns it into a HUD over the scene when it can.
import { GITHUB_USER, savedYear, skyline } from "./contributions.js";
import { CONTACTS, LANGS, PRODUCTS, paths } from "./content/site.js";
import { esc, external, fill } from "./html.js";

const EMAIL = "mailto:mixakievchanen@gmail.com";
const KANJI = ["身元", "製品", "活動記録"];

const row = ([name, value], key) => `<div class="${key}"><dt>${name}</dt><dd>${value}</dd></div>`;

/** The same hint in two wordings, CSS shows the one for the visitor's pointer. */
const howTo = ({ mouse, touch }) => `<span class="for-mouse">${esc(mouse)}</span><span class="for-touch">${esc(touch)}</span>`;

const contacts = [...CONTACTS, { name: "Email", href: EMAIL }]
  .map((c) => `<li><a href="${c.href}"${c.href === EMAIL ? "" : ` ${external}`}>${esc(c.name)}</a></li>`)
  .join("");

function card({ id, station, t, count = "", body }) {
  return `
  <section class="card" id="${id}" data-station="${station}">
    <p class="where">${esc(t.stations[station])} <span lang="ja">// ${KANJI[station]}</span>${count && ` <b>${count}</b>`}</p>
    ${body}
  </section>`;
}

/** When it all began: the date and its place in the year. hud.js adds the age. */
function birth(p, t, days) {
  const date = new Date(`${p.born}T12:00:00Z`).toLocaleDateString(t.numbers, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).replace(/\sр\.$/, "");
  return `<div class="born" data-born="${p.born}">
      <p><span>${esc(t.born.first)}</span> <time datetime="${p.born}">${esc(date)}</time></p>
      <svg viewBox="0 0 220 33" preserveAspectRatio="none" aria-hidden="true">${skyline(days, p.born)}</svg>
      <p class="age in-scene"></p>
    </div>`;
}

/** The line over a card: what one would type to get it. A click opens the terminal. */
const command = (t, text, added = "") => `<button type="button" class="cmd in-scene${added}" aria-label="${esc(t.terminal.label)}">~/ghost $ ${text}</button>`;

function product(p, i, t, days) {
  const text = t.products[p.key];
  const buttons = p.buttons
    .map((b, n) => `<a class="btn${n ? "" : " main"}" data-os="${b.os}" href="${b.href}" ${external}>${esc(t.buttons[b.label])}</a>`)
    .join("");
  return card({
    id: p.id,
    station: 1,
    t,
    count: `${i + 1}/${PRODUCTS.length}`,
    body: `${command(t, `open ${p.id}`)}
    <h2>${esc(text.name)}</h2>
    <p>${esc(text.line)}</p>
    <p class="facts">${text.facts.map((f) => `<span>${esc(f)}</span>`).join(" ")}</p>
    ${birth(p, t, days)}
    <div class="btns">${buttons}</div>`,
  });
}

export function city(t, year) {
  const other = LANGS.find((l) => l !== t.lang);
  const { days } = savedYear(year);
  const total = year.total.toLocaleString(t.numbers).replace(/\s/g, "\u00a0");
  const best = Math.max(...year.counts.split(" ").map(Number));

  // everything main.js needs, so it never has to import the texts
  const data = {
    boot: t.boot,
    saved: t.activity.saved,
    day: t.day,
    lines: t.lines,
    born: t.born,
    replay: t.replay,
    hint: t.hint,
    building: t.building,
    closer: t.closer,
    guest: t.guest,
    qr: t.qr,
    callouts: t.callouts,
    lost: t.lost,
    terminal: t.terminal,
    products: PRODUCTS.map((p, i) => ({
      id: p.id,
      name: t.products[p.key].name,
      tag: t.products[p.key].tag,
      hook: t.products[p.key].hook,
      line: t.products[p.key].line,
      accent: p.accent,
      url: p.url,
      phone: Boolean(p.phone),
      icon: p.icon,
      born: p.born,
      place: `${i + 1}/${PRODUCTS.length}`,
      shots: (p.shots[t.lang] ?? p.shots.uk).map((name) => `/art/shots/${name}.webp`),
    })),
  };

  return `
<canvas id="scene" aria-hidden="true"></canvas>
<div class="corners" id="corners" aria-hidden="true"><i></i><i></i><i></i><i></i></div>

<header class="head">
  <div class="who">
    <h1 class="glitchable" data-text="${esc(t.name)}">${esc(t.name)}</h1>
    <p>${esc(t.role)}</p>
  </div>
  <p class="net" aria-hidden="true">NET: <b>LIVE</b><br><span id="clock">--:--:--</span></p>
  <button class="chip" id="tilt" type="button" aria-label="${esc(t.tiltLabel)}" hidden>${esc(t.tilt)}</button>
  <a class="chip" href="${paths[other]}" lang="${other}" hreflang="${other}">${other === "en" ? "ENG" : "УКР"}</a>
</header>

<main class="deck" id="deck">
  <div class="step" hidden>
    <button type="button" data-step="-1" aria-label="${esc(t.prev)}"><span aria-hidden="true">◀</span></button>
    <button type="button" data-step="1" aria-label="${esc(t.next)}"><span aria-hidden="true">▶</span></button>
  </div>
  ${card({
    id: "identity",
    station: 0,
    t,
    body: `${command(t, "whoami", " added")}
    <h2 class="sr">${esc(t.fullName)}</h2>
    <dl>${["base", "stack", "shipped"].map((key) => row(t.identity[key].map((text) => esc(fill(text, { n: PRODUCTS.length }))), key)).join("")}</dl>
    <p>${esc(t.identity.text)} <span class="in-scene">${howTo(t.identity)}</span></p>
    <ul class="contacts" aria-label="${esc(t.identity.contacts)}">${contacts}</ul>`,
  })}
  ${PRODUCTS.map((p, i) => product(p, i, t, days)).join("")}
  ${card({
    id: "activity",
    station: 2,
    t,
    body: `${command(t, "stats", " added")}
    <h2 class="sr">GitHub</h2>
    <dl>${[
      ["source", t.activity.source, `<a href="https://github.com/${GITHUB_USER}" ${external}>github.com/${GITHUB_USER}</a>`],
      ["period", t.activity.period, esc(t.activity.year)],
      ["total", t.activity.total, `<b id="stat-total" data-roll>${total}</b>`],
      ["best", t.activity.best, `<b id="stat-best">${best}</b>`],
    ]
      .map(([key, name, value]) => row([esc(name), value], key))
      .join("")}</dl>
    <p id="saved" hidden></p>
    <p class="in-scene"><span id="city-text">${esc(t.activity.text)}</span> <span class="more">${esc(t.activity.more)}</span></p>
    <p class="hint in-scene">${howTo(t.activity)}</p>
    <form class="guest in-scene" id="guest">
      <label for="login">${esc(t.guest.label)}</label>
      <p class="line"><input id="login" type="text" placeholder="${esc(t.guest.login)}" maxlength="80" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" required><button class="btn" type="submit">${esc(t.guest.go)}</button></p>
      <p class="line" hidden><button class="btn" id="share" type="button">${esc(t.guest.share)}</button><button class="btn" id="home" type="button">${esc(t.guest.home)}</button></p>
      <p class="answer" role="status" hidden></p>
    </form>
    <div class="btns">
      <a class="btn main ask" href="${CONTACTS[0].href}" ${external}>${esc(t.contact)}</a>
      <button class="btn in-scene" id="replay" type="button">${esc(t.replay.play)}</button>
    </div>`,
  })}
</main>

<nav class="stations" aria-label="${esc(t.navLabel)}">
  ${["identity", PRODUCTS[0].id, "activity"].map((id, i) => `<a href="#${id}"><span aria-hidden="true">0${i + 1}</span> ${esc(t.stations[i])}</a>`).join("\n  ")}
  <p class="keys" aria-hidden="true">${t.keys.map(([key, what]) => `<span><b>${esc(fill(key, { n: PRODUCTS.length }))}</b> ${esc(what)}</span>`).join(" ")}</p>
</nav>

<footer class="foot"><ul class="contacts" aria-label="${esc(t.identity.contacts)}">${contacts}</ul></footer>

<div class="playing" id="playing" aria-hidden="true" hidden><b></b><span></span><i><u></u></i></div>

<div class="tip" id="tip" role="status" hidden></div>
<p class="sr" id="say" aria-live="polite"></p>

<div class="boot" id="boot" aria-hidden="true"><div><p id="boot-text">${esc(t.boot[0])}</p><i><b id="boot-fill"></b></i></div></div>
<script type="application/json" id="city-data">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;
}
