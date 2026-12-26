// The panel with a checkbox for every improvement of extras.js and a slider for
// every number of look.js. It is a tool for the author, not a part of the site:
// hud.js loads it on localhost or with ?tune.
import "./tune.css";
import { EARLIER, FRESH, KEPT, KEYS, START, extra } from "./extras.js";
import { DEFAULTS, FIRST, SETTINGS, look } from "./look.js";

const STORE = "ghost-look";
const EXTRAS = "ghost-extras-5"; // { key: true or false }, what was switched by hand; a new number for a new round
const make = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const button = (textContent, onclick, more = {}) => make("button", { type: "button", textContent, onclick, ...more });

function saved(name, empty) {
  try {
    return JSON.parse(localStorage.getItem(name)) ?? empty;
  } catch {
    return empty;
  }
}

/** What was chosen here before; called before the first frame. */
export function restore() {
  take(saved(STORE, {}));
  const mine = saved(EXTRAS, {});
  for (const key of KEYS) extra[key] = mine[key] ?? START[key];
}

/** Only known names and real numbers get in, whatever was pasted. */
function take(numbers) {
  for (const [key, value] of Object.entries(numbers)) if (key in DEFAULTS && Number.isFinite(value)) look[key] = value;
}
const changed = () => Object.fromEntries(Object.entries(look).filter(([key, value]) => value !== DEFAULTS[key]));

/** A slider with its name and its number for everything in look.js. */
function sliders(tell) {
  const rows = new Map();
  const settings = Object.fromEntries(Object.values(SETTINGS).flatMap((group) => Object.entries(group)));
  const show = () => {
    for (const [key, { slider, number, row }] of rows) {
      slider.value = number.value = look[key];
      row.classList.toggle("moved", look[key] !== DEFAULTS[key]);
    }
    localStorage.setItem(STORE, JSON.stringify(changed()));
    tell();
  };
  const set = (key, value) => {
    if (!Number.isFinite(value)) return;
    look[key] = value;
    show();
  };
  const row = (key) => {
    const [, min, max, step, name] = settings[key];
    const slider = make("input", { type: "range", min, max, step });
    const number = make("input", { type: "number", min, max, step });
    slider.setAttribute("aria-label", name);
    number.setAttribute("aria-label", `${name}, число`);
    slider.addEventListener("input", () => set(key, slider.valueAsNumber));
    number.addEventListener("change", () => set(key, number.valueAsNumber));
    const node = make("div", { className: "knob" }, button(name, () => set(key, DEFAULTS[key]), { title: "Вернуть как было" }), slider, number);
    rows.set(key, { slider, number, row: node });
    return node;
  };
  return { row, show };
}

/** The checkboxes, and the switch that shows the site without the latest round. */
function compare({ switched, show, say, row }) {
  const chosen = { ...extra };
  let before = false;
  const boxes = new Map();
  const [was, now] = ["Было", "Стало"].map((textContent) => button(textContent));

  const apply = () => {
    for (const key of KEYS) {
      extra[key] = chosen[key] && (!before || EARLIER.includes(key));
      const box = boxes.get(key);
      box.checked = chosen[key];
      box.closest(".extra").classList.toggle("off", !chosen[key]);
    }
    localStorage.setItem(EXTRAS, JSON.stringify(Object.fromEntries(KEYS.filter((key) => chosen[key] !== START[key]).map((key) => [key, chosen[key]]))));
    was.setAttribute("aria-pressed", String(before));
    now.setAttribute("aria-pressed", String(!before));
    fresh.classList.toggle("before", before);
    switched();
  };
  const flip = (to) => {
    before = to;
    apply();
  };
  was.addEventListener("click", () => flip(true));
  now.addEventListener("click", () => flip(false));
  addEventListener("keydown", (event) => {
    if (event.code === "KeyB" && !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey && !event.target.matches?.("input, textarea")) flip(!before);
  });

  /** Things without a scene of their own blink: without, with, without, with. */
  let blinking = 0;
  const blink = (key) => {
    clearInterval(blinking);
    let left = 4;
    const step = () => {
      left -= 1;
      extra[key] = left % 2 === 0;
      switched();
      if (left <= 0) {
        clearInterval(blinking);
        apply();
      }
    };
    step();
    blinking = setInterval(step, 900);
  };

  const all = (keys, on) => {
    before = false;
    for (const key of keys) chosen[key] = on;
    apply();
  };
  const takeExtras = (mine) => {
    before = false;
    for (const key of KEYS) chosen[key] = typeof mine[key] === "boolean" ? mine[key] : START[key];
    apply();
  };
  const play = (key, [name, about]) => {
    chosen[key] = true;
    before = false;
    apply();
    say(`${name}. ${about}`);
    if (!show[key] || show[key]() === "blink") blink(key);
  };
  const item = ([key, texts]) => {
    const [name, about, knobs = []] = texts;
    const box = make("input", { type: "checkbox" });
    boxes.set(key, box);
    box.addEventListener("change", () => {
      chosen[key] = box.checked;
      before = false;
      apply();
    });
    const demo = button("▶", () => play(key, texts), { title: "Показать" });
    demo.setAttribute("aria-label", `Показать: ${name}`);
    return make("div", { className: "extra" }, make("div", { className: "line" }, make("label", {}, box, make("span", {}, make("b", { textContent: name }), make("small", { textContent: about }))), demo), ...knobs.map(row));
  };
  const list = (title, groups, open) =>
    make(
      "details",
      { open, className: "extras" },
      make("summary", { textContent: title }),
      make("div", { className: "bar" }, button("Включить все", () => all(Object.values(groups).flatMap(Object.keys), true)), button("Выключить все", () => all(Object.values(groups).flatMap(Object.keys), false))),
      ...Object.entries(groups).map(([name, group]) => make("fieldset", {}, make("legend", { textContent: name }), ...Object.entries(group).map(item))),
    );
  const size = (groups) => Object.values(groups).flatMap(Object.keys).length;
  const fresh = list(`Новое (${size(FRESH)})`, FRESH, true);
  const kept = list(`Принято раньше (${size(KEPT)})`, KEPT, false);
  const both = make("div", { className: "compare", title: "Клавиша B" }, was, now);
  both.setAttribute("role", "group");
  both.setAttribute("aria-label", "Было или стало");
  return { lists: [fresh, kept], both, apply, takeExtras };
}

