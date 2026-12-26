// What the city is made of: streams of code that run down the towers and hang
// in the air between them. One small atlas of glyphs, no pictures to load.
import * as THREE from "three";

const GLYPHS = "ｱｳｴｵｶｷｹｺｻｼｽｾｿﾀﾂﾃﾅﾆﾇﾈﾊﾋﾎﾏﾐﾑﾒﾓﾔﾕﾗﾘﾜ0123456789ZQ:=*+<>｢ﾞ|-";
const SIDE = 8; // glyphs in a row of the atlas

/** White glyphs on black, mirrored the way they are in the film. */
export function glyphAtlas() {
  const cell = 32;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIDE * cell;
  const ctx = canvas.getContext("2d");
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#fff";
  ctx.font = `bold 27px "MS Gothic", "Hiragino Kaku Gothic ProN", "Noto Sans CJK JP", monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let i = 0; i < SIDE * SIDE; i++) {
    ctx.setTransform(-1, 0, 0, 1, ((i % SIDE) + 0.5) * cell, (Math.floor(i / SIDE) + 0.5) * cell);
    ctx.fillText(GLYPHS[i % GLYPHS.length], 0, 1);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.minFilter = THREE.LinearMipmapLinearFilter;
  return map;
}

// `at` counts columns to the right and glyphs up. Gives the light of the glyph
// there and, apart, of the head of the stream, which is almost white.
const STREAM = /* glsl */ `
  uniform sampler2D uGlyphs;
  uniform float uFlow;
  float codeHash(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 437.58); }
  vec2 stream(vec2 at, float seed, float length_) {
    vec2 id = floor(at);
    float own = codeHash(vec2(id.x, seed));
    float phase = id.y / length_ + uFlow * (0.35 + 0.65 * own) + own * 7.0;
    float behind = fract(phase); // 0 at the head, 1 at the end of the trail above it
    float turn = floor(uFlow * 5.0 * codeHash(id + seed) + own * 9.0);
    float glyph = floor(codeHash(id + turn * 0.37 + seed) * 64.0);
    vec2 cell = (vec2(mod(glyph, 8.0), floor(glyph / 8.0)) + 0.06 + fract(at) * 0.88) / 8.0;
    float ink = texture2DGradEXT(uGlyphs, cell, dFdx(at) / 8.0, dFdy(at) / 8.0).r;
    float head = smoothstep(1.6 / length_, 0.0, behind);
    return vec2(ink * exp(-behind * 3.2), ink * head);
  }
`;

export { STREAM };

// Light that comes to a tower from outside: the lamp under the cursor, the wave
// from a click, and the gate that runs through the year.
const TOUCH = /* glsl */ `
  uniform vec3 uLamp; // x, z, strength
  uniform vec4 uPing; // x, z, radius, strength
  uniform vec3 uRun; // x, strength, how dark the days after it are
  uniform float uSoak;
  uniform vec4 uToday; // x and z of the last tower, how much of it is still code, how far the newest has run down
  varying vec2 vSpot, vAct; // where the tower stands; what is left of its light, and its heat
  float touched() {
    vec2 near_ = vSpot - uLamp.xy;
    float lamp = uLamp.z * exp(-dot(near_, near_) * 0.075);
    float front = distance(vSpot, uPing.xy) - uPing.z;
    float ping = uPing.w * (front > 0.0 ? exp(-front * front * 2.0) : exp(front * 0.55));
    float gate = vSpot.x - uRun.x;
    return lamp + ping + uRun.y * exp(-gate * gate * 0.7) + uSoak;
  }
  // what the city plays for a product
  vec3 played(vec3 glow) { return glow * vAct.x + vec3(0.62, 1.0, 0.82) * (vAct.y * 0.9); }
  float come() { return 1.0 - uRun.z * smoothstep(0.2, 1.2, vSpot.x - uRun.x); }
  // is this the tower that is not finished, and has the wave of new code come to this height
  vec2 unfinished(float under) {
    float mine = uToday.z * step(distance(vSpot, uToday.xy), 0.1);
    float front = uToday.w - under;
    return mine * vec2(1.0, front > 0.0 ? exp(-front * 0.45) : exp(front * 5.0));
  }
