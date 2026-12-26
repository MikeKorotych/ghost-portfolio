// The owner's head as a net of thin light, a relative of the globe that used to
// turn here: small facets, lines as fine as the rings around it, and the same
// code that runs down the towers. The facets are dark and solid, so they hide
// the far side; the outline is found anew for every angle.
import * as THREE from "three";
import { STREAM } from "./code.js";
import { look as knobs } from "./look.js";
import FACE from "./data/face-points.js";

const SCALE = 0.31; // scene units per centimetre
const PLACE = { x: 0, y: 0.3, z: -0.7 };
const FORM = 3.4; // seconds the drawing takes
const TAU = Math.PI * 2;

const { clamp, lerp, randFloat } = THREE.MathUtils;

// ── the drawing ─────────────────────────────────────────────────────────────
// Points beside those of the face. `both` is the right side of the head (x < 0)
// and gets a twin on the left.
const MIDDLE = {
  crown: [0, 15.3, -0.6],
  back: [0, 13, -6.4],
  skull: [0, 7.6, -8.7],
  nape: [0, -1.5, -6.8],
  throat: [0, -8.7, 6.4],
  apple: [0, -10.8, 6.9],
  pit: [0, -13.4, 6.3],
  chest: [0, -16.2, 7.6],
  tip: [0, -20.6, 6.6],
};
const BOTH = {
  // ear
  earFront: [-7.5, 4.5, 1.9],
  earTop: [-8.2, 5.9, 0.5],
  earBack: [-9.6, 4.8, -1.1],
  earLow: [-9.2, 1.9, -1.3],
  lobe: [-8, -1.3, 0.1],
  earHole: [-7.3, 0.8, 1.9],
  shell: [-7.9, 2.7, 0.2],
  // cropped sides
  burn: [-7.5, 1.7, 3.5],
  side: [-8.9, 9.4, 0.6],
  sideBack: [-8.2, 6.4, -3.6],
  high: [-6.6, 13, -1.6],
  rear: [-5.4, 10.8, -6.2],
  hollow: [-5.6, 2.4, -6.4],
  // neck and bust
  corner: [-5.8, -3.9, 1.6],
  neck: [-3.3, -8.2, 5],
  neckSide: [-5.1, -9.2, 0.8],
  collar: [-5.1, -12.5, 4.2],
  shoulder: [-9.3, -13.1, 0.4],
  arm: [-9.6, -15, 2],
  rib: [-5.6, -17.9, 5],
  heart: [-3.2, -14.9, 6.9],
};
// The hair in front is combed to the right side of the head and has no twin.
const HAIR = {
  t0: [-8, 5.9, 5.6], v0: [-7.4, 8.3, 7.1],
  t1: [-6.9, 5.7, 8.5], v1: [-5.2, 8.4, 9.7],
  t2: [-5, 6, 10.2], v2: [-3, 8.9, 10.7],
  t3: [-2.6, 6.6, 11.2], v3: [-0.3, 9.3, 10.8],
  t4: [0.3, 7.5, 11.1], v4: [2.4, 9.9, 10.2],
  t5: [3.3, 8.4, 10.2], v5: [5.2, 9.8, 8.7],
  t6: [6.6, 7.4, 7.5], v6: [7.9, 7.4, 5],
  c0: [-8.1, 11, 4.4], c1: [-5.4, 13.2, 6.4], c2: [-2.3, 14.5, 7.2],
  c3: [0.9, 15.2, 6.9], c4: [4, 14.7, 6.2], c5: [6.6, 13.1, 4.8], c6: [8.4, 10.8, 3.4],
};

