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

const AIR = 0.012; // between two boards, in halves of the picture
const HIGHEST = 16; // that far over its usual place a board may climb to stay clear
const LEAN = 2.5; // that far a mast may lean over, in widths of a board, if there is no other room

/** Where the boards hang. The mast of a board stands on its roof, so all there is to
 * choose is how far up it the board hangs, and to which side, like a flag. Only where
 * that is not enough the mast leans a little.
 * Everything is measured in the picture of one camera: the one that looks from where
 * the visitor will stand, never the one that is still on its way.
 *
 * @param boards  [{ roof, w, h, flag, low, least, was }] w, h: its size in the city, with some air;
 *                flag: from the mast to its middle when it hangs to one side; low: how far
 *                over the roof it hangs if nothing is in the way; least: how low it may come, usually
 *                no lower than that; was: { rise, aside, lean } if it hangs already
 * @param camera  its matrices have to be up to date
 * @param bounds  { left, right, bottom, top }, from -1 to 1
 * @param skyline (from, to) => the highest roof between two places of the picture
 * @returns [{ rise, aside, lean, free }] aside: from -1 to 1, a flag to the left or to the right; lean: in the
 *          city, to the right of the picture; free: false if there was no room
 */
export function hang(boards, { camera, bounds, skyline = () => -Infinity }) {
  const { clamp } = THREE.MathUtils;
  const lens = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).elements;
  const [wider, taller] = [camera.projectionMatrix.elements[0], camera.projectionMatrix.elements[5]];
  const all = boards.map((board, i) => {
    const { x, y, z } = board.roof;
    const [cx, cy, cw] = [0, 1, 3].map((row) => lens[row] * x + lens[4 + row] * y + lens[8 + row] * z + lens[12 + row]);
    const foot = cy / cw;
    /** The board in the picture, so far up its mast; `mast` is where that ends. */
    const up = (rise) => {
      const far = Math.max(camera.near, cw + lens[7] * rise);
      return { i, rise, foot, mast: (cx + lens[4] * rise) / far, w: (board.w * wider) / far, y: (cy + lens[5] * rise) / far, h: (board.h * taller) / far };
    };
    /** `off` is how far its middle is from the mast, in widths. */
    const stand = (rise, off) => {
      const b = up(rise);
      return { ...b, off, x: b.mast + off * b.w };
    };
    /** How far up the mast the picture shows the height `line`. */
    const upTo = (line) => (line * cw - cy) / (lens[5] - line * lens[7]);
    const was = board.was && { ...board.was, off: (board.was.aside * board.flag + board.was.lean) / board.w };
    return { ...board, was, i, up, stand, upTo, seen: cw > camera.near };
  });
  const inside = (b, slack) => b.x - b.w / 2 >= bounds.left - slack && b.x + b.w / 2 <= bounds.right + slack && b.y >= bounds.bottom - slack && b.y + b.h <= bounds.top + slack;
  const meet = (a, b, air) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 + air && a.y < b.y + b.h + air && b.y < a.y + a.h + air;

  const here = all.filter(({ seen }) => seen);

  const put = (board, placed, limit) => {
    const { up, upTo, low, was, least = low } = board;
    let best = null;
    let cheapest = limit;
    // as low as it may, above another board, or in one line with it
    const { h } = up(low);
    const lines = least < low ? [bounds.top - h] : [];
    for (const { y, h: high } of placed) {
      lines.push(y + high + 2 * AIR, y);
      if (least < low) lines.push(y - h - 2 * AIR);
    }
    const rises = [low, ...lines.map((line) => clamp(upTo(line), least, low + HIGHEST))];
    if (was) rises.push(was.rise);
    // The middle of the board, in widths from its mast: right over it, a flag, or beside something in the
    // picture. The higher up, the nearer and bigger a board is, so this depends on where it hangs.
    const edge = board.flag / board.w;
    const sides = [() => 0, () => -edge, () => edge];
    const beside = (line, side) => sides.push((b) => clamp((line - b.mast) / b.w + side * 0.5, -LEAN, LEAN));
    beside(bounds.left, 1);
    beside(bounds.right, -1);
    for (const { x, w } of placed) for (const side of [-1, 1]) beside(x + side * (w / 2 + 2 * AIR), side);
    if (was) sides.push(() => was.off);
    const price = (rise, off) => {
      const wish = Math.abs(rise - low) / board.h + Math.min(0.25, off * off);
      const lean = 1.5 * Math.max(0, Math.abs(off) - edge);
      return was ? lean + 0.2 * wish + Math.abs(rise - was.rise) / board.h + Math.abs(off - was.off) : lean + wish;
    };
    for (const rise of new Set(rises)) {
      const usual = up(rise);
      for (const side of sides) {
        let b = usual;
        let off = side(b);
        if (price(rise, off) >= cheapest) continue;
        let x = b.mast + off * b.w;
        // Over the roofs, except from right above: there no mast is high enough.
        const roofs = skyline(x - b.w / 2, x + b.w / 2) + AIR;
        const clear = b.y < roofs ? upTo(roofs) : 0;
        if (clear > rise && clear < low + HIGHEST) {
          b = up(clear);
          off = side(b);
          x = b.mast + off * b.w;
        }
        let cost = price(b.rise, off);
        if (cost >= cheapest) continue;
        b = { ...b, off, x };
        b.free = inside(b, 1e-6) && !placed.some((other) => meet(b, other, AIR));
        if (!b.free) cost += 100;
        // two neighbours at almost the same height look untidy
        if (!was) for (const other of placed) if (Math.abs(other.x - x) < b.w * 1.6 && Math.abs(other.y - b.y) > 0.01 && Math.abs(other.y - b.y) < b.h * 0.7) cost += 0.4;
        if (cost >= cheapest) continue;
        cheapest = cost;
        best = { ...b, cost };
      }
    }
    return best;
  };

  let least = Infinity;
  let best = [];
  /** They choose their places one after another; `stay` hang already. */
  const settle = (order, stay = []) => {
    const placed = [...stay];
    let cost = 0;
    for (const n of order) {
      const board = put(here[n], placed, least - cost);
      if (!board) return; // no better than what we have
      placed.push(board);
      cost += board.cost;
    }
    // a mast had better not pass behind the board of somebody else
    if (!stay.length) for (const a of placed) for (const b of placed) if (a !== b && Math.abs(a.mast - b.x) < b.w / 2 && a.foot < b.y && a.y > b.y) cost += 0.2;
    if (cost < least) [least, best] = [cost, placed];
  };

  const dates = here.map((_, n) => n);
  if (here.length && here.every(({ was }) => was)) {
    // Who hangs well stays where he is. The city may turn a good deal before anybody has to
    // move, and then as few as possible do: nobody, one, or two of them.
    const now = here.map(({ stand, was }) => stand(was.rise, was.off));
    const wrong = [];
    now.forEach((a, n) => {
      if (!inside(a, 0.02)) wrong.push([n, n]);
      for (let m = 0; m < n; m++) if (meet(a, now[m], 0)) wrong.push([n, m]);
    });
    const without = (...gone) => {
      if (wrong.every((pair) => pair.some((n) => gone.includes(n)))) settle(gone, now.filter((_, n) => !gone.includes(n)));
    };
    without();
    if (least === Infinity) {
      for (const n of dates) without(n);
      for (const n of dates) for (const m of dates) if (n !== m) without(n, m);
    }
  }
  if (least >= 100) {
    // Who chooses first matters, so several orders are tried.
    const depths = [...dates].sort((a, b) => here[a].stand(0, 0).foot - here[b].stand(0, 0).foot);
    const orders = [dates, depths].flatMap((order) => [order, [...order].reverse()]);
    for (const order of orders) for (const first of [-1, ...order]) settle(first < 0 ? order : [first, ...order.filter((n) => n !== first)]);
  }
  return all.map(({ i, w, flag, low, was }) => {
    const b = best.find((board) => board.i === i);
    if (!b) return { rise: low, aside: 0, lean: 0, ...was, free: false };
    const aside = clamp((b.off * w) / flag, -1, 1);
    return { rise: b.rise, aside, lean: b.off * w - aside * flag, free: b.free ?? true };
  });
}
