// What the city does for the product in front of the visitor: it plays a game of
// memory, draws a voice, has its picture taken, sits through an outage, stands in
// a storm, counts down a quota or beats like a heart. An act says for every day
// how tall its tower is, how much of its light is left, and how hot it burns.
// Between the acts the city is just the year.
import * as THREE from "three";

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const DAYS = 7;

const hash = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/** 1 for a while from the moment on, then it dies away. */
const lit = (since, stays, fall) => (since < 0 ? 0 : since < stays ? 1 : Math.exp(-(since - stays) / fall));
/** 1 while the act goes on, soft at both ends. */
const hold = (t, time, soft = 0.5) => smoothstep(t, 0, soft) * (1 - smoothstep(t, time - soft, time));
/** True in the one frame in which the moment passes. */
const now = (t, dt, moment) => t >= moment && t - dt < moment;

// Every act gets the stage and returns { time, step(t, dt) }. In a step it calls
// stage.set(i, height, light, heat) for the towers it wants to be different.
const ACTS = {
  /** Seven gauges drain at different rates, then refill at the reset. */
  quota(stage) {
    const time = 5;
    return {
      time,
      step(t) {
        const whole = hold(t, time);
        const reset = smoothstep(t, 3.6, 4.2);
        stage.each((i, week, day, own) => {
          const left = lerp(1 - smoothstep(t, 0.4, 2.5 + day * 0.48), 1, reset);
          const level = clamp(left * stage.weeks - week, 0, 1);
          stage.set(i, lerp(own, stage.peak * (0.03 + level * 0.34), whole), lerp(1, 0.18 + level, whole), whole * level * (1 - left));
        });
      },
    };
  },

  /** A double beat travels across the year. */
  pulse(stage) {
    const time = 5;
    return {
      time,
      step(t) {
        const whole = hold(t, time);
        stage.each((i, week, day, own) => {
          const phase = (t + 2 - week * 0.032) % 1;
          const beat = whole * (lit(phase, 0.04, 0.09) + 0.55 * lit(phase - 0.24, 0.03, 0.08));
          stage.set(i, own + beat * stage.peak * 0.3, 1 + beat, beat * 0.65);
        });
      },
    };
  },

  /** Squares light up one after another, and the city repeats them from memory. */
  memory(stage) {
    const cells = [];
    while (cells.length < 5) {
      const cell = Math.floor(Math.random() * 26);
      if (cells.every((other) => Math.abs((other >> 1) - (cell >> 1)) > 1)) cells.push(cell);
    }
    const show = (n) => 0.5 + n * 0.42;
    const again = (n) => 3 + n * 0.17;
    const right = 4.1;
    const time = 5.3;
    return {
      time,
      step(t) {
        const dim = 0.72 * hold(t, time);
        stage.each((i, week, day, own) => {
          // squares of three by three days, with a street around each
          const inside = week % 4 !== 3 && day !== 3;
          const n = inside ? cells.indexOf(Math.floor(week / 4) * 2 + (day > 3 ? 1 : 0)) : -1;
          const heat = n < 0 ? 0 : Math.max(lit(t - show(n), 0.24, 0.1), lit(t - again(n), 0.08, 0.1), lit(t - right, 0.35, 0.25));
          stage.set(i, own + heat * stage.peak * 0.24, 1 - dim + heat, heat * 0.75);
        });
      },
    };
  },

  /** The year becomes the record of a voice that runs in from today. */
  voice(stage) {
    const seed = Math.random() * 40;
    const loud = (at) => {
      const s = at + seed;
      const words = smoothstep(Math.sin(s * 2.3) + 0.6 * Math.sin(s * 3.9 + 1), -0.5, 0.2);
      return words * (0.22 + 0.78 * Math.abs(Math.sin(s * 7.7) * Math.sin(s * 12.1 + 0.7)));
    };
    const time = 6.4;
    return {
      time,
      step(t) {
        const whole = hold(t, time, 0.7);
        stage.each((i, week, day, own) => {
          const ago = t - (stage.weeks - 1 - week) * 0.045;
          const wide = Math.cos(((day - 3) / 3.6) * (Math.PI / 2)); // a ridge along the middle of the week
          const level = ago < 0 ? 0 : loud(ago) * wide;
          stage.set(i, lerp(own, stage.peak * (0.02 + 0.82 * level), whole), 1 + 0.35 * level * whole, whole * 0.5 * level * lit(ago, 0.05, 0.25));
        });
      },
    };
  },

  /** A viewfinder, a flash, and then every day is counted. */
  photo(stage) {
    const time = 5.2;
    const flash = 0.95;
    const [from, to] = [1.35, 3.3];
    let shown = -1;
    return {
      time,
      step(t) {
        const whole = hold(t, time, 0.4);
        const part = clamp((t - from) / (to - from), 0, 1);
        const front = part * (stage.weeks + 2) - 1;
        const week = Math.min(stage.weeks, Math.max(0, Math.floor(front)));
        if (week !== shown) {
          shown = week;
          stage.count(week);
        }
        stage.finder(whole, 1 + 0.22 * (1 - smoothstep(t, 0, 0.8)), smoothstep(t, from, from + 0.2) * whole);
        const white = lit(t - flash, 0.04, 0.22);
        stage.each((i, w, day, own) => {
          const since = (front - w - day * 0.12) / 9;
          const counted = clamp(since * 6, 0, 1);
          const jump = since > 0 && since < 0.34 ? Math.sin((since / 0.34) * Math.PI) : 0;
          stage.set(i, own + jump * stage.peak * 0.13, lerp(1, 0.4 + 0.6 * counted, whole) + white, white * 0.9 + jump * 0.45);
        });
      },
    };
  },

  /** The six queues of the schedule lose their light one after another. */
  outage(stage) {
    const queue = Array.from({ length: 26 }, (_, i) => i % 6).sort(() => Math.random() - 0.5);
    const off = (q) => 0.4 + q * 0.85;
    const long = 1.65;
    return {
      time: off(5) + long + 0.7,
      step(t) {
        stage.each((i, week, day, own) => {
          const since = t - off(queue[Math.floor(week / 4) * 2 + (day > 3 ? 1 : 0)]);
          if (since < 0) return;
          const back = since - long;
          // a lamp that gets its current back does not make up its mind at once
          const light = back < 0 ? 0.05 + 0.6 * Math.exp(-since * 14) : back < 0.32 ? (hash(Math.floor(back * 26) + (i % 5)) > 0.45 ? 1.35 : 0.12) : 1;
          stage.set(i, own, light, 0);
        });
      },
    };
  },

  /** Somebody down there knows the word for thunder. */
  storm(stage) {
    const strikes = [0.7, 1.75, 1.98, 3.5, 4.35].map((at) => ({ at, on: stage.highest() }));
    const time = 6;
    return {
      time,
      step(t, dt) {
        const dim = 0.6 * hold(t, time, 0.6);
        let all = 0;
        for (const strike of strikes) {
          if (now(t, dt, strike.at)) stage.bolt(strike.on);
          const since = t - strike.at;
          all = Math.max(all, since < 0 ? 0 : Math.exp(-since / 0.13) * (hash(Math.floor(since * 34)) > 0.3 ? 1 : 0.35));
        }
        stage.each((i, week, day, own) => {
          let heat = 0;
          for (const { at, on } of strikes) {
            if (t < at) continue;
            const away = Math.hypot(week - Math.floor(on / DAYS), day - (on % DAYS));
            heat = Math.max(heat, Math.exp(-away * away * 0.55) * Math.exp(-(t - at) / 0.55));
          }
          stage.set(i, own, 1 - dim + all * 0.9 + heat, all * 0.16 + heat);
        });
      },
    };
  },
};