// Facets of one half; the other half is a mirror of them.
const HALF = `
  10 67 9 | 67 107 9 | 67 105 107 | 67 54 105 | 54 70 105 | 54 127 70
  9 107 55 | 9 55 168 | 107 105 70 46 52 55
  55 52 158 133 | 52 160 158 | 52 46 33 160 | 70 127 33 46
  168 55 133 122 | 168 122 51 5 | 5 51 45 4 | 122 133 129 51 | 51 129 98 45 | 4 45 98 2
  133 153 118 | 133 118 129 | 153 144 118 | 144 33 123 118 | 33 127 234 123
  118 123 205 | 129 118 205 | 234 132 123 | 123 132 172 214 | 123 214 205
  129 205 216 | 205 214 216 | 98 129 216 | 98 216 61 40 | 216 214 61
  2 98 37 0 | 98 40 37 | 0 37 40 61 13 | 13 61 91 17 | 61 214 204 91
  17 91 204 18 | 18 204 176 152 | 204 214 150 176 | 214 172 150
  127 earFront burn 234 | 234 burn earHole 132 | 132 earHole lobe corner 172
  earFront earTop shell | earTop earBack shell | earBack earLow shell
  earLow lobe shell | lobe earHole shell | earHole burn earFront shell
  earTop side sideBack earBack | earBack sideBack hollow earLow | earLow hollow corner lobe
  side high rear sideBack | sideBack rear hollow | high crown back rear
  rear back skull hollow | hollow skull nape corner
  152 176 neck throat | 176 150 neck | 150 172 corner neck | corner neckSide neck
  throat neck collar pit apple | neck neckSide collar | neckSide shoulder collar
  corner nape neckSide | pit collar heart chest | collar shoulder arm heart
  heart arm rib | chest heart rib tip
`;
// `r:` and `l:` are the right and the left side of the head.
const FRINGE = `
  c0 t0 v0 | c1 v0 t1 v1 | v0 c1 c0 | c2 v1 t2 v2 | v1 c2 c1 | c3 v2 t3 v3 | v2 c3 c2
  c4 v3 t4 v4 | v3 c4 c3 | c5 v4 t5 v5 | v4 c5 c4 | c6 v5 t6 v6 | v5 c6 c5
  t0 c0 r:side r:earTop r:earFront | v6 c6 l:side l:earTop l:earFront
  c0 c1 r:high r:side | c1 c2 crown r:high | c2 c3 crown | c3 c4 crown
  c4 c5 l:high crown | c5 c6 l:side l:high | t0 r:earFront r:127 | v6 l:earFront l:127 l:54
`;
// Lines the likeness hangs on are heavier than the seams between other facets.
const STRONG = `
  107 105 70 46 | 46 52 55 107 | 33 160 158 133 | 129 98 2
  61 40 37 0 | 13 61 | 61 91 17 | 172 150 176 152 | 132 172 | heart rib | throat pit
`;
// Under the hair: seams nobody should see.
const HIDDEN = "10 67 54 127 | 127 earFront | v6 54";
// widths in centimetres; with them goes how bright a line is, 0..1
const HEAVY = 0.1;
const MEDIUM = 0.085;
const FINE = 0.05;
const NET = 0.035;

function collect() {
  const points = new Map();
  const add = (name, at, lid = 0) => points.set(name, { at: new THREE.Vector3(...at), lid });
  for (const [name, at] of Object.entries({ ...FACE.middle, ...MIDDLE, ...HAIR })) add(name, at);
  for (const [name, at] of Object.entries(FACE.right)) add(`r:${name}`, at);
  for (const [name, at] of Object.entries(FACE.left)) add(`l:${name}`, at);
  for (const [name, [x, y, z]] of Object.entries(BOTH)) {
    add(`r:${name}`, [x, y, z]);
    add(`l:${name}`, [-x, y, z]);
  }
  // the lids: how far the upper one has to go to meet the lower one
  for (const side of ["r:", "l:"]) {
    for (const [up, down] of [[160, 144], [158, 153]]) {
      const lid = points.get(side + up);
      lid.at.y += 0.16; // drawn eyes need more light than real ones
      lid.lid = lid.at.y - points.get(side + down).at.y - 0.06;
    }
  }

  const list = (text) => text.trim().split(/[|\n]/).map((row) => row.trim().split(/\s+/)).filter((row) => row.length > 1);
  const on = (side) => (name) => (points.has(name) ? name : side + name);
  const both = (text) => list(text).flatMap((row) => [row.map(on("r:")), row.map(on("l:"))]);
  return { points, facets: [...both(HALF), ...list(FRINGE)], strong: both(STRONG), hidden: both(HIDDEN), locks: list(FRINGE).slice(0, 13).filter((row) => row.length === 4) };
}

