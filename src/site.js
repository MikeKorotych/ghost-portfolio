// The building site at the end of the year. Every day that has passed stands
// there as solid neon; today is still running code, and a crane brings it more:
// a block of signs is put together in the yard, lifted onto the roof, and melts
// down the walls.
import * as THREE from "three";
import { look as knobs } from "./look.js";

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const v = (x, y, z) => new THREE.Vector3(x, y, z);

// in units of the layout, see SITE in plan.js
const MAST = 11.6;
const ARM = 8; // from the axis to the end of the arm
const TAIL = 3;
const BLOCK = 0.78;
const SLING = 0.55; // from the hook to the block

const PHOS = "vec3(0.0, 1.0, 0.36)";
const HOT = "vec3(0.58, 1.0, 0.8)";
const HASH = "float hash(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 4375.85); }";

// ── steel ────────────────────────────────────────────────────────────────────

/** Bars between two points and closed boxes, with their light painted on. */
function forge() {
  const position = [];
  const shade = [];
  const index = [];
  const [along, side, up, face] = [v(), v(), v(), v()];
  const quad = (points, light) => {
    const n = position.length / 3;
    for (const p of points) {
      position.push(p.x, p.y, p.z);
      shade.push(light);
    }
    index.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  const lit = (normal) => 0.62 + 0.26 * normal.y + 0.2 * normal.z + 0.12 * normal.x;
  const SQUARE = [[-1, -1], [1, -1], [1, 1], [-1, 1]];

  function bar(a, b, thick, light = 1) {
    along.subVectors(b, a).normalize();
    side.set(0, 1, 0).cross(along);
    if (side.lengthSq() < 0.01) side.set(1, 0, 0);
    side.normalize();
    up.crossVectors(along, side);
    const corner = (end, [s, u]) => end.clone().addScaledVector(side, (s * thick) / 2).addScaledVector(up, (u * thick) / 2);
    SQUARE.forEach((from, i) => {
      const to = SQUARE[(i + 1) % 4];
      face.copy(side).multiplyScalar(from[0] + to[0]).addScaledVector(up, from[1] + to[1]).normalize();
      quad([corner(a, from), corner(a, to), corner(b, to), corner(b, from)], light * lit(face));
    });
  }

  /** A dark body with bright edges. */
  function crate(x, y, z, w, h, d, body = 0.1, edge = 0.8) {
    const at = (i, j, k) => v(x + (i * w) / 2, y + (j * h) / 2, z + (k * d) / 2);
    for (const s of [-1, 1]) {
      quad(SQUARE.map(([a, b]) => at(s, a, b)), body * lit(face.set(s, 0, 0)));
      quad(SQUARE.map(([a, b]) => at(a, s, b)), body * lit(face.set(0, s, 0)));
      quad(SQUARE.map(([a, b]) => at(a, b, s)), body * lit(face.set(0, 0, s)));
    }
    for (const [a, b] of SQUARE) {
      bar(at(-1, a, b), at(1, a, b), 0.045, edge);
      bar(at(a, -1, b), at(a, 1, b), 0.045, edge);
      bar(at(a, b, -1), at(a, b, 1), 0.045, edge);
    }
  }

  return {
    bar,
    crate,
    quad,
    geometry() {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
      geometry.setAttribute("shade", new THREE.Float32BufferAttribute(shade, 1));
      geometry.setIndex(index);
      return geometry;
    },
  };
}

function forgeMast() {
  const { bar, crate, geometry } = forge();
  const half = 0.36;
  const bays = 15;
  const post = (k, y) => v(k === 0 || k === 3 ? -half : half, y, k < 2 ? -half : half);
  for (let i = 0; i < bays; i++) {
    const [low, high] = [(i / bays) * MAST, ((i + 1) / bays) * MAST];
    for (let k = 0; k < 4; k++) {
      const next = (k + 1) % 4;
      bar(post(k, low), post(k, high), 0.1);
      bar(post(k, high), post(next, high), 0.05, 0.6);
      bar(post(i % 2 ? next : k, low), post(i % 2 ? k : next, high), 0.05, 0.55);
    }
  }
  // it stands on a cross of concrete
  crate(0, 0.16, 0, 2.6, 0.32, 0.62, 0.07, 0.5);
  crate(0, 0.16, 0, 0.62, 0.32, 2.6, 0.07, 0.5);
  return geometry();
}

function forgeArm() {
  const { bar, crate, quad, geometry } = forge();
  crate(0, 0.14, 0, 1.05, 0.28, 1.05);
  // the head over it, which the ropes hang on
  const peak = v(0, 2.3, 0);
  for (const [x, z] of [[-0.3, -0.3], [0.3, -0.3], [0.3, 0.3], [-0.3, 0.3]]) bar(v(x, 0.28, z), peak, 0.07, 0.9);
  // the arm: two rails under one
  const bays = 13;
  const low = (i, s) => v(0.4 + ((ARM - 0.4) * i) / bays, 0.34, s * 0.34);
  const top = (i) => v(0.4 + ((ARM - 0.4) * i) / bays, 0.34 + 0.62 * Math.min(1, (bays - i) / 3 + 0.1), 0);
  for (let i = 0; i < bays; i++) {
    for (const s of [-1, 1]) {
      bar(low(i, s), low(i + 1, s), 0.075);
      bar(low(i, s), top(i + 1), 0.042, 0.55);
      bar(top(i + 1), low(i + 1, s), 0.042, 0.55);
    }
    bar(top(i), top(i + 1), 0.08);
    bar(low(i + 1, -1), low(i + 1, 1), 0.042, 0.5);
  }
  // and its tail with the weights
  for (const s of [-1, 1]) bar(v(-0.4, 0.34, s * 0.34), v(-TAIL, 0.34, s * 0.34), 0.075);
  for (let i = 1; i <= 5; i++) bar(v((-TAIL * i) / 5, 0.34, -0.34), v((-TAIL * i) / 5, 0.34, 0.34), 0.05, 0.6);
  for (let i = 0; i < 3; i++) crate(-TAIL + 0.3 + i * 0.36, -0.22, 0, 0.27, 1.05, 0.66, 0.16, 0.7);
  // somebody sits in the cabin: there is light
  crate(0.72, -0.42, 0.52, 0.66, 0.78, 0.56, 0.08, 0.9);
  quad([v(1.06, -0.62, 0.3), v(1.06, -0.62, 0.74), v(1.06, -0.12, 0.74), v(1.06, -0.12, 0.3)], 1.25);
  quad([v(0.48, -0.5, 0.81), v(0.96, -0.5, 0.81), v(0.96, -0.12, 0.81), v(0.48, -0.12, 0.81)], 1.25);
  return geometry();
}

/** Lines of one pixel, so that no part is lost from afar. */
const rails = {
  mast: [-1, 1].flatMap((x) => [-1, 1].flatMap((z) => [v(x * 0.36, 0, z * 0.36), v(x * 0.36, MAST, z * 0.36)])),
  arm: [
    ...[-1, 1].flatMap((s) => [v(-TAIL, 0.34, s * 0.34), v(ARM, 0.34, s * 0.34)]),
    v(0.4, 0.96, 0), v(ARM * 0.82, 0.96, 0),
    // the ropes that hold it
    v(0, 2.3, 0), v(ARM * 0.42, 0.96, 0), v(0, 2.3, 0), v(ARM * 0.8, 0.96, 0), v(0, 2.3, 0), v(-TAIL + 0.2, 0.34, -0.3), v(0, 2.3, 0), v(-TAIL + 0.2, 0.34, 0.3),
  ],
};

/** @param axis  along it the steel grows when the site opens */
const steel = (axis, uniforms, order) => {
  const material = new THREE.ShaderMaterial({
    uniforms: { ...uniforms, uAxis: { value: axis } },
    vertexShader: /* glsl */ `
      attribute float shade;
      uniform vec3 uAxis;
      varying vec3 vSteel; // its light, how far along the axis, how deep in the mirror
      void main() {
        vSteel = vec3(shade, dot(abs(position), uAxis), (modelMatrix * vec4(position, 1.0)).y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uLight, uUp, uDeep;
      varying vec3 vSteel;
      void main() {
        float rest = uUp - vSteel.y;
        if (rest < 0.0) discard;
        float mirrored = vSteel.z < 0.0 ? exp(vSteel.z / uDeep) * 0.4 : 1.0;
        vec3 colour = mix(${PHOS}, ${HOT}, clamp(vSteel.x - 0.7, 0.0, 1.0) * 0.8) * vSteel.x;
        gl_FragColor = vec4((colour + ${HOT} * exp(-rest * 2.6) * step(uUp, 90.0)) * uLight * mirrored, 1.0);
      }`,
    side: THREE.DoubleSide,
  });
  return (geometry, Kind = THREE.Mesh) => {
    const mesh = new Kind(geometry, material);
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    return mesh;
  };
};
const wire = (points, light) => {
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  return geometry.setAttribute("shade", new THREE.Float32BufferAttribute(points.map(() => light), 1));
};

// ── blocks of signs ──────────────────────────────────────────────────────────

const signs = (code, own) =>
  new THREE.ShaderMaterial({
    uniforms: { uGlyphs: code.uGlyphs, uFlow: code.uFlow, ...own },
    vertexShader: /* glsl */ `
      varying vec2 vFace;
      varying vec2 vSeed;
      varying float vDeep;
      void main() {
        vFace = uv;
        vec4 at = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          at = instanceMatrix * at;
          vSeed = vec2(float(gl_InstanceID) * 7.0, dot(normal, vec3(3.0, 11.0, 5.0)));
        #else
          vSeed = vec2(91.0, dot(normal, vec3(3.0, 11.0, 5.0)));
        #endif
        at = modelMatrix * at;
        vDeep = at.y;
        gl_Position = projectionMatrix * viewMatrix * at;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uGlyphs;
      uniform float uFlow, uMade, uHeat, uLight, uDeep;
      varying vec2 vFace, vSeed;
      varying float vDeep;
      ${HASH}
      void main() {
        vec2 at = vFace * vec2(5.0, 4.0);
        vec2 id = floor(at) + vSeed;
        float own = hash(id);
        if (own > uMade) discard; // it comes together sign by sign
        float turn = floor(uFlow * (3.0 + 14.0 * own) + own * 9.0);
        float glyph = floor(hash(id + turn * 0.37) * 64.0);
        vec2 cell = (vec2(mod(glyph, 8.0), floor(glyph / 8.0)) + 0.06 + fract(at) * 0.88) / 8.0;
        float ink = textureGrad(uGlyphs, cell, dFdx(at) / 8.0, dFdy(at) / 8.0).r;
        vec2 e = min(vFace, 1.0 - vFace);
        vec2 px = fwidth(vFace);
        vec2 on = 1.0 - smoothstep(vec2(0.0), max(px * 1.6, vec2(0.05)), e);
        float rim = max(on.x, on.y);
        vec3 colour = ${PHOS} * (0.05 + ink * (0.5 + 0.7 * own)) + ${HOT} * rim * 0.75;
        colour += ${HOT} * uHeat * (0.25 + ink);
        gl_FragColor = vec4(colour * uLight * (vDeep < 0.0 ? exp(vDeep / uDeep) * 0.4 : 1.0), 1.0);
      }`,
  });

// ── the ground ───────────────────────────────────────────────────────────────

const ground = (yard, uniforms) =>
  new THREE.ShaderMaterial({
    uniforms,
    vertexShader: "varying vec2 vAt; void main() { vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: /* glsl */ `
      uniform float uLight, uClock;
      uniform vec3 uUnder; // what hangs on the hook: where, and how near the ground
      uniform vec2 uBed;
      varying vec2 vAt;
      float ruled(float d, float px) { return 1.0 - smoothstep(px * 0.5, px * 1.5, abs(d)); }
      void main() {
        vec2 px = fwidth(vAt);
        float p = max(px.x, px.y);
        vec2 d = vec2(${(yard.w / 2).toFixed(2)}, ${(yard.d / 2).toFixed(2)}) - abs(vAt);
        float edge = min(d.x, d.y);
        float inside = step(0.0, edge);
        float band = step(0.14, edge) * step(edge, 0.52);
        float across = fract((vAt.x + vAt.y) * 1.15);
        float stripes = band * smoothstep(0.0, 0.08, abs(across - 0.5) - 0.23);
        vec2 slab = abs(fract(vAt / 1.4 + 0.5) - 0.5) * 1.4;
        float joints = max(ruled(slab.x, p), ruled(slab.y, p)) * step(0.52, edge);
        // where a block is put together, and a square that follows the load
        vec2 bed = abs(vAt - uBed);
        float around = max(bed.x, bed.y);
        float pad = ruled(around - 0.72, p) + ruled(around - 0.86, p) * step(0.5, min(bed.x, bed.y));
        vec2 load = abs(vAt - uUnder.xy);
        float mark = ruled(max(load.x, load.y) - 0.5, p) * uUnder.z;
        float pool = exp(-dot(vAt, vAt) * 0.075);
        float light = pool * 0.05 + (ruled(edge - 0.1, p) * 0.75 + stripes * 0.3 + joints * 0.1) * (0.45 + 0.55 * pool) + pad * (0.4 + 0.25 * sin(uClock * 4.0)) + mark * 0.8;
        gl_FragColor = vec4(${PHOS} * light * inside * uLight, 1.0);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

/** Signs that fly up when a block arrives, and drift down. */
function sparks(code, uniforms) {
  const count = 46;
  const seed = new Float32Array(count * 3).map(() => Math.random());
  const geometry = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(seed, 3));
  const mesh = new THREE.Points(
    geometry,
    new THREE.ShaderMaterial({
      uniforms: { uGlyphs: code.uGlyphs, ...uniforms },
      vertexShader: /* glsl */ `
        uniform float uSince, uPixels, uScale;
        varying float vLight, vGlyph;
        void main() {
          float t = uSince * (0.75 + 0.5 * position.z);
          float turn = position.x * 6.2832;
          float out_ = 0.35 + (0.6 + 1.5 * position.y) * (1.0 - exp(-t * 2.4));
          vec3 at = vec3(cos(turn) * out_, (1.5 + 2.2 * position.z) * t - 2.6 * t * t, sin(turn) * out_);
          vLight = smoothstep(1.7, 0.2, t) * step(0.0001, uSince);
          vGlyph = floor(position.y * 63.9);
          vec4 view = modelViewMatrix * vec4(at, 1.0);
          gl_Position = projectionMatrix * view;
          gl_PointSize = max(2.0 * uPixels, uScale / -view.z) * step(0.01, vLight);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uGlyphs;
        uniform float uLight;
        varying float vLight, vGlyph;
        void main() {
          vec2 cell = (vec2(mod(vGlyph, 8.0), floor(vGlyph / 8.0)) + vec2(gl_PointCoord.x, 1.0 - gl_PointCoord.y)) / 8.0;
          gl_FragColor = vec4(${HOT} * texture2D(uGlyphs, cell).r * vLight * uLight * 1.3, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = -2.3;
  return mesh;
}

// ── the board on the mast ────────────────────────────────────────────────────

function createBoard(font) {
  const canvas = Object.assign(document.createElement("canvas"), { width: 512, height: 264 });
  const ctx = canvas.getContext("2d");
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false }));
  board.center.set(0, 0.5);
  board.renderOrder = 5;
  board.visible = false;
  let written = "";
  return {
    board,
    write({ title, count, text }) {
      const all = [title, count, text].join("|");
      if (all === written) return;
      written = all;
      ctx.clearRect(0, 0, 512, 264);
      ctx.textBaseline = "middle";
      ctx.textAlign = "left";
      const lines = [[title.toUpperCase(), 82, "#dcf1e8", 84], [count, 60, "#00ff9f", 157], [text, 46, "#8fb5a6", 217]];
      const fonts = lines.map(([, size]) => `${size}px ${font}`);
      const wide = Math.min(504, 44 + Math.max(...lines.map(([line], i) => ((ctx.font = fonts[i]), ctx.measureText(line).width))));
      const plate = new Path2D(`M4 4H${wide}V232L${wide - 28} 260H4Z`);
      ctx.fillStyle = "rgba(2, 10, 8, 0.94)";
      ctx.fill(plate);
      ctx.save();
      ctx.clip(plate);
      // the stripes every building site has
      ctx.fillStyle = "#00c97e";
      for (let x = -40; x < 540; x += 48) ctx.fill(new Path2D(`M${x + 24} 0h24l-28 30h-24z`));
      ctx.restore();
      ctx.strokeStyle = "#00e08c";
      ctx.lineWidth = 5;
      ctx.stroke(plate);
      lines.forEach(([line, , colour, y], i) => {
        Object.assign(ctx, { font: fonts[i], fillStyle: colour });
        ctx.fillText(line, 24, y, 460);
      });
      map.needsUpdate = true;
    },
  };
}

// ── all of it ────────────────────────────────────────────────────────────────

/**
 * @param code   the uniforms of everything that is code; `uToday` belongs to the site
 * @param layout where everything stands, see SITE in plan.js
 * @param cell   how wide a tower is
 * @param landed a block has come to the roof
 */
export function createSite({ code, layout, cell, font, clock, calm, landed }) {
  const { unit, foot: FOOT, bed: BED, pile: PILE, yard: YARD } = layout;
  const group = new THREE.Group();
  group.visible = false;
  const shared = { uLight: { value: 0 }, uDeep: { value: 2.5 } };
  const grown = [{ uUp: { value: 0 } }, { uUp: { value: 0 } }]; // the mast, then the arm

  // the crane
  const crane = new THREE.Group();
  const putMast = steel(v(0, 1, 0), { ...shared, ...grown[0] }, -2.4);
  const mast = new THREE.Group().add(putMast(forgeMast()), putMast(wire(rails.mast, 0.9), THREE.LineSegments));
  const putArm = steel(v(1, 0, 0), { ...shared, ...grown[1] }, -2.4);
  const top = new THREE.Group();
  top.position.y = MAST;
  top.add(putArm(forgeArm()), putArm(wire(rails.arm, 0.9), THREE.LineSegments));

  // what runs along the arm, and swings under it
  const putHook = steel(v(0, 0, 0), { ...shared, uUp: { value: 99 } }, -2.4);
  const small = (work) => {
    const f = forge();
    work(f);
    return f.geometry();
  };
  const trolley = new THREE.Group();
  trolley.position.y = 0.3;
  const swing = new THREE.Group();
  const ropes = putHook(wire([v(-0.1, 0, 0), v(-0.1, -1, 0), v(0.1, 0, 0), v(0.1, -1, 0)], 0.8), THREE.LineSegments);
  const hook = new THREE.Group();
  hook.add(putHook(small(({ crate }) => crate(0, -0.12, 0, 0.34, 0.26, 0.2, 0.3, 1))));
  const reach = BLOCK / 2;
  const slings = putHook(wire([-1, 1].flatMap((x) => [-1, 1].flatMap((z) => [v(0, -0.2, 0), v(x * reach, -SLING, z * reach)])), 0.9), THREE.LineSegments);
  hook.add(slings);
  trolley.add(putHook(small(({ crate }) => crate(0, 0, 0, 0.6, 0.14, 0.7, 0.2, 1))), swing);
  swing.add(ropes, hook);
  top.add(trolley);
  crane.add(mast, top);

  // lights that say where it ends
  const uDots = { value: 1 };
  const lamps = new THREE.Points(
    new THREE.BufferGeometry().setFromPoints([v(0, 2.36, 0), v(ARM, 0.5, 0), v(-TAIL, 0.5, 0)]),
    new THREE.ShaderMaterial({
      uniforms: { uDots, uBlink: clock, ...shared },
      vertexShader: "uniform float uDots, uBlink; varying float vOn; void main() { vOn = mix(0.12, 1.0, step(0.2, sin(uBlink * 3.2 + position.x * 0.12))); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = uDots; }",
      fragmentShader: `uniform float uLight; varying float vOn; void main() { gl_FragColor = vec4(${HOT} * vOn * uLight * 1.6, 1.0); }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  lamps.frustumCulled = false;
  lamps.renderOrder = -2.35;
  top.add(lamps);

  // blocks: the one on the hook, and some that wait
  const box = new THREE.BoxGeometry(BLOCK, BLOCK, BLOCK).translate(0, BLOCK / 2, 0);
  const load = { uMade: { value: 0 }, uHeat: { value: 0 } };
  const block = new THREE.Mesh(box, signs(code, { ...shared, ...load }));
  const waiting = signs(code, { ...shared, uMade: { value: 1 }, uHeat: { value: 0 } });
  const places = [[0, 0, 0], [0.95, 0, 0.04], [0.02, 0, -0.95], [0.97, 0, -0.95], [0.45, 1, -0.4]].map(([x, y, z]) => new THREE.Matrix4().makeRotationY(0.1 * Math.sin(x * 9 + z * 5 + 1)).setPosition(PILE.x + x, y * BLOCK, PILE.z + z));
  const pile = new THREE.InstancedMesh(box, waiting, places.length);
  places.forEach((at, i) => pile.setMatrixAt(i, at));
  for (const mesh of [block, pile]) {
    mesh.frustumCulled = false;
    mesh.renderOrder = -2.45;
  }
  crane.add(pile);

  // the ground of the yard
  const under = { value: v(0, 0, 0) };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(YARD.w, YARD.d).rotateX(-Math.PI / 2), ground(YARD, { ...shared, uClock: clock, uUnder: under, uBed: { value: new THREE.Vector2(BED.x - YARD.x, BED.z - YARD.z) } }));
  floor.position.set(YARD.x, 0.03, YARD.z);
  floor.renderOrder = -3.6;
  crane.add(floor);

  // the metal under the city shows the foot of it once more
  const mirror = new THREE.Group();
  mirror.scale.y = -1;
  const twins = [...mast.children, pile].map((part) => {
    const twin = part.isInstancedMesh ? new THREE.InstancedMesh(part.geometry, part.material, part.count) : new part.constructor(part.geometry, part.material);
    if (part.isInstancedMesh) twin.instanceMatrix = part.instanceMatrix;
    twin.renderOrder = -6;
    twin.frustumCulled = false;
    return twin;
  });
  mirror.add(...twins);
  crane.add(mirror);
  crane.position.copy(FOOT);

  // the scaffolding around the tower: dark over the neon, bright where nothing stands yet
  const cage = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0 }));
  cage.renderOrder = -2.42;
  cage.frustumCulled = false;
  let caged = -1;
  function scaffold(high) {
    if (Math.abs(high - caged) < 0.004) return;
    caged = high;
    const out = (cell / unit) / 2 + 0.1;
    const floors = Math.max(1, Math.round(high / 0.62));
    const step = high / floors;
    const points = [];
    const colours = [];
    const put = (a, b, light, end = light) => {
      points.push(a, b);
      for (const k of [light, end]) colours.push(...(k < 0 ? [0.004, 0.05, 0.03] : [0.1 * k, 1 * k, 0.42 * k]));
    };
    const post = (k, y) => v(k === 0 || k === 3 ? -out : out, y, k < 2 ? -out : out);
    for (let k = 0; k < 4; k++) {
      const next = (k + 1) % 4;
      put(post(k, 0), post(k, high), -1);
      put(post(k, high), post(k, high + 2.3), 1, 0.15);
      for (let i = 1; i <= floors; i++) put(post(k, i * step), post(next, i * step), -1);
      for (let i = 0; i < floors; i++) put(post(i % 2 ? next : k, i * step), post(i % 2 ? k : next, (i + 1) * step), -1);
      [0.86, 1.72].forEach((up, i) => put(post(k, high + up), post(next, high + up), 0.75 - i * 0.4));
    }
    cage.geometry.dispose();
    cage.geometry = new THREE.BufferGeometry().setFromPoints(points).setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  }

  const spark = { uSince: { value: 0 }, uPixels: { value: 1 }, uScale: { value: 1 } };
  const burst = sparks(code, { ...shared, ...spark });
  const { board, write } = createBoard(font);
  group.add(crane, cage, block, burst);

  let light = 0;
  let clockwork = 0; // seconds of work
  let since = 99; // seconds since the last block has landed
  let [turn, speed, lean, pull] = [null, 0, 0, 0]; // of the arm, and of the load that follows it
  const at = v();
  const frame = new THREE.Box3();
  const ease = (t, from, to) => smoothstep(t, from, to);
  const angle = (x, z) => Math.atan2(-z, x);

  return {
    group,
    board,
    write,
    /** What has to be in sight for it, counted from today's tower. */
    claims() {
      const size = unit * knobs.siteSize;
      const corners = [-1, 1].flatMap((x) => [-1, 1].map((z) => v(FOOT.x + YARD.x + (x * YARD.w) / 2, 0, FOOT.z + YARD.z + (z * YARD.d) / 2)));
      return [...corners, v(FOOT.x, MAST + 2.4, FOOT.z)].map((corner) => corner.multiplyScalar(size));
    },
    /** How far away a ray meets the site; Infinity if it does not. */
    hit(ray) {
      const { x, y, z } = group.position;
      const s = group.scale.x;
      const box = (x1, y1, z1, x2, y2, z2) => {
        frame.min.set(x + x1 * s, y + y1 * s, z + z1 * s);
        frame.max.set(x + x2 * s, y + y2 * s, z + z2 * s);
        return ray.intersectBox(frame, at)?.distanceTo(ray.origin) ?? Infinity;
      };
      const [fx, fz] = [FOOT.x + YARD.x, FOOT.z + YARD.z];
      return Math.min(
        box(fx - YARD.w / 2, 0, fz - YARD.d / 2, fx + YARD.w / 2, 1.6, fz + YARD.d / 2),
        box(FOOT.x - 0.8, 0, FOOT.z - 0.8, FOOT.x + 0.8, MAST + 1.5, FOOT.z + 0.8),
        box(-0.7, 0, -0.7, 0.7, caged + 2, 0.7),
      );
    },
    /**
     * @param shown  1 while the site can be seen
     * @param foot   where today's tower stands, with its height in y
     */
    update({ dt, shown, foot, camera, pixels }) {
      const quiet = calm ? 1 : 1 - Math.exp(-dt * 3);
      light += (shown - light) * (shown ? quiet : Math.min(1, quiet * 2.4));
      group.visible = light > 0.01;
      code.uToday.value.set(foot.x, foot.z, light, 99);
      board.visible = group.visible;
      if (!group.visible) {
        clockwork = 0;
        since = 99;
        return;
      }
      clockwork += dt;
      since += dt;
      // however hard the day was, the arm goes over its roof
      const size = unit * knobs.siteSize * Math.max(1, foot.y / (unit * knobs.siteSize) / (MAST - 4.6));
      group.position.set(foot.x, 0, foot.z);
      group.scale.setScalar(size);
      shared.uLight.value = light * knobs.siteLight;
      shared.uDeep.value = Math.max(0.05, knobs.mirrorDeep);
      mirror.visible = unit === 1 && knobs.mirror > 0;
      grown[0].uUp.value = calm || clockwork > 1.6 ? 99 : MAST * ease(clockwork, 0.1, 1.5) + 0.01;
      grown[1].uUp.value = calm || clockwork > 2.6 ? 99 : ARM * ease(clockwork, 1.4, 2.5);
      top.visible = calm || clockwork > 1.4;
      const roof = foot.y / size;
      scaffold(roof);
      cage.material.opacity = light;

      // One block: it comes together, goes up, over the city, down, and melts.
      const work = clockwork - 2.4;
      const t = calm ? 0.46 : work < 0 ? 0 : (work / knobs.siteEvery) % 1;
      const home = angle(-FOOT.x, -FOOT.z);
      let yard = angle(BED.x, BED.z);
      if (yard < home - Math.PI) yard += Math.PI * 2; // the way that leads in front of the city
      const over = ease(t, 0.32, 0.56) - ease(t, 0.8, 0.98);
      const to = lerp(yard, home + (home < yard - Math.PI ? Math.PI * 2 : 0), over);
      const was = turn ?? to;
      turn = to;
      top.rotation.y = to;
      trolley.position.x = lerp(Math.hypot(BED.x, BED.z), Math.hypot(FOOT.x, FOOT.z), over);
      // the load lags behind and swings out
      if (dt > 0 && !calm) {
        const now = clamp((to - was) / dt, -4, 4);
        const push = clamp((now - speed) / dt, -30, 30);
        speed = now;
        pull += (-7 * lean - 1.1 * pull + push * 0.35) * dt;
        lean = clamp(lean + pull * dt, -0.3, 0.3);
      }
      swing.rotation.x = lean;

      const bed = 0.06;
      const high = Math.max(roof + 2.6, 5.6);
      const down = t < 0.32 ? lerp(bed, high, ease(t, 0.16, 0.34)) : t < 0.67 ? lerp(high, roof, ease(t, 0.55, 0.66)) : lerp(roof, high, ease(t, 0.68, 0.8));
      const bottom = t > 0.88 ? lerp(high, bed, ease(t, 0.88, 1)) : down;
      const long = MAST + 0.3 - (bottom + BLOCK + SLING);
      ropes.scale.y = long;
      hook.position.y = -long;
      slings.visible = t > 0.13 && t < 0.672;

      // the block is not a child of the hook: it stays where it was put
      const held = t > 0.13 && t < 0.665;
      load.uMade.value = t < 0.665 ? ease(t, 0.01, 0.12) * 1.02 : 1.02;
      load.uHeat.value = Math.exp(-Math.abs(t - 0.14) * 60) * 0.8 + (t > 0.63 ? ease(t, 0.63, 0.67) * 0.9 : 0);
      const melt = ease(t, 0.665, 0.77);
      block.visible = t < 0.77;
      block.scale.set(1, Math.max(0.001, 1 - melt), 1);
      if (held) {
        at.set(0, -SLING - BLOCK, 0);
        crane.updateMatrixWorld();
        hook.localToWorld(at);
        group.worldToLocal(at);
        block.position.copy(at);
        block.rotation.y = to;
      } else if (t <= 0.13) {
        block.position.set(FOOT.x + BED.x, bed, FOOT.z + BED.z);
        block.rotation.y = yard;
      } else {
        block.position.x += (0 - block.position.x) * quiet * 3;
        block.position.z += (0 - block.position.z) * quiet * 3;
        block.position.y = roof;
        block.rotation.y = to;
      }
      if (!calm && t > 0.665 && t < 0.78 && since > knobs.siteEvery * 0.4) {
        since = 0;
        landed?.();
      }
      code.uToday.value.w = since < 6 ? since * 5.5 * unit : 99;
      under.value.set(block.position.x - FOOT.x - YARD.x, block.position.z - FOOT.z - YARD.z, block.visible && t > 0.12 ? 0.5 : 0);
      spark.uSince.value = since < 3 ? since : 0;
      spark.uPixels.value = pixels;
      spark.uScale.value = 0.3 * size * (innerHeight / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) * pixels;
      burst.visible = since < 3;
      burst.position.set(0, roof, 0);

      uDots.value = 3.4 * pixels;
      // the board hangs on the mast and can be read from everywhere
      board.position.set(foot.x + (FOOT.x + 0.5) * size, 3.1 * size, foot.z + FOOT.z * size);
      const far = camera.position.distanceTo(board.position);
      const wide = 0.5 * far ** 0.68 * unit ** 0.32;
      board.scale.set(wide, (wide * 264) / 512, 1);
      board.material.opacity = calm ? light : light * ease(clockwork, 1.2, 1.8);
    },
  };
}
