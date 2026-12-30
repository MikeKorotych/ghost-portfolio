// The HUD of the city: which card is on, how it is typed out, where the finger,
// the wheel and the keyboard lead. The 3D part is in scene.js.
import { dayNumber, GITHUB_USER, linesByDay, loadYear, loginOf, savedYear, skyline, weekAt, wording } from "./contributions.js";
import { extra, KEYS } from "./extras.js";
import { look } from "./look.js";
import saved from "./data/contributions.json";
import written from "./data/lines.json";

const root = document.documentElement;
const $ = (selector, scope = document) => scope.querySelector(selector);
const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const data = JSON.parse($("#city-data").textContent);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const touch = matchMedia("(pointer: coarse)").matches;
// a phone, whichever way it is held right now
const upright = innerWidth < Math.min(760, innerHeight) || (touch && Math.min(innerWidth, innerHeight) < 500);
const locale = root.lang === "uk" ? "uk-UA" : "en-US";
const words = wording(data.day, locale);
const linesOf = linesByDay(written, data.lines, locale);
const layout = upright ? "street" : "wide"; // see plan.js

const deck = $("#deck");
const cards = $$(".card", deck);
const nav = $$(".stations a");
const tip = $("#tip");
const productAt = (index) => index - 1; // the first card is the identity
const activity = cards.length - 1; // and the last one belongs to the city

let world = null;
let at = 0;

/** Card number → what the scene has to show. */
const scenery = (index) => {
  const product = productAt(index);
  if (product < 0) return { kind: "identity" };
  return product < data.products.length ? { kind: "product", product } : { kind: "activity" };
};

// ── typewriter ───────────────────────────────────────────────────────────────

let untype = () => {};
const NOISE = "ｱｳｶｷｹｻｼｽﾀﾂﾅﾆﾇﾊﾋﾎﾏﾐﾑﾒﾓﾔﾗﾘﾜ0189:=*+<>"; // half as wide as other kana, like the letters

/** When the browser first meets these signs it looks for a font that has them, and the scene
 * waits for that. So they are laid out once behind the veil, in every font of the cards. */
function meetNoise() {
  const fonts = new Set($$("*", deck).map((element) => getComputedStyle(element).font));
  const page = document.createElement("div");
  page.setAttribute("aria-hidden", "true");
  Object.assign(page.style, { position: "absolute", visibility: "hidden", whiteSpace: "nowrap" });
  for (const font of fonts) Object.assign(page.appendChild(document.createElement("div")), { textContent: NOISE }).style.font = font;
  document.body.append(page);
  page.getBoundingClientRect();
  page.remove();
}

/** Types a card out. The part still to come keeps its place in the layout, so
 * nothing jumps, and the original text nodes come back once they are done. */
function type(card) {
  untype();
  if (calm) return;
  const walker = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
  const queue = [];
  while (walker.nextNode()) if (walker.currentNode.data.trim() && !(extra.roll && walker.currentNode.parentNode.closest("[data-roll]"))) queue.push(walker.currentNode);
  const lines = queue.map((node) => {
    const box = document.createElement("span");
    const rest = document.createElement("span");
    rest.className = "untyped";
    rest.textContent = node.data;
    node.replaceWith(box);
    box.append("", rest);
    return { node, box, rest, typed: box.firstChild };
  });
  const speed = Math.max(2, Math.ceil(queue.reduce((sum, node) => sum + node.data.length, 0) / 45));
  let line = 0;
  let shown = 0;
  const finish = (l) => l.box.replaceWith(l.node);
  const timer = setInterval(() => {
    for (let budget = speed; budget > 0 && line < lines.length; ) {
      const l = lines[line];
      l.rest.classList.add("typing");
      const step = Math.min(budget, l.node.data.length - shown);
      shown += step;
      budget -= step;
      if (shown < l.node.data.length) {
        // the letters arrive as code and settle a moment later
        const settled = Math.max(0, shown - 3);
        l.typed.data = l.node.data.slice(0, settled) + l.node.data.slice(settled, shown).replace(/\S/g, () => NOISE[Math.floor(Math.random() * NOISE.length)]);
        l.rest.textContent = l.node.data.slice(shown);
        break;
      }
      finish(l);
      line += 1;
      shown = 0;
    }
    if (line === lines.length) untype();
  }, 20);
  untype = () => {
    clearInterval(timer);
    for (; line < lines.length; line++) finish(lines[line]);
    untype = () => {};
  };
}

