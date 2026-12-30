// Where everything stands. On a wide screen the head stands in the middle, the
// screens turn around it, and the city lies below. The products are seen from above: the whole
// year lies there, and a screen rises from the day its product began. An upright phone
// gets the street: the same city, taller than the visitor, who flies through a
// year of days from screen to screen.
import * as THREE from "three";

const v = (x, y, z) => new THREE.Vector3(x, y, z);
const box = (x1, y1, z1, x2, y2, z2) => new THREE.Box3(v(x1, y1, z1), v(x2, y2, z2));
/** All that has to be in sight, as the corners of boxes. */
export const cornersOf = (...boxes) => boxes.flatMap(({ min, max }) => Array.from({ length: 8 }, (_, i) => v(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z)));
const WEEKS = { weeks: 52, days: 7 };

// theta: around the vertical axis, phi: down from it, in degrees
function wide(births, today) {
  const n = births.length;
  const CITY = { ...WEEKS, cell: 0.62, step: 0.78, z: -2, peak: 6.5 };
  const radius = 9.5;
  const at = v(0, 11.2, -2);
  const SCREEN = { w: 8.4, h: 4.41 };
  const half = (CITY.weeks * CITY.step) / 2;
  const [w, h] = [SCREEN.w / 2 + 0.5, SCREEN.h / 2 + 0.5];

  // from above: the screen leans back behind the city and faces the visitor
  const phi = 38;
  const lean = THREE.MathUtils.degToRad(90 - phi);
  const up = v(0, Math.cos(lean), -Math.sin(lean));
  const foot = v(0, 1.5, -10.6);
  const first = births.map((born) => Math.max(-half - 3, half - ((Date.parse(today) - Date.parse(born)) / 6048e5) * CITY.step));
  // Two products can start on the same day. Keep their stops distinct
  // without changing the date or moving the tower they share.
  for (let i = 1; i < n; i++) first[i] = Math.max(first[i], first[i - 1] + CITY.step / CITY.days);
  const ASIDE = 0.1; // a screen stands a little to the side of the middle, the way its day does
  const SKY = {
    lean,
    up,
    /** The middle of a screen that is `scale` times as big as beside the head. */
    spot: (i, scale) => foot.clone().addScaledVector(up, h * scale).setX(first[i] * ASIDE),
    /** What the camera has to keep in sight: the year, the date under it, and the screen. */
    points(scale) {
      const sides = [Math.min(...first) * ASIDE - w * scale, Math.max(...first) * ASIDE + w * scale];
      const screen = [0, 2 * h * scale].flatMap((high) => sides.map((x) => foot.clone().addScaledVector(up, high).setX(x)));
      return [...cornersOf(box(-half - 3.6, 0, CITY.z - 3, half + 1, 0.5, 5.2)), ...screen];
    },
  };
  return {
    CITY,
    SCREEN,
    SKY,
    // the building site of today, in cells of this city: the mast stands `foot`
    // away from the last tower, the rest is counted from the mast
    SITE: { unit: 1, foot: v(5.1, 0, 0.7), bed: v(0.8, 0, 2.7), pile: v(2.7, 0, 2.8), yard: { x: 0.8, z: 0.9, w: 7.6, d: 6.4 } },
    FOV: 55,
    HUB: { at, high: at.clone().add(v(0, 0.95, 0)), facing: 0, away: at.clone().add(v(0, 10, 0)), radius, track: radius - 0.25 },
    INTRO: { position: v(0, 30, 84), look: v(0, 9, 0) },
    towerZ: (day) => (day - (CITY.days - 1) / 2) * CITY.step,
    spots: Array.from({ length: n }, (_, i) => {
      const turn = (i * Math.PI * 2) / n;
      return { at: v(Math.sin(turn) * radius, 0, Math.cos(turn) * radius), turn };
    }),
    VIEWS: {
      identity: { box: box(-9.2, 0, -6, 9.2, 15.5, 6), look: v(0, 7, 0), theta: 0, phi: 86 },
      above: { look: v(0, 4, -8), theta: 0, phi }, // its points come from SKY
      activity: { box: box(-half - 3, 0, CITY.z - 3, half + 3, 8, CITY.z + 3), look: v(0, 1, CITY.z), theta: 38, phi: 53 },
      // the last day, still being built: its tower, the crane and the yard
      site: { box: box(half - 1.4, 0, CITY.z - 0.5, half + 10, 14.4, CITY.z + 8), look: v(half + 4.2, 6, CITY.z + 3), theta: 30, phi: 75 },
      // upright screens look down the avenue, with the newest days in front
      activityTall: { box: box(-half, 0, CITY.z - 3, half, 3, CITY.z + 3), look: v(6, 1, CITY.z), theta: 66, phi: 42 },
    },
  };
}

