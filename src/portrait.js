// The author's head as light. A small model, baked from photos, is painted into
// a picture of a few thousand pixels: four of them for every sign that the head
// on the screen is made of. Lengths are centimetres, the middle is between the ears.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const TAU = Math.PI * 2;
const BLOCK = 2; // pixels of the picture along a side of a sign

// ── the baked file ──────────────────────────────────────────────────────────
/** head.bin: the length of a JSON header, the header, then streams of varints, most of them deltas. */
export function unpack(buffer) {
  const bytes = new Uint8Array(buffer);
  const start = 4 + new DataView(buffer).getUint32(0, true);
  const { parts, ...about } = JSON.parse(new TextDecoder().decode(bytes.subarray(4, start)));

  const stream = (name) => {
    const [from, count] = parts[name];
    const out = new Uint32Array(count);
    let at = start + from;
    for (let i = 0; i < count; i++) {
      let [value, shift, byte] = [0, 0, 0];
      do {
        byte = bytes[at++];
        value |= (byte & 127) << shift;
        shift += 7;
      } while (byte > 127);
      out[i] = value;
    }
    return out;
  };
  const signed = (n) => (n >>> 1) ^ -(n & 1);
  const deltas = (name, size, unit) => {
    const last = [0, 0, 0, 0];
    return Float32Array.from(stream(name), (n, i) => (last[i % size] += signed(n)) / unit);
  };

  const index = stream("index");
  let top = 0;
  index.forEach((back, i) => {
    index[i] = top - back;
    if (back === 0) top += 1;
  });

  const blink = new Float32Array(about.vertices * 3); // only the lids move
  const lids = stream("blink");
  for (let i = 0, vertex = -1; i < lids.length; i += 4) {
    vertex += lids[i];
    for (let k = 0; k < 3; k++) blink[vertex * 3 + k] = signed(lids[i + 1 + k]) / 40;
  }

  // each point of a strand from the one before it, each root from the last root
  const root = [0, 0, 0];
  const at = [0, 0, 0];
  const strands = Float32Array.from(stream("strands"), (n, i) => {
    const k = i % 3;
    const first = i % (about.strand * 3) < 3;
    at[k] = (first ? root[k] : at[k]) + signed(n);
    if (first) root[k] = at[k];
    return at[k] / 25;
  });

  return { ...about, index, position: deltas("position", 3, 100), tone: deltas("tone", 1, 60), hair: deltas("hair", 1, 8), light: deltas("light", 4, 14), blink, points: strands };
}

// ── the model ───────────────────────────────────────────────────────────────
const attribute = (geometry, name, size, list) => geometry.setAttribute(name, new THREE.BufferAttribute(list, size));

function skinOf(data) {
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(new THREE.BufferAttribute(data.index, 1));
  attribute(geometry, "position", 3, data.position);
  attribute(geometry, "blink", 3, data.blink);
  attribute(geometry, "light", 4, data.light);
  attribute(geometry, "tone", 2, new Float32Array(data.vertices * 2).map((_, i) => (i % 2 ? data.hair : data.tone)[i >> 1]));
  geometry.computeVertexNormals();
  return geometry;
}