/** A word turns into code for a moment and comes back, always of the same width. */
const scrambling = new WeakMap();
function scramble(element, ms = 320) {
  if (calm) return;
  scrambling.get(element)?.();
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) if (walker.currentNode.data.trim()) nodes.push([walker.currentNode, walker.currentNode.data]);
  const from = performance.now();
  const timer = setInterval(() => {
    const part = (performance.now() - from) / ms;
    if (part >= 1) return stop();
    for (const [node, text] of nodes) {
      const settled = Math.floor(text.length * part);
      node.data = text.slice(0, settled) + text.slice(settled).replace(/[^\s]/g, () => "0189:=*+<>#/|"[Math.floor(Math.random() * 13)]);
    }
  }, 34);
  const stop = () => {
    clearInterval(timer);
    scrambling.delete(element);
    for (const [node, text] of nodes) node.data = text;
  };
  scrambling.set(element, stop);
}

/** The number of contributions runs up from nothing. */
let rolling = 0;
function roll() {
  clearInterval(rolling);
  const element = $("#stat-total");
  const value = Number(element.dataset.value);
  if (!value || calm || !extra.roll) return;
  const from = performance.now();
  const step = () => {
    const part = Math.min(1, (performance.now() - from) / 1100);
    element.textContent = Math.round(value * (1 - (1 - part) ** 4)).toLocaleString(locale);
    if (part === 1) clearInterval(rolling);
  };
  step();
  rolling = setInterval(step, 30);
}

// ── cards ────────────────────────────────────────────────────────────────────

/** The part of the screen that the HUD leaves to the scene. */
function free() {
  const head = $(".head").getBoundingClientRect();
  const card = deck.getBoundingClientRect();
  const side = $(".stations").getBoundingClientRect();
  // the card is below the scene on phones and beside it on wide screens
  if (card.left < innerWidth / 3) return { left: 0, top: head.bottom, width: innerWidth, height: card.top - head.bottom };
  const left = side.right + 24;
  const bottom = $(".foot").getBoundingClientRect().top || innerHeight - 14; // no footer on low screens
  return { left, top: head.bottom, width: card.right - deck.offsetWidth - left - 24, height: bottom - head.bottom - 8 }; // the card may be turned
}

function mark() {
  const card = cards[at];
  root.classList.toggle("browsing", at > 0);
  nav.forEach((link, i) => {
    if (i === Number(card.dataset.station)) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  });
  history.replaceState(null, "", at ? `#${card.id}` : location.pathname + location.search);
}

let swapping = 0;
function go(index) {
  const next = (index + cards.length) % cards.length;
  if (next === at) return;
  at = next;
  world.go(scenery(at));
  if (guest && at !== activity) settle(null);
  mark();
  annotate();
  codes?.close();
  deck.classList.add("out");
  clearTimeout(swapping);
  swapping = setTimeout(
    () => {
      const before = deck.offsetHeight;
      cards.forEach((card, i) => (card.hidden = i !== at));
      deck.scrollTop = 0;
      const after = deck.offsetHeight;
      world.reframe(free());
      if (!calm && before !== after)
        deck.animate([{ height: `${before}px` }, { height: `${after}px` }], { duration: 380, easing: "cubic-bezier(0.16, 1, 0.3, 1)" });
      deck.classList.remove("out");
      type(cards[at]);
      if (scenery(at).kind === "activity") roll();
      const place = data.products[productAt(at)]?.place;
      $("#say").textContent = `${$("h2", cards[at]).textContent}${place ? `, ${place}` : ""}`;
    },
    calm ? 0 : 170,
  );
}

