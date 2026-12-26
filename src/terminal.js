// The line "~/ghost $" from the cards, for real. Loaded when somebody opens it.
const make = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};

/**
 * @param texts  data.terminal of the page
 * @param shell  { products, contacts, has(command), who, stats(), go(id), site(i), replay(), city(login, say), rain(), close() }
 */
export function createTerminal({ texts, shell }) {
  const out = make("div", { className: "out" });
  out.setAttribute("role", "log");
  const input = make("input", { type: "text", autocomplete: "off", spellcheck: false, enterKeyHint: "go" });
  input.setAttribute("autocapitalize", "off");
  input.setAttribute("aria-label", texts.label);
  const line = make("form", {}, make("span", { textContent: "~/ghost $" }), input);
  const quit = make("button", { type: "button", className: "quit", textContent: "×" });
  quit.setAttribute("aria-label", texts.close);
  const root = make("section", { className: "terminal", hidden: true }, quit, out, line);
  root.setAttribute("aria-label", texts.label);
  document.body.append(root);

  const print = (...parts) => {
    out.append(make("p", {}, ...parts));
    out.scrollTop = out.scrollHeight;
  };
  const link = (name, href) => make("a", { href, textContent: name, target: "_blank", rel: "noopener" });
  const table = (rows) => {
    const wide = Math.max(...rows.map(([name]) => name.length)) + 2;
    rows.forEach(([name, ...rest]) => print(make("b", { textContent: name.padEnd(wide) }), ...rest));
  };
  /** A product by its number or the beginning of its name. */
  const find = (word = "") => {
    const n = Number(word) - 1;
    return shell.products[n] ? n : word ? shell.products.findIndex(({ id }) => id.startsWith(word) || id.includes(word)) : -1;
  };

  const COMMANDS = {
    help: () => table(Object.entries(texts.help).filter(([name]) => shell.has(name))),
    whoami: () => shell.who.forEach((text) => print(text)),
    ls: () => table(shell.products.map(({ id, born, tag }) => [id, `${born}  ${tag}`])),
    open: (word, where) => {
      const i = find(word);
      if (i < 0) return print(texts.which, shell.products.map(({ id }) => id).join(", "));
      if (where) return shell.site(i);
      shell.go(shell.products[i].id);
      print(`${shell.products[i].name} — ${shell.products[i].line}`);
    },
    contact: () => shell.contacts.forEach(({ name, href }) => print(link(name, href))),
    stats: () => table(shell.stats()),
    replay: () => shell.replay(),
    city: (login) => shell.city(login, print),
    matrix: () => {
      shell.rain();
      print(texts.matrix);
    },
    sudo: () => print(texts.sudo),
    clear: () => out.replaceChildren(),
    exit: () => shell.close(),
  };
  const OTHER = { "?": "help", dir: "ls", cd: "open", cat: "open", quit: "exit", mail: "contact", git: "stats" };

  const past = [];
  let back = 0;
  line.addEventListener("submit", (event) => {
    event.preventDefault();
    const text = input.value.trim();
    input.value = "";
    if (!text) return;
    past.push(text);
    back = past.length;
    print(make("i", { textContent: "~/ghost $ " }), text);
    const [name, ...rest] = text.toLowerCase().split(/\s+/);
    const known = Object.keys(COMMANDS).includes(name) && shell.has(name) ? name : Object.keys(OTHER).includes(name) ? OTHER[name] : null;
    if (known) COMMANDS[known](...rest);
    else if (find(name) >= 0) COMMANDS.open(name, ...rest);
    else print(texts.unknown.replace("{name}", name));
  });
  root.addEventListener("keydown", (event) => {
    event.stopPropagation(); // the arrows belong to the terminal now
    if (event.key === "Escape" || event.code === "Backquote") {
      event.preventDefault();
      shell.close();
    }
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      back = Math.min(past.length, Math.max(0, back + (event.key === "ArrowUp" ? -1 : 1)));
      input.value = past[back] ?? "";
    }
    if (event.key === "Tab" && !event.shiftKey && input.value) {
      event.preventDefault();
      const words = input.value.split(" ");
      const list = words.length > 1 ? shell.products.map(({ id }) => id) : Object.keys(texts.help).filter(shell.has);
      const hit = list.find((word) => word.startsWith(words[words.length - 1].toLowerCase()));
      if (hit) input.value = [...words.slice(0, -1), hit].join(" ");
    }
  });
  root.addEventListener("wheel", (event) => event.stopPropagation(), { passive: true });
  root.addEventListener("click", () => getSelection().isCollapsed && input.focus());
  quit.addEventListener("click", (event) => {
    event.stopPropagation();
    shell.close();
  });
  print(texts.hello);

  return {
    get open() {
      return !root.hidden;
    },
    toggle(on) {
      root.hidden = !on;
      if (on) input.focus();
    },
  };
}