`;
const SPOT = "vSpot = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xz; vAct = act;";

/** Flat neon with dark edges, as the city always was. Where the wave of light
 * passes, code shows on the walls for a moment. */
export function waveWalls(shader, { cell, columns, code, below }) {
  Object.assign(shader.uniforms, code, { uBelow: below });
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nattribute vec2 act;\nvarying vec4 vWall;\nvarying vec2 vDay, vSpot, vAct;")
    .replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      ${SPOT}
      vWall = vec4((abs(normal.x) > 0.5 ? position.z : position.x) / ${cell.toFixed(2)} + 0.5, position.y * instanceMatrix[1][1], abs(normal.y), instanceMatrix[1][1]);
      vDay = vec2(instanceMatrix[3][0], floor(fract(instanceMatrix[3][0] * 0.137 + instanceMatrix[3][2] * 0.731) * 97.0));`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>\nvarying vec4 vWall;\nvarying vec2 vDay;\nuniform float uWave, uWaveLight, uGlyphLight, uBelow, uBorn, uBefore;\n${STREAM}\n${TOUCH}`)
    .replace(
      "#include <dithering_fragment>",
      `#include <dithering_fragment>
      // a reflection dies away with the depth
      if (uBelow > 0.0) gl_FragColor.rgb *= exp(-vWall.y / uBelow);
      // the days before the first commit of the product in front stay in the dark
      gl_FragColor.rgb *= (1.0 - uBefore * smoothstep(uBorn - 0.2, uBorn - 0.5, vDay.x)) * mix(1.0, vAct.x, step(vAct.x, 1.0) * 0.6);`,
    )
    .replace(
      "#include <emissivemap_fragment>",
      `#include <emissivemap_fragment>
      {
        float past = uWave - vDay.x;
        float lit = touched();
        vec2 today = unfinished(vWall.w - vWall.y);
        float wave = min(1.0, (past > 0.0 ? exp(-past * 0.4) : 0.0) * uWaveLight + uGlyphLight + lit + today.x);
        if (wave > 0.004) {
          vec2 at = vec2(vWall.x * ${columns.toFixed(1)}, vWall.y / ${((cell / columns) * 1.25).toFixed(3)});
          float glyph = stream(at, vDay.y, 9.0).x * (1.0 - step(0.5, vWall.z));
          totalEmissiveRadiance *= 1.0 - (0.65 + 0.27 * today.x) * wave + (1.6 + 2.6 * today.x) * wave * glyph;
          totalEmissiveRadiance += vec3(0.5, 1.0, 0.75) * today.y * (0.22 + 1.7 * glyph);
        }
        totalEmissiveRadiance = played(totalEmissiveRadiance * (1.0 + 1.5 * min(lit, 1.6))) * come();
      }`,
    );
}

/** Lights the towers of the street: glowing walls, neon tubes on the corners, on the roof and
 * around some floors, and code that runs down the glass. From afar, where a
 * glyph is smaller than a pixel, the tower is solid neon. */
export function codeWalls(shader, { cell, columns, code }) {
  Object.assign(shader.uniforms, code);
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nattribute vec2 act;\nvarying vec4 vWall;\nvarying float vSeed;\nvarying float vDay;\nvarying vec2 vSpot, vAct;")
    .replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      ${SPOT}
      float tall = instanceMatrix[1][1];
      vWall = vec4((abs(normal.x) > 0.5 ? position.z : position.x) / ${cell.toFixed(2)} + 0.5, position.y * tall, abs(normal.y), tall);
      vDay = instanceMatrix[3][0];
      vSeed = floor(fract(instanceMatrix[3][0] * 0.137 + instanceMatrix[3][2] * 0.731 + normal.x * 0.31) * 97.0);`,
    );
  const size = cell / columns; // of a glyph
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>\nvarying vec4 vWall;\nvarying float vSeed;\nvarying float vDay;\nuniform float uWave, uWaveLight;\n${STREAM}\n${TOUCH}`)
    .replace(
      "#include <emissivemap_fragment>",
      `#include <emissivemap_fragment>
      {
        vec2 at = vec2(vWall.x * ${columns.toFixed(1)}, vWall.y / ${(size * 1.25).toFixed(3)});
        vec2 code = stream(at, vSeed, 15.0);
        float rim = max(smoothstep(0.045, 0.0, min(vWall.x, 1.0 - vWall.x)), smoothstep(0.1, 0.0, vWall.w - vWall.y));
        // dark at the street, hot under the roof
        float rise = vWall.w < 0.5 ? 0.6 : vWall.y / vWall.w;
        float body = 0.13 + 0.3 * rise * rise;
        // a few towers wear neon rings
        float ringed = step(0.86, codeHash(vec2(floor(vSeed), 3.0)));
        float ring = ringed * smoothstep(0.05, 0.02, abs(fract(vWall.y / 2.3) - 0.5) * 2.3) * step(1.6, vWall.w);
        float blur = smoothstep(0.28, 0.75, max(fwidth(at.x), fwidth(at.y)));
        // a wave of light runs through the year, from the oldest day to today
        float past = uWave - vDay;
        float wave = past > 0.0 ? exp(-past * 0.55) : 0.0;
        vec3 neon = totalEmissiveRadiance * vColor * (1.0 + 1.3 * wave * uWaveLight + 1.4 * min(touched(), 1.6));
        vec3 near_ = neon * (body + code.x * 1.45 + rim * 1.15 + ring * 0.9) + vec3(0.55, 1.0, 0.8) * code.y * dot(neon, vec3(0.9));
        vec2 today = unfinished(vWall.w - vWall.y);
        near_ = mix(near_, neon * (0.04 + code.x * 3.0 + rim), today.x);
        neon *= 1.0 - 0.55 * today.x;
        vec3 fresh = vec3(0.5, 1.0, 0.75) * today.y;
        near_ += fresh * (0.2 + 1.7 * code.x);
        neon += fresh * 0.5;
        totalEmissiveRadiance = played(vWall.z > 0.5 ? neon * 0.85 : mix(near_, neon * (0.26 + 0.75 * rise + rim * 0.4), blur)) * come();
      }`,
    );
}

/** Code in the air: `count` thin columns that `place(i)` puts into the world as
 * [x, y of the lower end, z, height]. They face the visitor, who comes along `axis`. */
export function codeRain({ count, place, axis, size, code, light }) {
  const position = [];
  const at = [];
  const index = [];
  for (let i = 0; i < count; i++) {
    const [x, y, z, height] = place(i);
    const n = i * 4;
    for (const [side, up] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      if (axis === "x") position.push(x, y + up * height, z + side * size);
      else position.push(x + side * size, y + up * height, z);
      at.push(side * 0.999, (up * height) / (size * 1.2), i);
    }
    index.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("at", new THREE.Float32BufferAttribute(at, 3));
  geometry.setIndex(index);
  const material = new THREE.ShaderMaterial({
    uniforms: { ...code, uLight: light },
    vertexShader: /* glsl */ `
      attribute vec3 at;
      varying vec3 vAt;
      varying float vFar;
      void main() {
        vAt = at;
        vec4 view = modelViewMatrix * vec4(position, 1.0);
        vFar = -view.z;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vAt;
      varying float vFar;
      uniform float uLight;
      ${STREAM}
      void main() {
        vec2 code = stream(vAt.xy, floor(vAt.z), 26.0);
        // gone in the haze, and gone before the visitor flies into it
        float seen = exp(-vFar * 0.019) * smoothstep(3.0, 9.0, vFar) * uLight;
        gl_FragColor = vec4((vec3(0.0, 0.62, 0.36) * code.x + vec3(0.5, 0.95, 0.75) * code.y) * seen, 1.0);
      }`,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    blending: THREE.AdditiveBlending,
  });
  const rain = new THREE.Mesh(geometry, material);
  rain.frustumCulled = false;
  rain.renderOrder = -3;
  return rain;
}

/** Wet ground: a dark pane over a mirrored city, with puddles that show more of it. */
export function wetGround(wetness) {
  const material = new THREE.MeshBasicMaterial({ color: "#020806", transparent: true, depthWrite: false });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWet = wetness;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vGround;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvGround = position.xy;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec2 vGround;
        uniform float uWet;
        float wetHash(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 437.58); }
        float wet(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(wetHash(i), wetHash(i + vec2(1.0, 0.0)), f.x), mix(wetHash(i + vec2(0.0, 1.0)), wetHash(i + 1.0), f.x), f.y);
        }`,
      )
      .replace(
        "#include <color_fragment>",
        `float pool = wet(vGround * 0.42) * 0.65 + wet(vGround * 1.3) * 0.35;
        diffuseColor.a = 1.0 - uWet * mix(0.1, 0.76, smoothstep(0.42, 0.62, pool));`,
      );
  };
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), material);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.02;
  ground.renderOrder = -5;
  return ground;
}