export function openTuner({ changed: tell, switched, show: scenes }) {
  const { row, show } = sliders(tell);
  const note = make("p", { className: "note", textContent: "▶ показывает улучшение в деле. Клавиша B: было или стало. Всё запоминается в этом браузере." });
  const say = (text) => {
    note.textContent = text;
  };
  const { lists, both, apply, takeExtras } = compare({ switched, show: scenes, say, row });
  // what belongs to an improvement has its slider under the checkbox
  const groups = Object.entries(SETTINGS)
    .filter(([title]) => title !== "Улучшения")
    .map(([title, group]) => make("details", {}, make("summary", { textContent: title }), ...Object.keys(group).map(row)));

  const panel = make(
    "aside",
    { className: "tuner", hidden: true },
    make(
      "div",
      { className: "bar" },
      button("Скопировать", async () => {
        const mine = saved(EXTRAS, {});
        const text = JSON.stringify(Object.keys(mine).length ? { ...changed(), extras: mine } : changed(), null, 1);
        try {
          await navigator.clipboard.writeText(text);
          say("Скопировано. Вставь в чат, и я сделаю эти значения основными.");
        } catch {
          say(text);
        }
      }),
      button("Вставить", async () => {
        try {
          const { extras, ...numbers } = JSON.parse(await navigator.clipboard.readText());
          take(numbers);
          takeExtras(extras ?? {});
          show();
          say("Готово.");
        } catch {
          say("В буфере нет настроек.");
        }
      }),
      button("Сбросить всё", () => {
        Object.assign(look, DEFAULTS);
        show();
        say("Всё как было.");
      }),
      button("Старый сайт", () => {
        Object.assign(look, DEFAULTS, FIRST);
        show();
        say("Картинка первой версии сайта.");
      }),
    ),
    note,
    ...lists,
    make("h2", { textContent: "Крутилки", title: "Клик по названию возвращает значение" }),
    ...groups,
  );
  // the scene must not fly away while the panel is scrolled, nor on the arrow keys
  for (const name of ["wheel", "keydown"]) panel.addEventListener(name, (event) => event.stopPropagation());

  const toggle = make("button", { type: "button", className: "tuner-open", textContent: "Улучшения" });
  const flip = () => {
    panel.hidden = !panel.hidden;
    toggle.setAttribute("aria-expanded", String(!panel.hidden));
    toggle.textContent = panel.hidden ? "Улучшения" : "Закрыть";
  };
  toggle.addEventListener("click", flip);
  toggle.addEventListener("keydown", (event) => event.stopPropagation());
  document.body.append(make("div", { className: "tuner-bar" }, toggle, both), panel);
  show();
  apply();
}