function listen() {
  nav.forEach((link, station) =>
    link.addEventListener("click", (event) => {
      event.preventDefault();
      if (Number(cards[at].dataset.station) !== station) go(cards.findIndex((card) => Number(card.dataset.station) === station));
    }),
  );
  $(".step").addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (button) go(at + Number(button.dataset.step));
  });
  addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.target.matches?.("input, textarea")) return; // the arrows belong to the text
    if (shortcut(event)) return event.preventDefault();
    // a card that does not fit scrolls with up and down
    const scrolls = deck.contains(event.target) && deck.scrollHeight > deck.clientHeight;
    if (event.key === "ArrowRight" || (event.key === "ArrowDown" && !scrolls)) go(at + 1);
    if (event.key === "ArrowLeft" || (event.key === "ArrowUp" && !scrolls)) go(at - 1);
  });
  let wheeled = 0;
  addEventListener(
    "wheel",
    (event) => {
      const turn = Math.abs(event.deltaY) > Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
      const inside = event.target.closest?.(".deck");
      if (inside && inside.scrollHeight > inside.clientHeight) return;
      if (event.timeStamp - wheeled < 900 || Math.abs(turn) < 12) return;
      wheeled = event.timeStamp;
      go(at + (turn > 0 ? 1 : -1));
    },
    { passive: true },
  );
  addEventListener("resize", () => {
    world.resize();
    world.reframe(free());
  });
  addEventListener("hashchange", () => {
    const index = cards.findIndex((card) => card.id === location.hash.slice(1));
    if (index >= 0) go(index);
  });
  listenToTilt();
  $("#replay").addEventListener("click", () => (world.playing ? world.stopReplay() : world.replay()));
  listenToCard();
  listenToCharts();
  listenToPlay();
  listenToGuests();
  for (const line of $$(".cmd")) line.addEventListener("click", () => extra.terminal && terminal(true));
  addEventListener("pointerover", (event) => {
    if (event.pointerType !== "mouse") return;
    const target = event.target.closest?.(".stations a, .foot a, .chip, .btn");
    if (!target || target.contains(event.relatedTarget)) return;
    if (extra.decode && !$(".untyped", target)) scramble(target);
  });
  let title = "";
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && extra.tab) {
      title = document.title;
      document.title = `▚ ${data.lost}`;
    } else if (title) {
      document.title = title;
      title = "";
      world.burst(0.8);
    }
  });
  // the other language opens at the same stop
  $(".head a[hreflang]").addEventListener("click", ({ currentTarget: link }) => {
    link.search = location.search;
    link.hash = at ? cards[at].id : "";
  });
  addEventListener("pointermove", (event) => {
    if (event.pointerType === "mouse" && !tip.hidden) putTip(event.clientX, event.clientY);
  });
}

// ── the keys and the terminal ────────────────────────────────────────────────

/** A product's site in a new tab; where the browser holds the tab back, in this one. */
function openSite(i) {
  const { url } = data.products[i];
  const tab = open(url, "_blank");
  if (tab) tab.opener = null;
  else location.assign(url);
}

/** The address with something changed in it; null takes it out. */
function address(name, value) {
  const next = new URL(location.href);
  if (value) next.searchParams.set(name, value);
  else next.searchParams.delete(name);
  return next;
}

/** The city is shown first, then it is built again. */
function replay() {
  const late = at === activity ? 0 : 900;
  go(activity);
  setTimeout(() => world.replay(), late);
}

/** By the place of the key, so it works in every layout. True if it was one. */
function shortcut({ code, target, repeat }) {
  if (repeat || target.matches?.("input, textarea")) return false;
  if (extra.terminal && code === "Backquote") return terminal(), true;
  if (code === "Escape" && world.near) return world.comeUp(false), true;
  if (!extra.keys) return false;
  const number = /^(?:Digit|Numpad)(\d)$/.exec(code)?.[1];
  if (number && Number(number) < cards.length) return go(Number(number)), true;
  if (code === "KeyR") return replay(), true;
  if (code !== "Space" || !world.playing || !extra.scrub || target.closest?.("a, button, summary")) return false;
  return pause(), true;
}

let shell = null;
async function terminal(on) {
  if (!shell) {
    const { createTerminal } = await import("./terminal.js");
    const contacts = $$("#identity .contacts a").map(({ textContent, href }) => ({ name: textContent, href }));
    shell ??= createTerminal({
      texts: data.terminal,
      shell: {
        products: data.products,
        contacts,
        has: (command) => extra[command === "city" ? "guest" : command] ?? true,
        who: [$("h1").dataset.text, $(".who p").textContent, ...$$("#identity dt").map((dt) => `${dt.textContent}: ${dt.nextElementSibling.textContent}`)],
        stats: () => numbers.map(({ title, text }) => [title, text]),
        go: (id) => go(cards.findIndex((card) => card.id === id)),
        site: openSite,
        // what is to be watched is not covered by the terminal
        replay: () => (terminal(false), replay()),
        city: (login, say) => (login ? visit(login, say) : guest && settle(null)),
        rain: () => world.storm(),
        close: () => terminal(false),
      },
    });
  }
  const wanted = on ?? !shell.open;
  shell.toggle(wanted);
}

