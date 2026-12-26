import { start } from "./hud.js";

const { classList } = document.documentElement;

if (classList.contains("live")) {
  start().catch((error) => {
    // a broken driver or a lost chunk: the page under the HUD has everything
    console.warn(error);
    classList.remove("live", "ready", "veiled");
    for (const card of document.querySelectorAll(".card")) card.hidden = false;
  });
}
