// Refreshes src/data/contributions.json, the year of GitHub activity that is
// baked into the pages. Both sites replace it with live data on every visit,
// so it only matters for the first paint, for visitors without JavaScript and
// for the days when the API is down.
import { writeFile } from "node:fs/promises";
import { loadYear } from "../src/contributions.js";

const { days, total } = await loadYear();
const snapshot = {
  until: days.at(-1).date,
  total,
  levels: days.map((day) => day.level).join(""),
  counts: days.map((day) => day.count).join(" "),
};
await writeFile(new URL("../src/data/contributions.json", import.meta.url), `${JSON.stringify(snapshot, null, 2)}\n`);
console.log(`${total} contributions, ${days.length} days until ${snapshot.until}`);