/** Facets, each split into four on a smooth surface, and the edges of the net. */
function build() {
  const { points, facets, strong, hidden, locks } = collect();
  const key = (a, b) => (a < b ? `${a} ${b}` : `${b} ${a}`);
  const [d, e] = [new THREE.Vector3(), new THREE.Vector3()];
  const facing = (a, b, c) => {
    const n = d.subVectors(b, a).cross(e.subVectors(c, a)).normalize().clone();
    d.addVectors(a, b).add(c).divideScalar(3);
    d.set(d.x, d.y - clamp(d.y, -14, 7), d.z + 1);
    return n.dot(d) < 0 ? n.negate() : n;
  };

  // the rough facets: triangles, and the edges the likeness was drawn with
  const rough = facets.flatMap((names) => names.slice(1, -1).map((name, i) => [names[0], name, names[i + 2]]));
  const drawn = new Map();
  for (const names of facets) names.forEach((name, i) => drawn.set(key(name, names[(i + 1) % names.length]), { width: FINE, light: 0.42 }));
  for (const names of strong) for (let i = 1; i < names.length; i++) if (drawn.has(key(names[i - 1], names[i]))) drawn.set(key(names[i - 1], names[i]), { width: MEDIUM, light: 0.95 });
  const gone = new Set(hidden.flatMap((names) => names.slice(1).map((name, i) => key(names[i], name))));

  const smooth = new Map([...points.keys()].map((name) => [name, new THREE.Vector3()]));
  const uses = new Map();
  for (const names of rough) {
    const n = facing(...names.map((name) => points.get(name).at));
    names.forEach((name, i) => {
      smooth.get(name).add(n);
      const id = key(name, names[(i + 1) % 3]);
      uses.set(id, (uses.get(id) ?? 0) + 1);
    });
  }
  smooth.forEach((n) => n.normalize());

  /** The point between two others, lifted onto the curve their normals ask for. */
  const between = (a, b) => {
    const id = `(${key(a, b)})`;
    if (!points.has(id)) {
      const [p, q] = [points.get(a), points.get(b)];
      const at = p.at.clone().lerp(q.at, 0.5);
      if (uses.get(key(a, b)) > 1) {
        d.subVectors(q.at, p.at);
        const [up, down] = [d.dot(smooth.get(a)) / 8, -d.dot(smooth.get(b)) / 8];
        at.addScaledVector(smooth.get(a), -up).addScaledVector(smooth.get(b), -down);
      }
      points.set(id, { at, lid: (p.lid + q.lid) / 2 });
    }
    return id;
  };

  const position = [];
  const normals = [];
  const lids = [];
  const edges = new Map();
  for (const [a, b, c] of rough) {
    const [ab, bc, ca] = [between(a, b), between(b, c), between(c, a)];
    const parents = new Map([[key(a, ab), key(a, b)], [key(ab, b), key(a, b)], [key(b, bc), key(b, c)], [key(bc, c), key(b, c)], [key(c, ca), key(c, a)], [key(ca, a), key(c, a)]]);
    for (const names of [[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]]) {
      const at = names.map((name) => points.get(name).at);
      const n = facing(...at);
      names.forEach((name, i) => {
        position.push(...at[i]);
        normals.push(...n);
        lids.push(points.get(name).lid);
        const id = key(name, names[(i + 1) % 3]);
        const parent = parents.get(id);
        if (gone.has(parent)) return;
        if (!edges.has(id)) edges.set(id, { a: name, b: names[(i + 1) % 3], sides: [], ...(drawn.get(parent) ?? { width: NET, light: 0.2 }) });
        edges.get(id).sides.push(n);
      });
    }
  }
  // the free rim: the locks over the forehead; the bust just ends
  for (const edge of edges.values()) if (edge.sides.length === 1 && points.get(edge.a).at.y > 0) Object.assign(edge, { width: MEDIUM, light: 0.8 });

  const solid = new THREE.BufferGeometry();
  solid.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  solid.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  solid.setAttribute("lid", new THREE.Float32BufferAttribute(lids, 1));

  const lines = [...edges.values()].map(({ a, b, sides, width, light }) => ({
    a: points.get(a).at,
    b: points.get(b).at,
    lids: [points.get(a).lid, points.get(b).lid],
    sides,
    width,
    accent: light,
  }));
  // strands: every lock is combed from its crest to its tip
  const p = (name) => points.get(name).at;
  for (const [crest, left, tip, right] of locks) {
    for (const [side, k] of [[left, 0], [left, 0.3], [left, 0.55], [left, 0.8], [right, 0.3], [right, 0.55], [right, 0.8]]) {
      const end = p(tip).clone().lerp(p(side), k);
      const start = p(crest).clone().lerp(p(side), k * 0.3);
      const bow = start.clone().lerp(end, 0.5).add(v3(0, 0.35, 0.5));
      lines.push({ a: start, b: bow, width: FINE, accent: 0.45 }, { a: bow, b: end, width: FINE, accent: 0.45 });
    }
  }
  return { points, solid, lines };
}