// ── numbers beside the head ──────────────────────────────────────────────────

let numbers = []; // [{ title, text }]
let callouts = null;

function count(year) {
  const added = written.added.split(" ").reduce((sum, n) => sum + Number(n), 0);
  const short = new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 });
  const last = words.day(year.days[year.days.length - 1]);
  numbers = [
    { title: data.callouts.active, text: data.callouts.of.replace("{n}", year.days.filter((day) => day.count).length).replace("{all}", year.days.length) },
    { title: year.live ? data.callouts.today : last.date, text: last.count },
    { title: data.callouts.lines, text: data.callouts.written.replace("{n}", short.format(added)) },
  ];
}

let faced = false; // the opening is over, there is a face to point at
/** Only where there is room between the screens, and only at the first stop. */
async function annotate(delay) {
  const wanted = extra.callouts && faced && at === 0 && layout === "wide" && free().width > 560 && numbers.length > 0;
  if (!callouts && !wanted) return;
  if (!callouts) {
    const { createCallouts } = await import("./callouts.js");
    callouts ??= createCallouts({ world, scramble });
  }
  callouts.set(numbers);
  callouts.show(wanted && at === 0, delay);
}

// ── tilting the phone ────────────────────────────────────────────────────────

/** The scene leans the way the phone does. iOS wants to be asked, by a tap. */
function listenToTilt() {
  const sensor = window.DeviceOrientationEvent;
  if (!sensor || !touch || calm) return;
  let rest = null; // how the phone is usually held; it follows slowly
  const lean = ({ beta, gamma }) => {
    if (beta === null) return;
    const turned = screen.orientation?.angle ?? window.orientation ?? 0;
    const [x, y] = turned === 90 ? [beta, -gamma] : Math.abs(turned) === 90 || turned === 270 ? [-beta, gamma] : [gamma, beta];
    rest ??= { x, y };
    rest.x += (x - rest.x) * 0.01;
    rest.y += (y - rest.y) * 0.01;
    const part = (angle) => Math.min(1, Math.max(-1, angle / 18));
    world.tilt(part(x - rest.x), part(y - rest.y));
  };
  const on = () => addEventListener("deviceorientation", lean);
  if (!sensor.requestPermission) return on();
  const button = $("#tilt");
  button.hidden = false;
  button.addEventListener("click", async () => {
    button.hidden = true;
    if ((await sensor.requestPermission().catch(() => "denied")) === "granted") on();
  });
}

// ── the day under the cursor or the finger ───────────────────────────────────

function putTip(x, y) {
  const w = tip.offsetWidth / 2 + 8;
  tip.style.left = `${Math.min(innerWidth - w, Math.max(w, x))}px`;
  tip.style.top = `${Math.max(60, y - 18)}px`;
}

/** What a click on the screen under the cursor would do. */
function showHint(i, x, y) {
  if (i < 0 || !extra.hint) {
    if (tip.dataset.hint) tip.hidden = true;
    delete tip.dataset.hint;
    return;
  }
  const { name, url } = data.products[i];
  const own = productAt(at) === i;
  tip.hidden = false;
  tip.dataset.hint = "yes";
  tip.textContent = own ? data.hint.open.replace("{host}", new URL(url).host.replace("www.", "")) : data.hint.show.replace("{name}", name);
  putTip(x, y);
}

/** The date and the sum so far, while the year is played again. */
function showPlay(days) {
  const box = $("#playing");
  $("#replay").textContent = days ? data.replay.stop : data.replay.play;
  box.hidden = !days;
  if (!days) return;
  const last = days[days.length - 1];
  const { date, count: sum } = words.day({ date: last.date, count: days.reduce((all, day) => all + day.count, 0) });
  $("b", box).textContent = `${date} ${last.date.slice(0, 4)}`;
  $("span", box).textContent = sum;
  $("u", box).style.width = `${(days.length / 364) * 100}%`;
}

const pause = () => $("#playing").classList.toggle("held", world.hold(!world.held));

/** The line under the date can be taken and moved. */
function listenToPlay() {
  const line = $("#playing i");
  const seek = ({ clientX }) => {
    const { left, width } = line.getBoundingClientRect();
    world.seek((clientX - left) / width);
  };
  line.addEventListener("pointerdown", (event) => {
    if (!extra.scrub) return;
    line.setPointerCapture(event.pointerId);
    world.hold(true);
    seek(event);
  });
  line.addEventListener("pointermove", (event) => line.hasPointerCapture(event.pointerId) && seek(event));
  line.addEventListener("lostpointercapture", () => $("#playing").classList.toggle("held", world.hold(false)));
}