/** Which act belongs to which product; a product without one leaves the city alone. */
export const PLAYS = { "brain-trainer": "memory", sayful: "voice", brocallory: "photo", svitlo: "outage", molfary: "storm", zapas: "quota", puls: "pulse" };

/**
 * @param weeks   how many there are
 * @param peak    height of the tallest tower
 * @param place   (i) => [x, z] of a tower
 * @param frame   { half, near, far } of the ground around the city, for the viewfinder
 * @param font    of the number the camera has counted; locale: how it is written
 * @param tall    from how high the lightning comes
 * @param ping    (x, z): the ground shakes there
 */
export function createActs({ weeks, peak, place, frame, font, locale, tall, ping }) {
  const count = weeks * DAYS;
  const group = new THREE.Group();
  const [height, light, heat] = [0, 1, 2].map(() => new Float32Array(count));
  const [toHeight, toLight, toHeat] = [0, 1, 2].map(() => new Float32Array(count));
  light.fill(1);

  // ── the viewfinder and the number ─────────────────────────────────────────
  const corners = [];
  for (const sx of [-1, 1])
    for (const [z, sz] of [[frame.far, -1], [frame.near, 1]]) {
      const x = sx * frame.half;
      corners.push(x, 0.05, z, x - sx * 2.4, 0.05, z, x, 0.05, z, x, 0.05, z - sz * 1.5);
    }
  const finder = new THREE.LineSegments(
    new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(corners, 3)),
    new THREE.LineBasicMaterial({ color: "#c9ffe9", transparent: true, opacity: 0, depthWrite: false }),
  );
  const canvas = Object.assign(document.createElement("canvas"), { width: 512, height: 96 });
  const ctx = canvas.getContext("2d");
  const map = new THREE.CanvasTexture(canvas);
  map.anisotropy = 8;
  const number = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 1.35).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: "#c9ffe9", map, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  number.position.set(-frame.half + 3.8, 0.06, frame.far - 0.95);

  // ── lightning ─────────────────────────────────────────────────────────────
  const bolts = new THREE.LineSegments(
    new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(220 * 6), 3)),
    new THREE.LineBasicMaterial({ color: "#e6fff5", transparent: true, opacity: 0, depthWrite: false, fog: false }),
  );
  bolts.frustumCulled = false;
  finder.renderOrder = number.renderOrder = -2;
  bolts.renderOrder = 4;
  group.add(finder, number, bolts);
  for (const part of group.children) part.visible = false;

  /** A crooked way from `a` to `b`, with branches that end in the air. */
  function draw(a, b) {
    const at = bolts.geometry.attributes.position;
    let n = 0;
    const line = (p, q) => {
      // twice, a hair apart: one pixel is too thin for lightning
      for (const side of [0, tall * 0.0022]) {
        if (n + 2 > at.count) return;
        at.setXYZ(n++, p.x + side, p.y, p.z);
        at.setXYZ(n++, q.x + side, q.y, q.z);
      }
    };
    const way = (from, to, steps, wild, branches) => {
      let last = from;
      for (let i = 1; i <= steps; i++) {
        const next = from.clone().lerp(to, i / steps);
        if (i < steps) next.add(new THREE.Vector3((Math.random() - 0.5) * wild, (Math.random() - 0.5) * wild * 0.6, (Math.random() - 0.5) * wild));
        line(last, next);
        if (branches && i > 2 && i < steps - 1 && Math.random() < 0.34) way(next, next.clone().add(new THREE.Vector3((Math.random() - 0.5) * tall * 0.4, -tall * (0.1 + Math.random() * 0.14), (Math.random() - 0.5) * tall * 0.3)), 4, wild * 0.6, false);
        last = next;
      }
    };
    way(a, b, 15, tall * 0.085, true);
    bolts.geometry.setDrawRange(0, n);
    at.needsUpdate = true;
  }

  let struck = -99;
  let clock = 0;
  let days = [];
  let own = () => 0;
  let still = -1;

  const stage = {
    weeks,
    peak,
    each(what) {
      for (let i = 0; i < count; i++) if (i !== still) what(i, Math.floor(i / DAYS), i % DAYS, own(i));
    },
    set(i, h, bright, hot) {
      toHeight[i] = h;
      toLight[i] = bright;
      toHeat[i] = hot;
    },
    /** One of the tall towers, a different one every time. */
    highest() {
      const some = Array.from({ length: 14 }, () => Math.floor(Math.random() * count));
      return some.reduce((best, i) => (own(i) > own(best) ? i : best));
    },
    bolt(i) {
      const [x, z] = place(i);
      const to = new THREE.Vector3(x, own(i), z);
      draw(new THREE.Vector3(x + (Math.random() - 0.5) * tall * 0.5, tall, z - Math.random() * tall * 0.25), to);
      struck = clock;
      ping?.(x, z);
    },
    finder(shown, wide, counting) {
      finder.visible = shown > 0.01;
      finder.material.opacity = shown;
      const middle = (frame.near + frame.far) / 2;
      finder.scale.set(wide, 1, wide);
      finder.position.z = middle * (1 - wide);
      number.visible = counting > 0.01;
      number.material.opacity = counting;
    },
    count(week) {
      const sum = days.slice(0, week * DAYS).reduce((all, day) => all + day.count, 0);
      ctx.clearRect(0, 0, 512, 96);
      ctx.fillStyle = "#fff";
      ctx.font = `78px ${font}`;
      ctx.textBaseline = "middle";
      ctx.fillText(`≈ ${sum.toLocaleString(locale)}`, 6, 52);
      map.needsUpdate = true;
    },
  };

  let act = null; // { name, next, from, run }
  let busy = false;

  return {
    group,
    height,
    light,
    heat,
    set days(list) {
      days = list;
    },

    /** The product `id` is in front from now on; null: nobody is. */
    play(id, delay = 1.7) {
      const name = PLAYS[id];
      act = name ? { name, next: clock + delay, run: null, from: 0 } : null;
      stage.finder(0, 1, 0);
    },
    /** The same act once more, at once. */
    again() {
      if (act) Object.assign(act, { next: clock, run: null });
    },

    /** True while the towers have to be written again.
     * @param heights  (i) => the height of the day itself
     * @param fixed    the tower that has to stand still: the light to the screen begins on it */
    update({ dt, heights, fixed, power, every, live }) {
      clock += dt;
      own = heights;
      still = fixed;
      const bolt = (clock - struck) / 0.42;
      bolts.visible = bolt < 1;
      bolts.material.opacity = bolt < 1 ? (hash(Math.floor(bolt * 13)) > 0.28 ? 1 : 0.25) * (1 - bolt) ** 0.6 : 0;

      if (!live || !act) {
        if (act) act.run = null;
        stage.finder(0, 1, 0);
      } else if (!act.run && clock >= act.next) {
        act.run = ACTS[act.name](stage);
        act.from = clock;
        act.next = clock + every;
        // the city starts from where it stands
        if (!busy) for (let i = 0; i < count; i++) height[i] = own(i);
      }
      const t = clock - (act?.from ?? 0);
      const running = Boolean(act?.run) && t < act.run.time;
      if (act?.run && !running) {
        act.run = null;
        stage.finder(0, 1, 0);
      }
      if (!running && !busy) return false;

      for (let i = 0; i < count; i++) stage.set(i, own(i), 1, 0);
      if (running) act.run.step(t, dt);
      const [slow, quick] = [1 - Math.exp(-dt * 20), 1 - Math.exp(-dt * 34)];
      let off = 0;
      for (let i = 0; i < count; i++) {
        const h = own(i);
        height[i] += (h + (toHeight[i] - h) * power - height[i]) * slow;
        light[i] += (Math.max(0, 1 + (toLight[i] - 1) * power) - light[i]) * quick;
        heat[i] += (toHeat[i] * power - heat[i]) * quick;
        off = Math.max(off, Math.abs(height[i] - h), Math.abs(light[i] - 1), heat[i]);
      }
      busy = running || off > 0.004;
      if (!busy) {
        light.fill(1);
        heat.fill(0);
        for (let i = 0; i < count; i++) height[i] = own(i);
      }
      return true;
    },
  };
}