/** A list of strokes as ribbons that the vertex shader keeps turned to the eye.
 * `city` is where they fall when the head comes apart: { half, deep, z }. */
function strokes(lines, city) {
  const quad = new THREE.InstancedBufferGeometry();
  quad.setAttribute("position", new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3));
  quad.setIndex([0, 1, 2, 0, 2, 3]);
  const fill = (name, size, of) => quad.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(lines.flatMap(of)), size));
  const none = new THREE.Vector3();
  fill("a", 3, (l) => [...l.a]);
  fill("b", 3, (l) => [...l.b]);
  fill("n1", 3, (l) => [...(l.sides?.[0] ?? none)]);
  fill("n2", 3, (l) => [...(l.sides?.[1] ?? none)]);
  fill("ends", 4, (l) => [l.lids?.[0] ?? 0, l.lids?.[1] ?? 0, l.from ?? 0, l.a.distanceTo(l.b)]);
  // width, accent 0..1, period of the dashes, when it is drawn 0..1
  fill("look", 4, (l) => [l.width, l.accent ?? 0, l.dash ?? 0, l.when ?? clamp((15 - (l.a.y + l.b.y) / 2) / 36, 0, 1) * 0.7]);
  fill("eye", 1, (l) => [l.eye ?? 0]);
  // x and z of the place where it lands, when it goes (the bust first, the hair
  // last), and how long a spark it becomes
  fill("fall", 4, (l) => [randFloat(-city.half, city.half), city.z + randFloat(-city.deep, city.deep), clamp(((l.a.y + l.b.y) / 2 + 20) / 36, 0, 1) * 0.72 + Math.random() * 0.28, randFloat(0.2, 0.75)]);
  quad.instanceCount = lines.length;
  return quad;
}

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

function path(points, look, closed = false) {
  const out = [];
  let from = 0;
  for (let i = 0; i < points.length - (closed ? 0 : 1); i++) {
    const [a, b] = [points[i], points[(i + 1) % points.length]];
    out.push({ a, b, from, ...look });
    from += a.distanceTo(b);
  }
  return out;
}

function ring(x, y, z, radius, look, steps = 48, from = 0, to = TAU) {
  const whole = to - from >= TAU - 1e-4;
  const points = Array.from({ length: steps + (whole ? 0 : 1) }, (_, i) => {
    const a = from + ((to - from) * i) / steps;
    return v3(x + Math.cos(a) * radius, y + Math.sin(a) * radius, z);
  });
  return path(points, look, whole);
}

/** Round glasses where the photo has them, with a glint on both lenses. */
function glasses() {
  const [cx, cy, cz, half, radius] = [0.1, 2.49, 11.5, 3.35, 2.42];
  const wire = { width: 0.09, accent: 1, when: 0.55 };
  const out = [];
  const lean = (p) => p.setZ(p.z + (p.y - cy) * 0.19 - Math.abs(p.x - cx) * 0.02);
  for (const s of [-1, 1]) {
    const rim = (degrees, r = radius) => {
      const a = THREE.MathUtils.degToRad(degrees);
      return lean(v3(cx + s * (half + Math.cos(a) * r), cy + Math.sin(a) * r, cz));
    };
    out.push(...path(Array.from({ length: 44 }, (_, i) => rim((i * 360) / 44)), wire, true));
    out.push(...path([rim(14), rim(12, radius + 0.55).add(v3(0, 0, -0.5)), v3(s * 8.1, 4.8, 2.2), v3(s * 8.5, 3.6, -0.6)], wire));
    out.push(...path([rim(128, radius * 0.72), rim(196, radius * 0.72)], { ...wire, width: 0.035, accent: 0.4 }));
    out.push(...path([rim(116, radius * 0.5), rim(206, radius * 0.5)], { ...wire, width: 0.035, accent: 0.4 }));
    if (s < 0) out.push(...path([rim(146), lean(v3(cx, cy + 1.55, cz + 0.25)), lean(v3(cx + half - Math.cos(0.593) * radius, cy + Math.sin(0.593) * radius, cz))], wire));
  }
  return out;
}

