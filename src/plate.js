// The plate behind the text of the card. The page lays only the words on the
// glass; the plate, its frame and its corners are drawn here, in the scene, so
// the grain, the rows and the bend of the tube go over them like over the rest.
import * as THREE from "three";
import { bend, reach } from "./crt.js";
import { look as knobs } from "./look.js";

const AROUND = 90; // pixels around the plate where its corners may fly

const VERTEX = /* glsl */ `
  varying vec2 vAt;
  void main() {
    vAt = position.xy;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }`;

const FRAGMENT = /* glsl */ `
  uniform mat3 uBack; // from the picture to the plate, 0 to 1 from its top left corner
  uniform vec2 uSize; // of the plate, in pixels of the page
  uniform float uSolid, uFrame, uNear, uFly, uRun, uHeat;
  varying vec2 vAt;
  void main() {
    vec3 q = uBack * vec3(vAt, 1.0);
    vec2 p = q.xy / q.z * uSize;
    float pixel = max(fwidth(p.x), fwidth(p.y));
    vec2 e = min(p, uSize - p);
    float cut = (uSize.x - p.x + uSize.y - p.y - 16.0) * 0.7071; // the corner that is cut off
    float edge = min(min(e.x, e.y), cut); // how deep inside
    float inside = smoothstep(-pixel, 0.0, edge);
    float line = 1.0 - smoothstep(0.3, 1.0, abs(edge - 0.5) / max(pixel, 0.6));

    // the light that runs around a new card
    vec2 m = p - uSize * 0.5;
    float turn = atan(m.x, -m.y) / 6.28318;
    float behind = fract(uRun - turn);
    float run = uHeat * exp(-behind * 9.0) * (line + 0.35 * exp(-max(edge, 0.0) * 0.14) * inside);

    // the corners stand a little off, and fly away while the card changes
    vec2 t = abs(m) - uSize * 0.5 - 7.0 - uFly * 46.0;
    vec2 on = 1.0 - smoothstep(vec2(0.3), vec2(1.0), abs(t) / max(pixel, 0.6));
    float tick = max(on.x * step(-15.0, t.y) * step(t.y, 0.6), on.y * step(-15.0, t.x) * step(t.x, 0.6)) * (1.0 - uFly);

    vec3 phosphor = vec3(0.0, 1.0, 0.36);
    float solid = (1.0 - pow(1.0 - uSolid, 2.6)) * inside; // what shines through is counted as light, not as the eye sees it
    vec3 colour = vec3(0.0011, 0.0056, 0.0044) * solid;
    colour += phosphor * inside * (0.006 + 0.02 * exp(-p.y * 0.035)) * (1.0 + uNear); // a little light under the title
    colour += phosphor * (line * (0.2 + 0.22 * uNear) + tick * (0.55 + 0.3 * uNear)) * uFrame;
    colour += mix(phosphor, vec3(0.8, 1.0, 0.9), 0.6) * run * 1.4;
    gl_FragColor = vec4(colour, max(solid, max(line, tick) * 0.6 * uFrame));
  }`;

/** The matrix that takes the unit square to four points: top left, top right, bottom right, bottom left. */
function square([[x0, y0], [x1, y1], [x2, y2], [x3, y3]], out) {
  const [dx1, dx2, sx] = [x1 - x2, x3 - x2, x0 - x1 + x2 - x3];
  const [dy1, dy2, sy] = [y1 - y2, y3 - y2, y0 - y1 + y2 - y3];
  const all = dx1 * dy2 - dx2 * dy1;
  const [g, h] = [(sx * dy2 - dx2 * sy) / all, (dx1 * sy - sx * dy1) / all];
  return out.set(x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h, 1);
}

/** Where a point of the page lies in the picture before it is bent, from -1 to 1. */
const behindGlass = (x, y) => {
  const [cx, cy] = [x / innerWidth - 0.5, 0.5 - y / innerHeight];
  const k = (2 * bend(cx, cy)) / reach();
  return [cx * k, cy * k];
};

