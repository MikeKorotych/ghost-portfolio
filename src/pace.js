// How much picture a device can afford. Every level costs less than the one
// before it: first the resolution goes down to that of a plain screen, then the
// afterglow goes, and only a really weak device gets coarser pixels.

const LEVELS = [
  { part: 1, least: 1, trace: true, glow: true },
  { part: 0.8, least: 1, trace: true, glow: true },
  { part: 0.62, least: 1, trace: true, glow: true },
  { part: 0.5, least: 1, trace: false, glow: true },
  { part: 0.5, least: 0.8, trace: false, glow: true },
  { part: 0.5, least: 0.65, trace: false, glow: true },
  { part: 0.5, least: 0.5, trace: false, glow: false },
];
const LAST = LEVELS.length - 1;

const ROOM = 24; // milliseconds a frame may take on the card before the site opens with less
const SLOW = 0.0235; // seconds between two frames: here something has to give
const SMOOTH = 0.0185;

/** @param sharpest  () => pixels for one pixel of the page, at the most */
export function createPace(sharpest) {
  let level = 0;
  let up = true; // may still try to get better
  let still = false; // nothing helps, or everything was tried
  let [sum, n, skip] = [0, 0, 0];
  let [was, from, misses, good] = [0, 0, 0, 0];

  const pixels = (l) => Math.max(Math.min(sharpest(), LEVELS[l].least), sharpest() * LEVELS[l].part);
  const same = (a, b) => pixels(a) === pixels(b) && LEVELS[a].trace === LEVELS[b].trace && LEVELS[a].glow === LEVELS[b].glow;
  const cost = (l) => pixels(l) ** 2 * (LEVELS[l].trace ? 1 : 0.75) * (LEVELS[l].glow ? 1 : 0.8);

  /** To the next level that differs; false if there is none. */
  function step(dir) {
    let next = level + dir;
    while (next >= 0 && next <= LAST && same(next, level)) next += dir;
    if (next < 0 || next > LAST) return false;
    level = next;
    skip = 8; // the first frames at a new size are not like the others
    return true;
  }

  return {
    get level() {
      return level;
    },
    get pixels() {
      return pixels(level);
    },
    /** The afterglow, and the neon: are they on? */
    get trace() {
      return LEVELS[level].trace;
    },
    get glow() {
      return LEVELS[level].glow;
    },

    /** One frame at the best level took `ms`: where to begin. */
    begin(ms) {
      while ((ms * cost(level)) / cost(0) > ROOM && step(1));
    },

    /** `gap` seconds have passed since the last frame. True if the level has changed. */
    tick(gap) {
      if (still || gap > 0.25) return false; // the page was in the background
      if (skip > 0) return skip--, false;
      sum += gap;
      n += 1;
      if (sum < 1 || n < 12) return false;
      const average = sum / n;
      sum = n = 0;
      if (average <= SLOW) {
        was = misses = 0;
        if (!up || level === 0 || average > SMOOTH || ++good < 2) return false;
        good = 0;
        return step(-1);
      }
      up = false;
      if (was && average > was * 0.94) misses += 1;
      else [misses, from] = [0, level];
      if (misses === 2) {
        // it is not the picture that holds it up: a phone that saves power, say
        still = true;
        level = from;
        return true;
      }
      was = average;
      const changed = step(1);
      if (changed && average > 0.05) step(1);
      still = !changed;
      return changed;
    },
  };
}