/** Puts lines of text into the tip: [tag, text], the empty ones are left out. */
function fillTip(x, y, lines) {
  delete tip.dataset.hint;
  tip.textContent = "";
  for (const [tag, text] of lines) if (text) tip.appendChild(document.createElement(tag)).textContent = text;
  tip.hidden = false;
  putTip(x, y);
}

function showDay(day, x, y) {
  if (!day) {
    tip.hidden = true;
    return;
  }
  const { date, count } = words.day(day);
  const today = extra.site && year.live && day === year.days[year.days.length - 1];
  const born = guest ? [] : data.products.filter((product) => product.born === day.date).map((product) => `▲ ${product.name}: ${data.born.first.toLowerCase()}`);
  fillTip(x, y, [
    ["b", count],
    ["span", guest ? "" : linesOf(day)],
    ["small", date],
    ["em", today ? data.building : ""],
    ["small", today && !world.near ? data.closer : ""],
    ...born.map((text) => ["em", text]),
  ]);
}

/** The charts of the cards and the best day point into the city. */
function listenToCharts() {
  for (const chart of $$(".born svg")) {
    let week = null;
    const bars = chart.getElementsByTagName("rect");
    const leave = () => {
      if (week === null) return;
      bars[week]?.classList.remove("at");
      week = null;
      tip.hidden = true;
      world.week(null);
    };
    chart.addEventListener("pointermove", ({ clientX }) => {
      if (!extra.linked || !year) return;
      const { left, width, top } = chart.getBoundingClientRect();
      const next = weekAt((clientX - left) / width);
      if (next !== week) {
        bars[week]?.classList.remove("at");
        bars[next]?.classList.add("at");
        week = next;
        world.week(week);
      }
      const { date, count } = words.week(year.days.slice(week * 7, week * 7 + 7));
      fillTip(clientX, top + 8, [["b", count], ["small", date]]);
    });
    for (const name of ["pointerleave", "pointercancel"]) chart.addEventListener(name, leave);
  }
  const best = $(".best");
  const light = () => extra.linked && year && world.spot(year.best);
  best.addEventListener("click", light);
  best.addEventListener("pointerenter", ({ pointerType }) => pointerType === "mouse" && light());
  best.addEventListener("pointerleave", ({ pointerType }) => pointerType === "mouse" && world.spot(-1));
}

// ── GitHub ───────────────────────────────────────────────────────────────────

let home = null; // the author's year
let year = null; // the one the city stands for: { days, total, live, best: its number }
let guest = null; // whose it is, if not the author's

/** The last card speaks about this year. */
function tell(next, login) {
  const { days, total } = next;
  const best = days.reduce((a, b) => (b.count > a.count ? b : a));
  year = { ...next, best: days.indexOf(best) };
  untype();
  $("#stat-total").textContent = total.toLocaleString(locale);
  $("#stat-total").dataset.value = total;
  $("#stat-best").textContent = `${best.count.toLocaleString(locale)} (${words.day(best).date})`;
  Object.assign($(".source a"), { href: `https://github.com/${login}`, textContent: `github.com/${login}` });
  world.today(next.live ? { title: data.callouts.today, count: words.day(days[days.length - 1]).count, text: data.building } : null);
}

async function fetchCity() {
  try {
    home = { ...(await loadYear()), live: true };
  } catch {
    home = savedYear(saved);
    const note = $("#saved");
    note.textContent = data.saved.replace("{date}", words.day(home.days[home.days.length - 1]).date);
    note.hidden = false;
  }
  const { days } = home;
  tell(home, GITHUB_USER);
  count(home);
  annotate();
  for (const box of $$(".born")) $("svg", box).innerHTML = skyline(days, box.dataset.born);
  for (const box of $$(".born")) {
    const age = data.born.day.replace("{n}", dayNumber(box.dataset.born).toLocaleString(locale));
    $(".age", box).textContent = box.dataset.born < days[0].date ? `${age}, ${data.born.early}` : age;
  }
  await world.setDays(days);
}

// ── the city of a visitor ────────────────────────────────────────────────────

