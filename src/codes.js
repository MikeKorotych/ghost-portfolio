// The QR codes of the cards: a small one among the buttons, and a big one that
// a phone can read. Loaded only where there is a wide screen to show them on.
import { qr } from "./qr.js";

// among the buttons stands only a sign of a code: a real one that small is just noise
const SIGN = `<svg viewBox="0 0 17 17" aria-hidden="true"><path d="M1 1h6v6H1zm1.4 1.4v3.2h3.2V2.4zM10 1h6v6h-6zm1.4 1.4v3.2h3.2V2.4zM1 10h6v6H1zm1.4 1.4v3.2h3.2v-3.2z" fill-rule="evenodd"/><path d="M10 10h2.4v2.4H10zM13.6 13.6H16V16h-2.4zM13.6 10H16v1.4h-2.4zM10 13.6h1.4V16H10z"/></svg>`;

/** @param list  [{ box: where the button goes, url }]; texts: { label, text } */
export function createCodes({ list, texts }) {
  const big = document.createElement("div");
  big.className = "scan";
  big.hidden = true;
  document.body.append(big);
  let from = null; // the small code that is open

  function close() {
    from?.setAttribute("aria-expanded", "false");
    from = null;
    big.hidden = true;
  }
  function open(button, url) {
    close();
    from = button;
    button.setAttribute("aria-expanded", "true");
    big.innerHTML = qr(url);
    big.append(Object.assign(document.createElement("p"), { textContent: texts.text }));
    // beside the card, its bottom level with the button
    const card = button.closest(".deck").getBoundingClientRect();
    big.style.right = `${innerWidth - card.left + 14}px`;
    big.style.bottom = `${Math.max(14, innerHeight - button.getBoundingClientRect().bottom)}px`;
    big.hidden = false;
  }

  const buttons = list.map(({ box, url }) => {
    const button = Object.assign(document.createElement("button"), { type: "button", className: "qr", innerHTML: SIGN, title: texts.label });
    button.setAttribute("aria-label", texts.label);
    button.setAttribute("aria-expanded", "false");
    button.addEventListener("click", () => (from === button ? close() : open(button, url)));
    box.append(button);
    return button;
  });
  addEventListener("pointerdown", ({ target }) => from && !from.contains(target) && !big.contains(target) && close());
  addEventListener("keydown", ({ key }) => key === "Escape" && close());
  addEventListener("resize", close);

  return { buttons, close };
}