/** Every strand is a ribbon that the vertex shader turns to the visitor. */
function hairOf({ points, strand: n, strands }) {
  const count = points.length / 3 / n;
  const position = new Float32Array(count * n * 2 * 3);
  const along = new Float32Array(position.length);
  const strand = new Float32Array(count * n * 2 * 4); // side, 0 to 1 from the root, a random number, its kind
  const index = [];
  let v = 0;
  for (let s = 0; s < count; s++) {
    const kind = s < strands[0] ? 0 : s < strands[0] + strands[1] ? 1 : 2;
    const seed = Math.abs((Math.sin(s * 91.7) * 4375.85) % 1);
    for (let i = 0; i < n; i++) {
      const p = (s * n + i) * 3;
      const [from, to] = [(s * n + Math.max(0, i - 1)) * 3, (s * n + Math.min(n - 1, i + 1)) * 3];
      for (const side of [-1, 1]) {
        for (let k = 0; k < 3; k++) {
          position[v * 3 + k] = points[p + k];
          along[v * 3 + k] = points[to + k] - points[from + k];
        }
        strand.set([side, i / (n - 1), seed, kind], v * 4);
        v += 1;
      }
      if (i < n - 1) index.push(v - 2, v - 1, v, v, v - 1, v + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(index);
  attribute(geometry, "position", 3, position);
  attribute(geometry, "along", 3, along);
  attribute(geometry, "strand", 4, strand);
  return geometry;
}

/** The round glasses, thick enough to be seen in so small a picture. */
function glassesOf([cx, cy, cz, half, radius, pitch, yaw, roll, wrap]) {
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  const place = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(pitch, yaw, roll, "ZXY")).setPosition(cx, cy, cz);
  const parts = [];
  const tube = (points, r) => parts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), points.length * 4, r, 5));
  const lens = (side) => new THREE.Matrix4().makeRotationY(side * wrap).setPosition(side * half, 0, 0).premultiply(place);
  const rim = (side, degrees, out = 0, z = 0) => {
    const a = THREE.MathUtils.degToRad(degrees);
    return v(Math.cos(a) * (radius + out) * side, Math.sin(a) * (radius + out), z).applyMatrix4(lens(side));
  };
  for (const side of [-1, 1]) {
    parts.push(new THREE.TorusGeometry(radius, 0.13, 5, 40).applyMatrix4(lens(side)));
    tube([rim(side, 12), rim(side, 12, 0.5, -0.5), v(side * 8.2, 4.75, 2.4), v(side * 8.4, 4.1, 0.4)], 0.1);
  }
  const [a, b] = [rim(-1, 146), rim(1, 146)];
  tube([a, a.clone().lerp(b, 0.5).add(v(0, 0.02, 0.25)), b], 0.13);
  return parts;
}

const HEAD = /* glsl */ `
  uniform vec3 uKey; // where the lamp is, seen from the head
  uniform float uBlink;
  const vec3 KEY = vec3(-0.640, 0.470, 0.608); // the same, seen by the visitor
`;

// red: how much light comes from here; green: how hot it is; blue: hair; alpha: something is here
const SKIN = {
  vertexShader: /* glsl */ `
    ${HEAD}
    attribute vec3 blink;
    attribute vec4 light;
    attribute vec2 tone;
    varying vec3 vAt, vNormal, vView;
    varying vec2 vTone, vLight;
    void main() {
      vAt = position + blink * uBlink;
      vTone = tone;
      vNormal = normalMatrix * normal;
      // how much light gets here at all: towards the lamp, and around the normal
      vLight = vec2(light.x + dot(light.yzw, uKey), light.x + 0.6 * dot(light.yzw, normal));
      vec4 view = modelViewMatrix * vec4(vAt, 1.0);
      vView = -view.xyz;
      gl_Position = projectionMatrix * view;
    }`,
  fragmentShader: /* glsl */ `
    ${HEAD}
    varying vec3 vAt, vNormal, vView;
    varying vec2 vTone, vLight;
    void main() {
      vec3 n = normalize(vNormal);
      if (!gl_FrontFacing) n = -n;
      float facing = clamp(dot(n, normalize(vView)), 0.0, 1.0);
      float open_ = clamp(vLight.y, 0.0, 1.0);
      float key = smoothstep(0.0, 1.1, dot(n, KEY)) * smoothstep(0.06, 0.8, vLight.x);
      key *= 1.0 - 0.34 * smoothstep(5.5, 11.0, vAt.y); // the forehead must not outshine the eyes
      float front = smoothstep(0.35, 1.0, n.z); // a weak light at the visitor keeps nose and mouth readable
      float light = vTone.x * (0.80 * key + (0.05 + 0.2 * front * front) * open_);
      light *= 1.0 - 0.9 * vTone.y;
      // a second lamp behind the head draws its edge on the dark side
      light += pow(1.0 - facing, 2.2) * open_ * (0.08 + 0.85 * smoothstep(0.1, 0.8, n.x)) * (1.0 - 0.6 * vTone.y);
      gl_FragColor = vec4(gl_FrontFacing ? light : 0.0, 0.0, vTone.y, 1.0);
    }`,
};