const GAP = 10.5; // between two screens of the street

/** Where on the street the screens stand: at the day of the first commit, moved
 * only as far as the neighbours need. */
function along(births, today, half, step) {
  const [from, to] = [-half + 12, half - 1];
  const x = births.map((born) => Math.min(to, Math.max(from, half - ((Date.parse(today) - Date.parse(born)) / 6048e5) * step)));
  for (let i = 1; i < x.length; i++) x[i] = Math.max(x[i], x[i - 1] + GAP);
  for (let i = x.length - 1; i >= 0; i--) x[i] = Math.min(x[i], i === x.length - 1 ? to : x[i + 1] - GAP);
  return x;
}

function street(births, today) {
  const CITY = { ...WEEKS, cell: 1.36, step: 1.72, z: 0, peak: 15 };
  const SCREEN = { w: 5.2, h: 6.5 };
  const half = (CITY.weeks * CITY.step) / 2;
  const curb = 3.5; // from the middle of the street to the first tower
  const y = 7.6;
  const spots = along(births, today, half, CITY.step).map((x) => ({ at: v(x, y, 0), turn: -Math.PI / 2 }));
  const [w, h] = [SCREEN.w / 2 + 0.45, SCREEN.h / 2 + 0.45];
  const start = -half - 7;
  const last = curb + 3 * CITY.step; // today is on the right side of the street
  return {
    CITY,
    SCREEN,
    // the crane closes the end of the street
    SITE: { unit: 1.5, foot: v(4.2, 0, -last / 1.5), bed: v(-1.7, 0, -2.5), pile: v(-3, 0, 2.3), yard: { x: 0.2, z: 0, w: 7.6, d: 6 } },
    FOV: 72,
    HUB: { at: v(start, y, 0), high: v(start, y, 0), facing: -Math.PI / 2, away: v(half + 16, 20, 0), lead: spots.map(({ at }) => v(at.x + 19, 14.5, 0)), track: 7.4 },
    INTRO: { position: v(start - 60, 46, 0), look: v(start, y, 0) },
    DRAG: 14, // how far a finger across the whole screen carries the visitor
    // three days on the left side of the street, four on the right
    towerZ: (day) => (day < 3 ? -curb - (2 - day) * CITY.step : curb + (day - 3) * CITY.step),
    spots,
    VIEWS: {
      identity: { box: box(start, y - 4.6, -4.2, start, y + 4.6, 4.2), look: v(start, y, 0), theta: -90, phi: 96 },
      product: (i) => {
        const { x } = spots[i].at;
        return { box: box(x, y - h - 0.6, -w, x, y + h, w), look: v(x, y, 0), theta: -90, phi: 98 };
      },
      activity: { box: box(2, 0, -9, half, 9, 10), look: v(half * 0.42, 2, 0), theta: -90, phi: 54 },
      // from outside, where no house stands in front
      site: { box: box(half - 2, 0, -6, half + 12, 21, 10.5), look: v(half + 4, 8.5, 2), theta: 38, phi: 78 },
    },
  };
}

/** @param layout "wide" or "street"; births: the first days of the products, in order. */
export const plan = (layout, births, today = new Date().toISOString().slice(0, 10)) => (layout === "street" ? street : wide)(births, today);

/** The open space is measured after projection. Several products may share
 * a roof. Try the closest free edge of a neighbour, leaving room for hover. */
export function fitBoard(board, placed, bounds) {
  const { x, y, w, h } = board;
  const xs = [x], ys = [y];
  for (const other of placed) {
    const gap = (other.w + w) / 2;
    xs.push(other.x - gap, other.x + gap);
    ys.push(other.y + other.h, other.y - h);
  }
  let best = Infinity;
  for (const targetX of xs) {
    const cx = THREE.MathUtils.clamp(targetX, bounds.left + w / 2, bounds.right - w / 2);
    for (const targetY of ys) {
      const cy = THREE.MathUtils.clamp(targetY, bounds.bottom, bounds.top - h);
      const cost = ((cx - x) / w) ** 2 + ((cy - y) / h) ** 2 * (cy < y ? 4 : 1);
      if (cost >= best) continue;
      if (placed.some((b) => Math.abs(b.x - cx) < (w + b.w) / 2 - 1e-6 && cy < b.y + b.h - 1e-6 && cy + h > b.y + 1e-6)) continue;
      best = cost;
      board.x = cx;
      board.y = cy;
    }
  }
}