const guests = $("#guest");
const reply = (text = "") => Object.assign($(".answer", guests), { textContent: text, hidden: !text });
const ownText = $("#city-text").textContent;

/** The towers, the card and the address change their owner; null: the author is back. */
function settle(login, next = home) {
  guest = login;
  root.classList.toggle("visiting", Boolean(login));
  tell(next, login ?? GITHUB_USER);
  $("#city-text").textContent = login ? data.guest.text.replace("{login}", login) : ownText;
  const [ask, tools] = $$(".line", guests);
  ask.hidden = $("label", guests).hidden = Boolean(login);
  tools.hidden = !login;
  reply();
  history.replaceState(null, "", address("city", login));
  world.become(login ? next.days : null);
  if (at === activity) roll();
}

let wish = 0; // only the latest one comes true
/** Builds the city of a login; `say` hears how it goes. */
async function visit(text, say = reply) {
  const mine = ++wish;
  const login = loginOf(text);
  if (!login) return say(data.guest.wrong);
  const speak = (key) => mine === wish && say(data.guest[key].replace("{login}", login));
  if (login.toLowerCase() === GITHUB_USER.toLowerCase()) return guest && settle(null);
  speak("busy");
  let next;
  try {
    next = { ...(await loadYear(login)), live: true };
  } catch (error) {
    return speak(error.status === 404 ? "none" : "silent");
  }
  if (!next.days.some((day) => day.count)) return speak("empty");
  await world.grown;
  if (mine !== wish) return;
  go(activity);
  settle(login, next);
  if (say !== reply) speak("done");
}

function listenToGuests() {
  const field = $("#login");
  guests.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!field.value.trim()) return field.focus();
    await visit(field.value);
    if (guest && guests.contains(document.activeElement)) $("#home").focus({ preventScroll: true });
  });
  field.addEventListener("keydown", ({ key }) => key === "Escape" && field.blur());
  $("#home").addEventListener("click", () => settle(null));
  $("#share").addEventListener("click", async ({ currentTarget }) => {
    if (touch && navigator.share) return navigator.share({ url: location.href }).catch(() => {}); // they changed their mind
    try {
      await navigator.clipboard.writeText(location.href);
      currentTarget.textContent = data.guest.copied;
      setTimeout(() => (currentTarget.textContent = data.guest.share), 1600);
    } catch {
      reply(location.href);
    }
  });
}

// ── the codes for a phone ────────────────────────────────────────────────────

let codes = null;
async function addCodes() {
  const { createCodes } = await import("./codes.js");
  const list = data.products.map(({ url, phone }, i) => phone && { url, box: $(".btns", cards[i + 1]) });
  codes = createCodes({ list: list.filter(Boolean), texts: data.qr });
}

// ── the author's panel ───────────────────────────────────────────────────────

/** Some of the improvements live in the style sheet. */
function dress() {
  for (const key of KEYS) root.classList.toggle(`no-${key}`, !extra[key]);
  if (!extra.pane) deck.style.transform = "";
}