const EYE = {
  vertexShader: /* glsl */ `
    varying vec3 vAt, vNormal;
    void main() {
      vAt = normal;
      vNormal = normalMatrix * normal;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    ${HEAD}
    uniform vec3 uGaze;
    varying vec3 vAt, vNormal;
    void main() {
      vec3 dir = normalize(vAt);
      float r = length(dir - uGaze);
      float white = 1.2 * (1.0 - 0.55 * smoothstep(0.35, 0.75, abs(dir.x)));
      float tone = mix(white, 0.02, 1.0 - smoothstep(0.36, 0.44, r));
      tone *= (1.0 - 0.3 * smoothstep(0.1, 0.45, dir.y)) * (0.7 + 0.3 * smoothstep(-0.6, 0.6, dot(normalize(vNormal), KEY)));
      float spark = 1.0 - smoothstep(0.12, 0.22, length(dir - uGaze - vec3(-0.12, 0.13, 0.0)));
      gl_FragColor = vec4(tone + spark * 0.7, spark * 0.6, 0.0, 1.0);
    }`,
};

const STRAND = {
  vertexShader: /* glsl */ `
    ${HEAD}
    attribute vec3 along;
    attribute vec4 strand;
    uniform float uWide;
    varying float vLight;
    void main() {
      float t = strand.y;
      vec4 view = modelViewMatrix * vec4(position, 1.0);
      vec3 T = normalize(mat3(modelViewMatrix) * along);
      vec3 V = normalize(-view.xyz);
      float cropped = step(1.5, strand.w);
      vec3 side = cross(T, V);
      view.xyz += side / max(length(side), 0.001) * strand.x * uWide * (cropped > 0.5 ? 0.6 : 1.0) * (0.6 + 0.8 * strand.z) * (1.0 - 0.7 * t * t) * length(modelViewMatrix[1].xyz);

      // light along a fibre: bright where it runs across the lamp
      vec3 H = normalize(KEY + V);
      float a = dot(T, H) + (strand.z - 0.5) * 0.24;
      float gloss = pow(max(0.0, 1.0 - a * a), 14.0);
      float broad = sqrt(max(0.0, 1.0 - pow(dot(T, KEY), 2.0)));
      float lock = fract(strand.z * 7.31);
      vec3 o = normalize(mat3(modelViewMatrix) * normalize(position - vec3(0.0, 4.5, 0.0)));
      float form = smoothstep(-0.45, 0.95, dot(o, KEY));
      float edge = pow(1.0 - abs(dot(o, V)), 3.0) * smoothstep(-0.2, 0.9, o.x + 0.4 * o.y);
      vLight = ((0.03 + 0.3 * broad * lock * lock) * form + gloss * (0.08 + 1.1 * lock * lock) * form + edge * (0.12 + 0.6 * lock * lock)) * mix(0.35, 1.0, smoothstep(0.0, 0.35, t)) * (1.0 - 0.3 * cropped);
      gl_Position = projectionMatrix * view;
    }`,
  fragmentShader: /* glsl */ `
    varying float vLight;
    void main() { gl_FragColor = vec4(vLight, 0.0, 1.0, 1.0); }`,
};

const WIRE = {
  vertexShader: /* glsl */ `
    varying float vNear;
    void main() {
      vNear = smoothstep(2.0, 9.0, position.z); // the temples recede
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    varying float vNear;
    void main() { gl_FragColor = vec4(0.35 + 0.65 * vNear, vNear, 0.0, 1.0); }`,
};

