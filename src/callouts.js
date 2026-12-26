// Marks around the head, the way a machine would describe whom it sees: a dot
// on the face, a thin line, and a number that is true today.
const SVG = "http://www.w3.org/2000/svg";

// [point of the head in centimetres, side of the label, its place in head heights]
const PLACES = [
  { at: [-6.6, 12.4, 1.5], side: -1, x: -0.62, y: -0.66 },
  { at: [5.2, 4.6, 10.4], side: 1, x: 0.6, y: -0.66 },
  { at: [0.2, -11.6, 5.4], side: 1, x: 0.5, y: 0.94 },
];

/** @param items [{ title, text }], one for each place */
export function createCallouts({ world, scramble }) {
  const root = document.createElement("div");
  root.className = "callouts";
  root.setAttribute("aria-hidden", "true");
  const svg = document.createElementNS(SVG, "svg");
  root.append(svg);
  const marks = PLACES.map((place) => {
    const line = document.createElementNS(SVG, "path");
    line.setAttribute("pathLength", "1");
    const dot = document.createElementNS(SVG, "circle");
    dot.setAttribute("r", "2.5");
    svg.append(line, dot);
    const label = document.createElement("p");
    label.className = place.side < 0 ? "left" : "";
    const [title, text] = [document.createElement("small"), document.createElement("b")];
    label.append(title, text);
    root.append(label);
    return { ...place, line, dot, label, title, text, wide: 0 };
  });
  document.querySelector(".head").before(root);

  let on = false;
  let timer = 0;
  function follow() {
    if (!on) return;
    requestAnimationFrame(follow);
    const [top, chin] = [world.headAt(0, 15.3, 0), world.headAt(0, -7, 6)];
    const size = Math.hypot(chin.x - top.x, chin.y - top.y) / world.headSize;
    const [cx, cy] = [(top.x + chin.x) / 2, (top.y + chin.y) / 2];
    for (const mark of marks) {
      const from = world.headAt(...mark.at);
      // the label stands still beside the head, only the line follows the face
      const x = cx + mark.x * size;
      const y = Math.max(104, cy + mark.y * size);
      const end = x + mark.side * mark.wide;
      mark.line.setAttribute("d", `M${from.x.toFixed(1)} ${from.y.toFixed(1)}L${x.toFixed(1)} ${y.toFixed(1)}H${end.toFixed(1)}`);
      mark.dot.setAttribute("cx", from.x);
      mark.dot.setAttribute("cy", from.y);
      mark.label.style.transform = `translate(${(mark.side < 0 ? end : x).toFixed(1)}px, ${(y - 5).toFixed(1)}px) translateY(-100%)`;
    }
  }

  return {
    set(items) {
      items.forEach(({ title, text }, i) => {
        marks[i].title.textContent = title;
        marks[i].text.textContent = text;
        marks[i].wide = marks[i].label.offsetWidth;
      });
    },
    show(wanted, delay = 900) {
      if (wanted === on) return;
      clearTimeout(timer);
      root.classList.remove("seen");
      on = wanted;
      if (!on) return;
      follow();
      timer = setTimeout(() => {
        for (const mark of marks) mark.wide = mark.label.offsetWidth;
        root.classList.add("seen");
        for (const { title, text } of marks) [title, text].forEach((node) => scramble(node, 700));
      }, delay);
    },
  };
}