/** Irises: rings that sit behind the lids and look around. */
function irises(points) {
  return ["r:", "l:"].flatMap((side) => {
    const c = v3(0, 0, 0);
    for (const name of [33, 160, 158, 133, 153, 144]) c.addScaledVector(points.get(side + name).at, 1 / 6);
    c.z -= 0.1;
    return [
      ...ring(c.x, c.y + 0.06, c.z, 0.56, { width: 0.05, accent: 1, eye: 1, when: 0.6 }, 16),
      ...ring(c.x, c.y + 0.06, c.z, 0.08, { width: 0.16, accent: 1, eye: 1, when: 0.6 }, 6),
    ];
  });
}

/** The chain from the photo, laid over the bust. */
const chain = () => {
  const half = [v3(-6.4, -10.4, 1.6), v3(-5.4, -12.7, 4.6), v3(-3.1, -14.6, 7.1), v3(0, -15.7, 7.9)];
  return path([...half, ...half.slice(0, 3).reverse().map((p) => v3(-p.x, p.y, p.z))], { width: 0.07, accent: 0.6, dash: 0.42 });
};

/** Two rings of the sight that found the ghost, behind the head. */
const ornament = () => [
  ...ring(0, 4, -12, 14.6, { width: 0.05, accent: 0.45, dash: 1.9, when: 0.15 }, 96),
  ...ring(0, 4, -14, 17.6, { width: 0.07, accent: 0.4, dash: 0.62, when: 0.2 }, 96, 0.25, Math.PI - 0.25),
];

// ── shaders ─────────────────────────────────────────────────────────────────
const MOVE = /* glsl */ `
  uniform float uBlink, uForm, uScatter;
  uniform vec4 uTear; // height, half width, shift, strength
  vec3 moved(vec3 p, float lid) {
    p.y -= lid * uBlink;
    float inside = 1.0 - smoothstep(uTear.y * 0.8, uTear.y, abs(p.y - uTear.x));
    p.x += uTear.z * uTear.w * inside;
    return p;
  }
`;

const SOLID = {
  vertexShader: /* glsl */ `
    ${MOVE}
    attribute float lid;
    varying vec3 vAt;
    varying float vLight, vRim;
    void main() {
      vAt = position;
      vec3 n = normalize(mat3(modelMatrix) * normal);
      vec4 view = modelViewMatrix * vec4(moved(position, lid), 1.0);
      // a lamp above on the left, and neon that grazes the edges
      vLight = max(0.0, dot(n, normalize(vec3(-0.55, 0.6, 0.6))));
      vRim = pow(1.0 - abs(dot(normalize(normalMatrix * normal), normalize(view.xyz))), 2.5);
      gl_Position = projectionMatrix * view;
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 uBody;
    uniform float uForm, uShade, uCode, uSolid, uScatter;
    varying vec3 vAt;
    varying float vLight, vRim;
    ${STREAM}
    void main() {
      // the bust dissolves into the air
      float whole = smoothstep(-20.0, -12.5, vAt.y + codeHash(floor(vAt.xy * 1.6)) * 4.0);
      if (min(uForm / 0.35, whole) * (1.0 - smoothstep(0.0, 0.3, uScatter)) < codeHash(floor(gl_FragCoord.xy / 2.0)) + 0.001) discard;
      // the code of the towers, wrapped around the head
      vec2 at = vec2(atan(vAt.x, vAt.z + 1.0) * 14.0, vAt.y / 0.75);
      vec2 code = stream(at, 5.0, 17.0);
      float far = smoothstep(0.3, 0.8, max(fwidth(at.y), 0.0));
      float ink = uCode * mix(code.x * (0.22 + 0.5 * vLight) + code.y * 0.5, 0.05, far) * smoothstep(0.55, 1.0, uForm);
      gl_FragColor = vec4(vec3(0.0016, 0.0062, 0.005) + uBody * (ink + uShade * (0.012 + vLight * 0.045 + vRim * 0.13)), uSolid);
    }`,
};