/** @returns { texture, fit(area, columns, rows), paint(renderer, …) } */
export function createPortrait(data) {
  const scene = new THREE.Scene();
  const root = new THREE.Group();
  root.matrixAutoUpdate = false;
  scene.add(root);
  const uniforms = { uKey: { value: new THREE.Vector3(0, 0, 1) }, uBlink: { value: 0 }, uGaze: { value: new THREE.Vector3(0, 0, 1) }, uWide: { value: 0.21 } };
  const paint = (shader) => new THREE.ShaderMaterial({ ...shader, uniforms, side: THREE.DoubleSide, forceSinglePass: true });
  const [wire, eye] = [paint(WIRE), paint(EYE)];
  root.add(new THREE.Mesh(skinOf(data), paint(SKIN)), new THREE.Mesh(hairOf(data), paint(STRAND)));
  // caps of spheres that look along +z
  const balls = data.eyes.map(([x, y, z, r]) => new THREE.SphereGeometry(r * 0.985, 14, 7, 0, TAU, 0, 1.15).rotateX(Math.PI / 2).translate(x, y, z));
  root.add(new THREE.Mesh(mergeGeometries(glassesOf(data.glasses)), wire), new THREE.Mesh(mergeGeometries(balls), eye));
  for (const part of root.children) part.frustumCulled = false;

  const target = new THREE.WebGLRenderTarget(4, 4, { samples: 4, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const lens = new THREE.PerspectiveCamera();
  lens.matrixAutoUpdate = lens.matrixWorldAutoUpdate = false;
  const clear = new THREE.Color();
  const [turned, corner] = [new THREE.Quaternion(), new THREE.Vector3()];
  let area = [0, 0, 1, 1];
  let squint = 0; // the lids at rest; less than nothing is wider open than on the photo

  return {
    texture: target.texture,
    data,
    /** `next`: left, bottom, width and height of what the picture shows, in centimetres. */
    fit(next, columns, rows) {
      area = next;
      target.setSize(columns * BLOCK, rows * BLOCK);
      squint = Math.min(0.2, Math.max(-0.45, 0.24 - (1.8 * area[2]) / columns)); // of few signs only big eyes can be made
    },
    /**
     * Paints the head on a plane through `centre` that faces the visitor.
     * @param basis   the world matrix of that plane: its right, its up, towards the visitor, all one long
     * @param eye     where the visitor stands, in the space of the plane
     * @param scale   a centimetre in the scene
     */
    paint(renderer, { head, basis, eye: from, scale, blink, gaze }) {
      root.matrix.copy(head.matrixWorld);
      uniforms.uBlink.value = squint + (1 - squint) * blink;
      uniforms.uGaze.value.set(gaze.x, gaze.y, Math.sqrt(Math.max(0.2, 1 - gaze.x * gaze.x - gaze.y * gaze.y)));
      // the lamp hangs at the visitor, the baked shadows need it in the space of the head
      head.getWorldQuaternion(turned).invert();
      uniforms.uKey.value.set(-0.64, 0.47, 0.608).transformDirection(basis).applyQuaternion(turned);

      lens.matrixWorld.copy(basis).setPosition(corner.copy(from).applyMatrix4(basis));
      lens.matrixWorldInverse.copy(lens.matrixWorld).invert();
      const near = Math.max(0.05, from.z - 20 * scale);
      const [left, bottom, wide, high] = area.map((n) => n * scale);
      const part = near / from.z;
      lens.projectionMatrix.makePerspective((left - from.x) * part, (left + wide - from.x) * part, (bottom + high - from.y) * part, (bottom - from.y) * part, near, from.z + 24 * scale);
      lens.projectionMatrixInverse.copy(lens.projectionMatrix).invert();

      renderer.getClearColor(clear);
      const alpha = renderer.getClearAlpha();
      renderer.setClearColor(0, 0);
      renderer.setRenderTarget(target);
      renderer.render(scene, lens);
      renderer.setRenderTarget(null);
      renderer.setClearColor(clear, alpha);
    },
  };
}