async function tune({ openTuner }) {
  let { sharp, aboveSize } = look;
  let { poster } = extra;
  const redraw = () => {
    if (poster === extra.poster) return;
    poster = extra.poster;
    world.loadScreens(Math.max(0, productAt(at)) % data.products.length);
  };
  const isProduct = () => at > 0 && at < activity;
  const toProduct = () => isProduct() || go(1);
  const later = (work, ms) => setTimeout(work, ms);
  const nextShots = () => {
    const far = !isProduct();
    toProduct();
    later(() => world.turnPage(), far ? 3200 : 0);
  };
  openTuner({
    changed() {
      root.style.setProperty("--card-solid", look.card);
      root.style.setProperty("--card-blur", `${look.cardBlur}px`);
      if (sharp !== look.sharp) world.resize();
      if (aboveSize !== look.aboveSize) world.refit();
      else world.reframe(); // the bend of the glass moves things
      ({ sharp, aboveSize } = look);
    },
    switched() {
      dress();
      redraw();
      world.refit();
      annotate(300);
      if (!extra.replay) world.stopReplay();
      if (!extra.terminal && shell?.open) terminal(false);
      if (!extra.hint) showHint(-1);
      if (!extra.guest && guest) settle(null);
      if (!extra.qr) codes?.close();
    },
    /** Leads to the place where an improvement can be seen, and starts it. */
    show: {
      calmer() {
        toProduct();
        return "blink";
      },
      tidy() {
        go(activity);
        return "blink";
      },
      phosphor: () => go(at + 1 > activity ? 0 : at + 1),
      symbols() {
        go(0);
        return "blink";
      },
      birth: () => location.assign(location.pathname + location.search),
      pane: () => "blink",
      site() {
        const far = at !== activity;
        go(activity);
        later(() => world.comeUp(!world.near), far ? 5200 : 0);
      },
      acts: () => (isProduct() ? world.act() : go(1)),
      scatter() {
        go(0);
        later(() => go(1), 2400);
        later(() => go(0), 5600);
      },
      billboards: () => go(activity),
      slides: nextShots,
      cipher: nextShots,
      dive() {
        const far = !isProduct();
        toProduct();
        later(() => world.dive(), far ? 2400 : 0);
      },
      guest() {
        go(activity);
        $("#login").value = "torvalds";
        later(() => visit("torvalds"), 900);
      },
      linked() {
        toProduct();
        for (let w = 0; w <= 52; w++) later(() => world.week(w < 52 ? w : null), 1200 + w * 55);
      },
      scrub: replay,
      qr() {
        if (at !== 1) go(1);
        later(() => codes?.buttons[0].click(), 900);
      },
      far() {
        go(0);
        return "blink";
      },
      lantern: () => go(activity),
      ping() {
        go(activity);
        later(() => world.ping(), 1400);
      },
      runner: () => go(isProduct() ? (at % data.products.length) + 1 : 1),
      replay,
      drift: () => world.drift(),
      callouts() {
        go(0);
        callouts?.show(false);
        annotate(1200);
      },
      depth: () => isProduct() || go(2),
      poster() {
        go(1);
        return "blink";
      },
      hint: () => isProduct() || go(2),
      rim() {
        deck.classList.add("out");
        later(() => deck.classList.remove("out"), 200);
      },
      decode: () => $$(".stations a, .foot a").forEach((link) => scramble(link, 700)),
      roll() {
        go(activity);
        later(roll, 250);
      },
      terminal: () => terminal(true),
      contact: () => go(activity),
      tab() {
        const title = document.title;
        document.title = `▚ ${data.lost}`;
        later(() => (document.title = title), 2500);
      },
    },
  });
}

// ── the card lies behind the same glass ─────────────────────────────────────

const AWAY = 1100; // how far the eye of its perspective is, in pixels
const plate = { near: 0, at: false, turn: 0 };
const shaken = {};
/** The browser looks through the whole page after such a change, so only when there is one. */
function shake(name, value) {
  const next = value.toFixed(1);
  if (shaken[name] === next) return;
  shaken[name] = next;
  root.style.setProperty(name, next);
}
/** The scene draws the plate under the words, so it asks for its place in every frame. */
function plateNow(mix, glitch) {
  if (!extra.pane) return null;
  // it is turned a little to the visitor's side, like the other screens, and comes round to be read
  plate.near += ((plate.at ? 1 : 0) - plate.near) * mix(7);
  const lean = layout === "wide" ? look.paneTurn * (1 - plate.near) : 0;
  const turn = lean < 0.02 ? 0 : lean;
  if (Math.abs(turn - plate.turn) > 0.01 || (turn === 0 && plate.turn)) {
    plate.turn = turn;
    deck.style.transform = turn ? `perspective(${AWAY}px) rotateY(${-turn.toFixed(2)}deg)` : "";
  }
  // what shakes the tube shakes the words too
  shake("--tube", look.paneTube * (1 - 0.85 * plate.near) + Math.min(2, glitch * 1.8));
  shake("--tube-all", look.paneTube + Math.min(2, glitch * 1.8));
  // it turns around its right side, so that one stays where it is
  const { right, top, bottom } = deck.getBoundingClientRect();
  const [w, h] = [deck.offsetWidth, bottom - top];
  const a = (plate.turn * Math.PI) / 180;
  const far = AWAY / (AWAY + w * Math.sin(a));
  const left = right - w * Math.cos(a) * far;
  const [up, down] = [-1, 1].map((side) => (top + bottom) / 2 + ((side * h) / 2) * far);
  return { corners: [[left, up], [right, top], [right, bottom], [left, down]], size: [w, h], near: plate.near, out: deck.classList.contains("out"), rim: extra.rim };
}
/** Whether the focus came from the keyboard. Safari before 15.4 cannot tell, and says so with an error. */
function byKeyboard(node) {
  try {
    return node.matches(":focus-visible");
  } catch {
    return true;
  }
}
function listenToCard() {
  deck.addEventListener("pointerenter", ({ pointerType }) => (plate.at = pointerType === "mouse"));
  deck.addEventListener("pointerleave", () => (plate.at = false));
  deck.addEventListener("focusin", ({ target }) => (plate.at = byKeyboard(target)));
  deck.addEventListener("focusout", () => (plate.at = false));
}