export function createPlate({ calm }) {
  const uniforms = {
    uBack: { value: new THREE.Matrix3() },
    uSize: { value: new THREE.Vector2(1, 1) },
    uSolid: { value: 1 },
    uFrame: { value: 1 },
    uNear: { value: 0 },
    uFly: { value: 0 },
    uRun: { value: 0 },
    uHeat: { value: 0 },
  };
  const paint = (fragmentShader) => new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader, uniforms, transparent: true, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, depthTest: false, depthWrite: false });
  const corners = new THREE.BufferAttribute(new Float32Array(12), 3);
  const quad = new THREE.BufferGeometry().setAttribute("position", corners).setIndex([0, 2, 1, 0, 3, 2]);
  const plate = new THREE.Mesh(quad, paint(FRAGMENT));

  // a thin line that says what the card is about
  const points = new THREE.BufferAttribute(new Float32Array(9), 3);
  const leash = new THREE.Line(
    new THREE.BufferGeometry().setAttribute("position", points),
    new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: "uniform float uLight; void main() { gl_FragColor = vec4(vec3(0.0, 1.0, 0.36) * uLight, 1.0); }", uniforms: { uLight: { value: 0 } }, transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false }),
  );
  const knot = new THREE.Points(
    new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(3), 3)),
    new THREE.ShaderMaterial({
      vertexShader: "uniform float uSize; void main() { gl_Position = vec4(position.xy, 0.0, 1.0); gl_PointSize = uSize; }",
      fragmentShader: "uniform float uLight; void main() { gl_FragColor = vec4(vec3(0.55, 1.0, 0.8) * uLight, 1.0); }",
      uniforms: { uLight: { value: 0 }, uSize: { value: 5 } }, transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false,
    }),
  );
  const group = new THREE.Group();
  group.add(leash, knot, plate);
  [leash, knot, plate].forEach((mesh, i) => {
    mesh.frustumCulled = false;
    mesh.renderOrder = 20 + i;
  });

  const forth = new THREE.Matrix3();
  let shown = 0;
  let ran = 9; // seconds since the card changed
  let was = false;

  return {
    group,
    /**
     * @param state  what the page says about its card: { corners in pixels, size, near: the visitor is at it, out: it is changing }
     * @param to     a point of the picture the card speaks about, from -1 to 1, or null
     */
    update({ state, dt, to, mix, pixels }) {
      group.visible = Boolean(state);
      if (!state) return;
      const u = uniforms;
      const at = state.corners.map(([x, y]) => behindGlass(x, y));
      u.uBack.value.copy(square(at, forth)).invert();
      u.uSize.value.set(...state.size);
      u.uSolid.value = knobs.card;
      u.uFrame.value = knobs.frame;
      u.uNear.value = state.near;
      u.uFly.value += ((state.out ? 1 : 0) - u.uFly.value) * mix(state.out ? 16 : 7);
      if (was && !state.out) ran = 0;
      was = state.out;
      ran += dt;
      u.uRun.value = -0.1 + ran / 1.1;
      u.uHeat.value = !state.rim || calm ? 0 : Math.min(1, Math.max(0, (1.25 - ran) * 4));

      const [xs, ys] = [0, 1].map((k) => state.corners.map((corner) => corner[k]));
      const [left, right, top, bottom] = [Math.min(...xs) - AROUND, Math.max(...xs) + AROUND, Math.min(...ys) - AROUND, Math.max(...ys) + AROUND];
      [[left, top], [right, top], [right, bottom], [left, bottom]].forEach(([x, y], i) => corners.setXYZ(i, ...behindGlass(x, y), 0));
      corners.needsUpdate = true;

      shown += ((to && !state.out ? 1 : 0) - shown) * mix(to ? 4 : 12);
      leash.visible = knot.visible = shown > 0.01;
      leash.material.uniforms.uLight.value = 0.42 * shown * knobs.frame;
      knot.material.uniforms.uLight.value = shown > 0.96 ? knobs.frame : 0; // the line has arrived
      knot.material.uniforms.uSize.value = 5 * pixels;
      if (!to) return;
      const [x, y] = behindGlass(state.corners[0][0], state.corners[0][1] + 27); // beside the title
      const knee = Math.min(x, to.x + Math.abs(to.y - y) * 0.6);
      points.setXYZ(0, x, y, 0);
      points.setXYZ(1, x + (knee - x) * shown, y, 0);
      points.setXYZ(2, x + (to.x - x) * shown, y + (to.y - y) * shown ** 2, 0);
      points.needsUpdate = true;
      knot.geometry.attributes.position.setXYZ(0, to.x, to.y, 0).needsUpdate = true;
    },
  };
}
