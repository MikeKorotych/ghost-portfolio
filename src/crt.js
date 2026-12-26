// The tube everything is seen through: barrel distortion, scanlines, colour
// fringes, vignette, grain, and a horizontal tear while `uGlitch` is up.
// The formulas are those of the first version of the site, to the letter: the
// grain is measured on the bent glass on purpose, its slow moiré comes from there.
import * as THREE from "three";
import { look } from "./look.js";

const KNOBS = { uGrain: "grain", uScan: "scan", uScanSize: "scanSize", uScanSpeed: "scanSpeed", uFringe: "fringe", uCurve: "curve", uVignette: "vignette", uFlicker: "flicker", uTint: "tint" };

/** The bent glass shows more than a flat one: at the corners it looks this many
 * times further. The camera has to draw that much, or the edges smear. */
export const reach = () => 1 + look.curve * 0.5;

/** Where a point of the screen, measured from its middle in screens, lies in
 * the picture behind a glass that would not magnify. */
export const bend = (x, y) => 1 + look.curve * (x * x + y * y);

/** The way back: where a point of that picture is seen on the screen. */
export function unbend(x, y) {
  let [cx, cy] = [x, y];
  for (let i = 0; i < 6; i++) {
    const wide = bend(cx, cy);
    [cx, cy] = [x / wide, y / wide];
  }
  return [cx, cy];
}

/** Takes the numbers of the moment into the uniforms of the pass. */
export function tuneTube(uniforms) {
  for (const [name, key] of Object.entries(KNOBS)) uniforms[name].value = look[key];
}

export const CRTShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uGlitch: { value: 0 },
    uRes: { value: new THREE.Vector2(1, 1) },
    uCrisp: { value: 0 },
    uGlass: { value: 0 },
    uTexel: { value: new THREE.Vector2(1, 1) },
    uMouse: { value: new THREE.Vector2() },
    ...Object.fromEntries(Object.entries(KNOBS).map(([name, key]) => [name, { value: look[key] }])),
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uGlitch;
    uniform vec2 uRes, uTexel, uMouse;
    uniform float uCrisp, uGlass;
    uniform float uGrain, uScan, uScanSize, uScanSpeed, uFringe, uCurve, uVignette, uFlicker, uTint;
    varying vec2 vUv;

    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

    void main() {
      vec2 uv = vUv;
      vec2 c = uv - 0.5;
      uv = 0.5 + c * (1.0 + uCurve * dot(c, c));

      if (uGlitch > 0.001) {
        float band = step(0.96, hash(vec2(floor(uv.y * 28.0), floor(uTime * 22.0))));
        uv.x += band * uGlitch * (hash(vec2(uTime, uv.y)) - 0.5) * 0.12;
      }

      // the picture is drawn wider by reach(), so that the corners have something to show
      float wide = 1.0 + uCurve * 0.5;
      vec2 at = 0.5 + (uv - 0.5) / wide;
      float ab = (uFringe + uGlitch * 0.004) / wide;
      vec3 here = texture2D(tDiffuse, at).rgb;
      vec3 col;
      col.r = texture2D(tDiffuse, at + vec2(ab, 0.0)).r;
      col.g = here.g;
      col.b = texture2D(tDiffuse, at - vec2(ab, 0.0)).b;

      if (uCrisp > 0.0) {
        vec3 around = texture2D(tDiffuse, at + vec2(uTexel.x, 0.0)).rgb + texture2D(tDiffuse, at - vec2(uTexel.x, 0.0)).rgb
          + texture2D(tDiffuse, at + vec2(0.0, uTexel.y)).rgb + texture2D(tDiffuse, at - vec2(0.0, uTexel.y)).rgb;
        float detail = dot(here - around * 0.25, vec3(0.3, 0.5, 0.2));
        col = max(vec3(0.0), col + clamp(detail * uCrisp, -0.35, 0.35));
      }

      float scan = (1.0 - uScan) + uScan * sin(uv.y * uRes.y * uScanSize + uTime * uScanSpeed);
      col *= scan;
      col *= (1.0 - uFlicker) + uFlicker * sin(uTime * 61.0);

      col = mix(col, col * vec3(0.87, 1.06, 0.97), uTint);
      // aspect-corrected vignette: circular in screen space; the uv-space
      // version turned into a bright horizontal band on wide monitors
      vec2 cc = c * vec2(uRes.x / uRes.y, 1.0);
      float vig = smoothstep(1.05, 0.45, length(cc));
      col *= mix(1.0 - uVignette, 1.0, vig);

      col += (hash(uv * uRes + uTime) - 0.5) * uGrain;

      if (uGlass > 0.0) {
        // the picture ends where the glass turns away, and a lamp of the room lies on it
        vec2 rest = abs(c) * uRes - uRes * 0.5 + 46.0;
        float rim = length(max(rest, 0.0)) - 46.0;
        float lamp = smoothstep(0.62, 0.0, length((c - vec2(-0.3, 0.42) + uMouse * vec2(0.045, 0.03)) * vec2(1.0, 2.3)));
        col += vec3(0.3, 1.0, 0.72) * lamp * lamp * 0.016 * uGlass;
        col += vec3(0.0, 0.5, 0.32) * exp(-abs(rim + 5.0) * 0.45) * 0.16 * uGlass;
        col *= mix(1.0, 1.0 - smoothstep(-7.0, 0.5, rim), uGlass);
      }

      gl_FragColor = vec4(max(col, 0.0), 1.0);
      #include <colorspace_fragment>
    }
  `,
};