// ── boot ─────────────────────────────────────────────────────────────────────

const PATIENCE = 12000; // a very slow line gets the scene with what has come by then

/** Every line stands for something the site waits for: the next one comes when
 * that is there, but not so fast that it could not be read. */
async function boot(steps) {
  const skipped = new Promise((resolve) => ["pointerdown", "keydown"].forEach((name) => addEventListener(name, resolve, { once: true })));
  const late = wait(PATIENCE);
  for (const step of steps) step.catch(() => {}); // the first one that fails is heard below
  await steps[0]; // without the scene there is nothing to show; the head of the page knows how long to wait
  for (const [i, text] of data.boot.entries()) {
    $("#boot-text").textContent = text;
    $("#boot-fill").style.width = `${((i + 0.5) / data.boot.length) * 100}%`;
    await Promise.all([Promise.race([steps[i], late]), Promise.race([wait(calm ? 30 : 200), skipped])]);
  }
  $("#boot-fill").style.width = "100%";
}

/** The letters that are painted into the scene. */
const fontsOf = (family) => Promise.race([Promise.all(["Ab09", "Їж"].map((text) => document.fonts.load(`16px ${family}`, text))), wait(3000)]).catch(() => {});

export async function start() {
  const linked = cards.findIndex((card) => card.id === location.hash.slice(1));
  const invited = new URLSearchParams(location.search).get("city"); // to the city of somebody
  at = invited ? activity : Math.max(0, linked);

  // the author's own tool: a checkbox for every improvement, a slider for every number
  const author = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) || new URLSearchParams(location.search).has("tune");
  const tuning = author ? import("./tune.js") : null;

  const { fontFamily } = getComputedStyle(document.body);
  const scene = Promise.all([import("./scene.js"), fontsOf(fontFamily)]).then(async ([{ createWorld }]) => {
    (await tuning)?.restore();
    dress();
    world = createWorld({
      canvas: $("#scene"),
      products: data.products,
      font: fontFamily,
      calm,
      touch,
      layout,
      locale,
      months: Array.from({ length: 12 }, (_, m) => new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" }).format(Date.UTC(2026, m, 15)).replace(".", "")),
      on: {
        step: (dir) => go(at + dir),
        product: (i) => go(i + 1),
        open: openSite,
        day: showDay,
        over: showHint,
        replay: showPlay,
        faced() {
          faced = true;
          annotate(100);
        },
        plate: plateNow,
      },
    });
  });
  const screens = scene.then(() => world.loadScreens(Math.min(Math.max(0, productAt(at)), data.products.length - 1)));
  const head = scene.then(() => world.modelled);
  const days = scene.then(fetchCity);
  days.then(() => invited && extra.guest && visit(invited)).catch(console.warn);
  const year = Promise.race([days.catch(console.warn), wait(5000)]); // GitHub may take its time: then the towers grow later
  await boot([scene, screens, head, year, Promise.all([screens, head, year]).then(() => world.warmUp())]);
  if (!root.classList.contains("live")) return; // it took too long, the page is plain by now

  cards.forEach((card, i) => (card.hidden = i !== at));
  deck.scrollTop = 0; // the browser scrolled to the card in the address
  $(".step").hidden = false;
  mark();
  listen();
  // the first time all of this is painted takes a while, so that happens under a veil
  root.classList.add("ready", "veiled");
  world.reframe(free());
  if (!calm) meetNoise();
  if (tuning) await tune(await tuning);
  await world.start(scenery(at));
  root.classList.remove("veiled");
  if (!upright && !touch) addCodes();

  const clock = $("#clock");
  const tick = () => (clock.textContent = new Date().toLocaleTimeString("en-GB"));
  tick();
  setInterval(tick, 1000);
  if (calm) return;
  const name = $(".glitchable");
  setInterval(() => {
    name.classList.add("glitching");
    setTimeout(() => name.classList.remove("glitching"), 180 + Math.random() * 220);
  }, 4200);
}