const STROKE = {
  vertexShader: /* glsl */ `
    ${MOVE}
    uniform vec2 uGaze;
    uniform float uPixel; // size of a pixel at distance 1
    uniform float uScale;
    uniform float uWidth;
    uniform float uThin; // pixels under which no line goes
    attribute vec3 a, b, n1, n2;
    attribute vec4 ends, look, fall;
    attribute float eye;
    varying float vSide, vHalf, vAlong, vAccent, vDash, vFade, vHot, vLow, vGone;
    void main() {
      vec3 shift = vec3(uGaze * eye, 0.0);
      vec4 p = modelViewMatrix * vec4(moved(a + shift, ends.x), 1.0);
      vec4 q = modelViewMatrix * vec4(moved(b + shift, ends.y), 1.0);
      // the head comes apart: every line falls into the city and turns into a spark
      vGone = clamp((uScatter * 1.42 - fall.z) / 0.42, 0.0, 1.0);
      if (vGone > 0.0) {
        vec3 from = (modelMatrix * vec4((a + b) * 0.5, 1.0)).xyz;
        vec2 over = mix(from.xz, fall.xy, smoothstep(0.0, 0.95, vGone));
        vec3 at = vec3(over.x, mix(from.y, 0.2, vGone * vGone), over.y);
        vec3 half_ = mix((modelMatrix * vec4(b - a, 0.0)).xyz * 0.5, vec3(0.0, fall.w, 0.0), smoothstep(0.05, 0.5, vGone));
        p = viewMatrix * vec4(at - half_, 1.0);
        q = viewMatrix * vec4(at + half_, 1.0);
      }
      // an edge between a facet that looks here and one that looks away is the outline
      vec3 m = (p.xyz + q.xyz) * 0.5;
      float f1 = dot(normalMatrix * n1, -m);
      float f2 = dot(normalMatrix * n2, -m);
      float outline = vGone <= 0.0 && dot(n1, n1) > 0.5 && f1 * f2 <= 0.0 ? 1.0 : 0.0;
      float width = max(look.x, outline * ${HEAVY.toFixed(3)}) * uScale * uWidth;

      float drawn = clamp((uForm - look.w) / 0.28, 0.0, 1.0);
      q = mix(p, q, drawn);
      vec4 at = mix(p, q, position.x);
      vec3 at_ = mix(a, b, position.x);
      float pixel = uPixel * -at.z;
      float px = width / pixel;
      float least = uThin * (outline > 0.5 ? 1.3 : look.x > 0.08 ? 1.2 : 1.0);
      vFade = drawn <= 0.0 ? 0.0 : clamp(px / least, 0.45, 1.0);
      px = max(px, least);
      vHalf = px * 0.5;
      float reach = vHalf + 1.0;
      vec2 along = normalize(q.xy / -q.z - p.xy / -p.z + vec2(1e-7, 0.0));
      at.xy += (vec2(-along.y, along.x) * position.y + along * (position.x * 2.0 - 1.0) * 0.4) * reach * pixel;
      vSide = position.y * reach;
      vAlong = ends.z + ends.w * position.x * drawn;
      vAccent = look.y;
      vDash = look.z;
      vHot = outline;
      vLow = at_.y;
      gl_Position = projectionMatrix * at;
      // a hair nearer than it is, so that it lies on top of its own facets
      vec4 near = projectionMatrix * vec4(at.xyz * (1.0 + (eye > 0.5 ? 0.0 : 0.35) * uScale / at.z), 1.0);
      gl_Position.z = near.z / near.w * gl_Position.w;
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 uBody;
    uniform float uCrawl, uLines, uNet;
    varying float vSide, vHalf, vAlong, vAccent, vDash, vFade, vHot, vLow, vGone;
    void main() {
      float ink = 1.0 - smoothstep(vHalf - 0.5, vHalf + 0.5, abs(vSide));
      if (vDash > 0.0) ink *= step(fract(vAlong / vDash + uCrawl), vDash > 1.0 ? 0.6 : 0.42);
      ink *= vFade * smoothstep(-19.0, -12.0, vLow);
      if (ink < 0.01) discard;
      float net = vAccent < 0.3 && vHot < 0.5 ? uNet : 1.0;
      vec3 colour = uBody * max(vAccent, vHot * 0.9) * uLines * net;
      if (vGone > 0.0) {
        ink *= min(1.0, net) * (1.0 - smoothstep(0.88, 1.0, vGone));
        if (ink < 0.01) discard;
        colour = mix(colour, vec3(0.5, 1.0, 0.78) * (0.35 + 0.65 * vAccent) * uLines, smoothstep(0.1, 0.7, vGone));
      }
      gl_FragColor = vec4(colour, ink);
    }`,
};

// ── the head itself ─────────────────────────────────────────────────────────
/**
 * @param calm  the visitor prefers reduced motion: a still head
 * @param size  1 is the size of the ring
 * @param code  { uGlyphs, uFlow } of the city
 * @param city  { half, deep, z } where the lines land when the head comes apart
 */
export function createFace({ calm = false, size = 1, code, city = { half: 20, deep: 2.6, z: -2 } }) {
  const group = new THREE.Group();
  group.position.set(PLACE.x, PLACE.y, PLACE.z);
  const head = new THREE.Group();
  const behind3d = new THREE.Group(); // turns less than the head, so there is depth
  group.add(behind3d, head);

  const uniforms = {
    uBody: { value: new THREE.Color("#00ff9f") },
    uForm: { value: calm ? 1 : 0 },
    uBlink: { value: 0 },
    uScatter: { value: 0 },
    uGaze: { value: new THREE.Vector2() },
    ...code,
    uCrawl: { value: 0 }, // of the dashes
    uTear: { value: new THREE.Vector4() },
    uPixel: { value: 0.001 },
    uScale: { value: SCALE },
    uThin: { value: 1 },
    uWidth: { value: 1 },
    uLines: { value: 1 },
    uNet: { value: 1 },
    uShade: { value: 1 },
    uCode: { value: 1 },
    uSolid: { value: 1 },
  };
  const { points, solid, lines } = build();
  const over = { value: 1 }; // how bright the lines of the head are, apart from the rings behind it
  const [ink, rings] = [{ ...uniforms, uLines: over }, uniforms].map((own) => new THREE.ShaderMaterial({ ...STROKE, uniforms: own, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }));
  const facets = new THREE.Mesh(solid, new THREE.ShaderMaterial({ ...SOLID, uniforms, side: THREE.DoubleSide, transparent: true, depthWrite: true, forceSinglePass: true }));
  const drawing = new THREE.Mesh(strokes([...lines, ...glasses(), ...irises(points), ...chain()], city), ink);
  const backdrop = new THREE.Mesh(strokes(ornament(), city), rings);
  // over the rings of the hub, under the edges of the towers and the screens
  [backdrop, facets, drawing].forEach((mesh, i) => (mesh.renderOrder = -2.3 + i * 0.1));
  for (const mesh of [drawing, backdrop]) mesh.frustumCulled = false; // the box of an instance says nothing
  // a dark wall inside the skull: nothing shines through the eyes
  const inside = new THREE.Mesh(new THREE.PlaneGeometry(11, 5).translate(0, 3, 7.4), new THREE.MeshBasicMaterial({ color: "#010504" }));
  head.add(facets, inside, drawing);
  behind3d.add(backdrop);

  const pointer = { x: 0, y: 0, seen: -99, fresh: false };
  const follow = (e) => {
    if (!e.isPrimary) return;
    pointer.x = (e.clientX / innerWidth) * 2 - 1;
    pointer.y = 1 - (e.clientY / innerHeight) * 2;
    pointer.fresh = true;
  };
  if (!calm) {
    addEventListener("pointermove", follow, { passive: true });
    addEventListener("pointerdown", follow, { passive: true });
  }

  const centre = new THREE.Vector3();
  const world = new THREE.Vector3();
  const look = { yaw: 0, pitch: 0, eyeYaw: 0, eyePitch: 0 };
  const idle = { yaw: 0, pitch: 0, until: 0 };
  const lids = { next: 3.6, from: -9 };
  const tear = { until: 0 };
  const gaze = new THREE.Vector2();
  const still = { yaw: null, pitch: 0 }; // set by the lab to hold the head
  let clock = 0;
  let formed = 0;
  let lidded = 0; // how far the lids are down

  function blinking() {
    if (clock > lids.next) {
      lids.from = clock;
      lids.next = clock + (Math.random() < 0.18 ? 0.34 : randFloat(2.4, 6));
    }
    const t = clock - lids.from;
    return t < 0.07 ? t / 0.07 : t < 0.1 ? 1 : 1 - clamp((t - 0.1) / 0.13, 0, 1);
  }

  /**
   * @param scattered  0 is a whole head, at 1 all of it lies in the city
   * @param signs      the head itself is made of signs, see symbols.js: here are only the rings behind it
   * @param asleep     the eyes are shut
   * @param size       of the head, 1 is what the layout asks for
   */
  function update({ dt, camera, glitch, pixels, scattered = 0, signs = false, asleep = false, size: big = 1 }) {
    const u = uniforms;
    u.uScatter.value = scattered;
    inside.visible = scattered < 0.02 && !signs;
    facets.visible = !signs;
    drawing.visible = !signs || knobs.symLines > 0;
    clock += dt;
    u.uWidth.value = knobs.headWidth;
    u.uLines.value = knobs.headLines;
    over.value = signs ? knobs.symLines : knobs.headLines;
    u.uNet.value = knobs.headNet;
    u.uShade.value = knobs.headShade;
    u.uCode.value = knobs.headCode;
    u.uSolid.value = knobs.headSolid;
    facets.material.depthWrite = knobs.headSolid > 0.6 && scattered === 0; // a glass head shows its far side too
    u.uPixel.value = (2 * Math.tan(THREE.MathUtils.degToRad(camera.getEffectiveFOV() / 2))) / (innerHeight * pixels);
    u.uThin.value = Math.max(1, pixels * 0.7);
    group.scale.setScalar(SCALE * size * big);
    u.uScale.value = group.getWorldScale(world).x;
    if (calm) {
      head.rotation.set(still.pitch, still.yaw === null ? -0.2 : still.yaw, 0);
      return;
    }

    formed = Math.min(1, formed + dt / FORM);
    u.uForm.value = formed;
    u.uCrawl.value = (clock * 0.12) % 1;

    // the head follows the pointer lazily, the eyes at once; with nobody
    // there they wander around
    if (pointer.fresh) {
      pointer.fresh = false;
      pointer.seen = clock;
    }
    let yaw;
    let pitch;
    if (clock - pointer.seen < 5) {
      group.getWorldPosition(centre).project(camera);
      yaw = clamp((pointer.x - centre.x) * Math.min(1.1, camera.aspect * 0.75), -0.95, 0.95);
      pitch = clamp((centre.y + 0.08 - pointer.y) * 0.6, -0.45, 0.45);
    } else {
      if (clock > idle.until) {
        idle.until = clock + randFloat(1.6, 4.2);
        idle.yaw = randFloat(-0.32, 0.32);
        idle.pitch = randFloat(-0.08, 0.1);
      }
      yaw = idle.yaw + 0.3 * Math.sin(clock * 0.31);
      pitch = idle.pitch;
    }
    const lazy = 1 - Math.exp(-dt * 2.1);
    const quick = 1 - Math.exp(-dt * 13);
    look.yaw += (yaw * 0.68 - look.yaw) * lazy;
    look.pitch += (pitch * 0.55 - look.pitch) * lazy;
    look.eyeYaw += (clamp(yaw - look.yaw, -0.42, 0.42) - look.eyeYaw) * quick;
    look.eyePitch += (clamp(pitch - look.pitch, -0.2, 0.26) - look.eyePitch) * quick;

    const breath = Math.sin(clock * 1.25);
    head.position.y = breath * 0.1;
    if (still.yaw === null) head.rotation.set(look.pitch + breath * 0.008, look.yaw, Math.sin(clock * 0.23) * 0.025 - look.yaw * 0.06);
    else {
      head.rotation.set(still.pitch, still.yaw, 0);
      look.eyeYaw = clamp(-still.yaw, -0.42, 0.42);
      look.eyePitch = 0;
    }
    behind3d.rotation.set(head.rotation.x * 0.35, head.rotation.y * 0.35, 0);
    u.uGaze.value.set(Math.sin(look.eyeYaw) * 1.1, -Math.sin(look.eyePitch) * 0.8);
    lidded += ((asleep ? 1 : 0) - lidded) * (1 - Math.exp(-dt * 5));
    u.uBlink.value = Math.max(asleep || lidded > 0.02 ? lidded : 0, blinking());
    gaze.set(Math.sin(look.eyeYaw), -Math.sin(look.eyePitch));

    if (glitch > 0.02 && clock > tear.until) {
      tear.until = clock + randFloat(0.04, 0.12);
      u.uTear.value.set(randFloat(-7, 14), randFloat(0.8, 3), randFloat(-2.2, 2.2), 1);
    }
    u.uTear.value.w = Math.min(1, glitch * 1.6);
  }

  return {
    group,
    head,
    update,
    still,
    /** A centimetre in the hub, for a head of the size 1. */
    unit: SCALE * size,
    /** Where the eyes look, and how far they are shut. */
    gaze,
    get blink() {
      return uniforms.uBlink.value;
    },
    tear: uniforms.uTear.value,
  };
}
