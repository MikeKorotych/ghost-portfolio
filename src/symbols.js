// The head made of code: a fixed grid of signs on a pane that always faces the
// visitor. portrait.js says how much light falls on every cell, and the cell
// shows a sign that is just as heavy and just as bright. The same signs come
// down as rain before there is a head, and fall into the city when it leaves.
import * as THREE from "three";
import { look as knobs } from "./look.js";

const LEFT = -12.4; // the part of the pane that has a picture, in centimetres
const BOTTOM = -20.5;
const WIDE = 24.8;
const HIGH = 37.5;
const TALL = 1.5; // height of a cell, its width is 1
const SIDE = 8; // signs in a row of the atlas
const SIGNS = ".'-:~=+*|<>ｰｯﾟﾞ｢｣ｧｨｩｪｫｬｭｮ1234567890ZQﾉﾍﾘﾚﾊﾆﾐﾌﾋｸﾀｱｳｴｵｶｷｹｺｻｼｽｾｿﾁﾂﾃﾅﾇﾈﾎﾏﾑﾒﾓﾔﾗﾛﾜ";

/** The signs as white on black, mirrored as in the film, from the lightest to the heaviest. */
function signsByWeight() {
  const [w, h] = [40, 60];
  const paper = (columns, rows) => {
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [columns * w, rows * h];
    const ctx = canvas.getContext("2d", { willReadFrequently: columns === 1 });
    ctx.font = `bold 62px "MS Gothic", "Hiragino Kaku Gothic ProN", "Noto Sans CJK JP", monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    return { canvas, ctx };
  };
  const put = (ctx, sign, column, row) => {
    ctx.setTransform(-1, 0, 0, 1, (column + 0.5) * w, (row + 0.5) * h);
    ctx.fillText(sign, 0, 2, w - 2);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  };
  const test = paper(1, 1).ctx;
  const weigh = (sign) => {
    test.fillStyle = "#000";
    test.fillRect(0, 0, w, h);
    test.fillStyle = "#fff";
    put(test, sign, 0, 0);
    const { data } = test.getImageData(0, 0, w, h);
    let sum = 0;
    for (let i = 0; i < data.length; i += 4) sum += data[i];
    return sum;
  };
  const sorted = [...SIGNS].map((sign) => [sign, weigh(sign)]).sort((a, b) => a[1] - b[1]);
  const { canvas, ctx } = paper(SIDE, SIDE);
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#fff";
  const last = SIDE * SIDE - 1;
  for (let i = 0; i <= last; i++) put(ctx, sorted[Math.round((i / last) * (sorted.length - 1))][0], i % SIDE, Math.floor(i / SIDE));
  const map = new THREE.CanvasTexture(canvas);
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.anisotropy = 4;
  return map;
}

const HASH = "float hash(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 4375.85); }";

const VERTEX = /* glsl */ `
  uniform sampler2D uLight;
  uniform mat4 uPane; // centimetres of the pane to the world
  uniform vec4 uGrid; // its first column and row, how many there are
  uniform vec4 uTear; // height, half width, shift, strength
  uniform vec3 uFinger; // where it touches the pane, and how much
  uniform vec4 uRing; // a wave from a click: its middle, how far it has come, its strength
  uniform vec3 uCity; // half its length, half its depth, where it stands
  uniform vec2 uCell;
  uniform float uClock, uBirth, uTop, uScatter, uGain, uStreams, uFlip, uDepth, uDrip;
  varying vec2 vAt;
  varying vec3 vSign; // which one, its light, its heat
  ${HASH}

  void main() {
    int columns = int(uGrid.z);
    vec2 id = uGrid.xy + vec2(gl_InstanceID % columns, gl_InstanceID / columns);
    vec2 at = (id + 0.5) * uCell;
    float a = hash(id);
    float b = hash(id + 17.3);
    float own = hash(vec2(id.x, 5.1));

    // what the head looks like here; a glitch moves some rows of it aside
    vec2 seen = at;
    seen.x -= uTear.z * uTear.w * (1.0 - smoothstep(uTear.y * 0.8, uTear.y, abs(at.y - uTear.x)));
    vec2 uv = (seen - vec2(${LEFT.toFixed(2)}, ${BOTTOM.toFixed(2)})) / vec2(${WIDE.toFixed(2)}, ${HIGH.toFixed(2)});
    vec4 light = uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0 ? textureLod(uLight, uv, 0.0) : vec4(0.0);
    float solid = step(0.42, light.a);
    float there = solid * step(b, smoothstep(-17.0, -8.5, at.y)); // the bust dissolves into the air
    float tone = light.r / max(light.a, 0.42);

    // Two drops run down every column; one of them leaves the head behind.
    vec2 from = vec2(mix(-1.1, 0.5, own));
    from.y += mix(0.45, 0.95, hash(vec2(id.x, 9.7)));
    vec2 speed = mix(vec2(42.0), vec2(74.0), vec2(hash(vec2(id.x, 2.2)), hash(vec2(id.x, 3.3))));
    vec2 age = uBirth - from - (uTop - id.y) / speed; // seconds since they were here
    float since = hash(vec2(id.x, 4.4)) < 0.3 ? age.x : age.y;
    vec2 trails = step(0.0, age) * exp(-age * 3.4) * step(age, vec2(3.0));
    vec2 drops = step(0.0, age) * step(age * speed, vec2(1.4));
    float born = there * step(0.0, since);
    float rain = max(trails.x, trails.y) * (0.25 + 0.75 * own) * (1.0 + 2.0 * tone * there);
    float drop = max(drops.x, drops.y);

    // a soft light runs down the columns of the finished head
    float behind = fract(id.y / 34.0 + uClock * (0.1 + 0.14 * own) + own * 7.0);
    float stream = 1.0 + uStreams * (1.5 * exp(-behind * 6.0) - 0.25);
    float level = clamp(pow(tone, 0.8), 0.0, 1.0);
    float bright = tone * mix(0.42, 1.25, smoothstep(0.08, 0.62, tone)) * uGain * stream;
    float flash = exp(-max(since, 0.0) * 4.2);
    float heat = clamp(smoothstep(0.72, 1.15, tone * stream) * 0.8 + light.g * 0.9, 0.0, 1.0);

    float glow = born * (bright * (1.0 - flash) + flash * (0.5 + tone)) + (1.0 - born) * (rain * 0.5 + drop * 0.9);
    heat = mix(drop, max(heat, flash), born);

    // every sign changes at its own pace, and at once when light passes
    float turn = floor(uClock * uFlip * (0.3 + 1.6 * a * a) + b * 9.0 + 5.0 * flash);
    float luck = hash(id + turn * 0.37);
    float sign_ = floor(mix(luck, level * 0.82 + luck * 0.17, born) * 63.99);

    // what is missing of the bust trickles down to the towers
    float lap = uClock * (0.16 + 0.2 * a) + b * 13.0;
    float part = fract(lap);
    float loose = (solid - there) * step(hash(id + floor(lap) * 0.7), uDrip * 0.3) * step(0.0, since);
    at.y -= loose * part * part * 24.0;
    glow = mix(glow, (0.3 + tone) * smoothstep(0.0, 0.12, part) * (1.0 - part), loose);
    heat = mix(heat, 0.35, loose);

    // the whole head falls into the city, the bust first, and turns into drops
    float when = clamp((at.y + 20.0) / 36.0, 0.0, 1.0) * 0.72 + a * 0.28;
    float gone = clamp((uScatter * 1.42 - when) / 0.42, 0.0, 1.0);
    // the signs hurry and step aside a little under the cursor, and where a wave from a click passes
    vec2 off = at - uFinger.xy;
    float near_ = exp(-dot(off, off) * 0.11) * uFinger.z;
    at += off * exp(-dot(off, off) * 0.24) * uFinger.z * 0.5;
    vec2 away = at - uRing.xy;
    float front = length(away) - uRing.z;
    float ring = exp(-front * front * 0.5) * uRing.w;
    at += away / max(length(away), 0.3) * ring * 0.7;
    vec3 start = (uPane * vec4(at, 0.0, 1.0)).xyz;
    vec2 land = vec2((b * 2.0 - 1.0) * uCity.x, uCity.z + (hash(id + 3.7) * 2.0 - 1.0) * uCity.y);
    vec2 over = mix(start.xz, land, smoothstep(0.0, 0.95, gone));
    vec4 view = viewMatrix * vec4(over.x, mix(start.y, 0.2, gone * gone), over.y, 1.0);
    float tall = 1.0 + max(4.0 * smoothstep(0.03, 0.3, gone), loose * 3.0 * part);
    float falling = step(0.0001, gone);
    glow = mix(glow, (0.45 + 0.9 * tone) * (1.0 - smoothstep(0.88, 1.0, gone)), smoothstep(0.0, 0.15, gone));
    heat = max(heat, falling * 0.75);
    glow *= 1.0 + near_ * 0.9 + ring * 1.2;
    heat = max(heat, ring * 0.7);

    view.xy += (vec2(position.x, position.y * tall) - 0.5) * uCell * length(uPane[0].xyz);
    view.z += uDepth;
    vAt = vec2(position.x, position.y * tall);
    vSign = vec3(sign_, glow, heat);

    #ifdef BACK
      bool shown = born > 0.5 && gone <= 0.0;
    #else
      bool shown = glow > 0.004 && (gone <= 0.0 || there > 0.5);
    #endif
    gl_Position = shown ? projectionMatrix * view : vec4(0.0, 0.0, 2.0, 1.0);
  }`;

const INK = /* glsl */ `
  uniform sampler2D uSigns;
  uniform vec3 uBody;
  uniform float uClock, uFill;
  varying vec2 vAt;
  varying vec3 vSign;
  ${HASH}
  void main() {
    // the first sign is the one of the cell, over it hang those of the trail
    float row = floor(min(vAt.y, 4.999));
    float sign_ = floor(vSign.x + 0.5);
    if (row > 0.5) sign_ = floor(hash(vec2(sign_ + row * 7.0, floor(uClock * 9.0))) * 63.99);
    vec2 inside = clamp(vec2(vAt.x, vAt.y - row), 0.0, 1.0);
    vec2 uv = (vec2(mod(sign_, 8.0), 7.0 - floor(sign_ / 8.0)) + inside) / 8.0;
    float ink = textureGrad(uSigns, uv, dFdx(vAt) / 8.0, dFdy(vAt) / 8.0).r;
    float light = vSign.y * exp(-row * 0.8);
    vec3 colour = mix(uBody, vec3(0.72, 1.0, 0.86), vSign.z * step(row, 0.5)) * light;
    gl_FragColor = vec4(colour * (ink + uFill * step(row, 0.5)), 0.0);
  }`;

const BACK = /* glsl */ `
  uniform float uBack;
  void main() { gl_FragColor = vec4(vec3(0.0012, 0.005, 0.004) * uBack, uBack); }`;

/**
 * @param portrait  see portrait.js
 * @param city      { half, deep, z } where the signs land when the head comes apart
 */
export function createSymbols({ portrait, city, calm }) {
  const quad = new THREE.InstancedBufferGeometry();
  quad.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3));
  quad.setIndex([0, 1, 2, 0, 2, 3]);
  const uniforms = {
    uLight: { value: portrait.texture },
    uSigns: { value: signsByWeight() },
    uBody: { value: new THREE.Color("#00ff9f") },
    uPane: { value: new THREE.Matrix4() },
    uGrid: { value: new THREE.Vector4(0, 0, 1, 1) },
    uTear: { value: new THREE.Vector4() },
    uFinger: { value: new THREE.Vector3() },
    uRing: { value: new THREE.Vector4() },
    uDrip: { value: 0 },
    uCity: { value: new THREE.Vector3(city.half, city.deep, city.z) },
    uCell: { value: new THREE.Vector2(0.4, 0.6) },
    uClock: { value: 0 },
    uBirth: { value: 99 },
    uTop: { value: 0 },
    uScatter: { value: 0 },
    uGain: { value: 1 },
    uStreams: { value: 0 },
    uFlip: { value: 1 },
    uFill: { value: 0 },
    uBack: { value: 1 },
  };
  const layer = (fragmentShader, order, depth, more) => {
    const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader, uniforms: { ...uniforms, uDepth: { value: depth } }, transparent: true, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, ...more });
    const mesh = new THREE.Mesh(quad, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    return mesh;
  };
  const group = new THREE.Group();
  // the dark behind the signs hides what is on the far side of the head
  group.add(layer(BACK, -2.25, 0, { defines: { BACK: "" } }), layer(INK, -2.2, 0.01, { depthWrite: false }));

  const [basis, turned] = [new THREE.Matrix4(), new THREE.Matrix4()];
  const eye = new THREE.Vector3();
  const world = new THREE.Vector3();
  const [right, up, back] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const ray = new THREE.Vector3();
  let cell = 0; // width of a sign, in centimetres
  let scale = 1; // a centimetre in the world
  let ringed = 99; // seconds since the click

  /** Where a ray meets the pane, in centimetres from the middle of the head. */
  function meet({ origin, direction }) {
    const far = ray.copy(world).sub(origin).dot(back) / direction.dot(back);
    ray.negate().addScaledVector(direction, far);
    return [ray.dot(right) / scale, ray.dot(up) / scale];
  }

  /** The cells that lie in a rectangle of the pane. */
  function cover(left, bottom, width, height) {
    const [w, h] = uniforms.uCell.value;
    const [x, y] = [Math.floor(left / w), Math.floor(bottom / h)];
    const [columns, rows] = [Math.ceil((left + width) / w) - x, Math.ceil((bottom + height) / h) - y];
    uniforms.uGrid.value.set(x, y, columns, rows);
    quad.instanceCount = columns * rows;
  }

  return {
    group,
    /** Is there a part of the head where a ray points? */
    hit(line) {
      const [x, y] = meet(line);
      return (x / 9.2) ** 2 + ((y - 4) / 11.4) ** 2 < 1 || (Math.abs(x) < 5 && y > -15 && y < 0);
    },
    /** A click on the head sends a wave through its signs. */
    ring(line) {
      if (calm) return;
      ringed = 0;
      uniforms.uRing.value.set(...meet(line), 0, 0);
    },
    /** `wide`: how many centimetres a sign takes. */
    fit(wide) {
      if (Math.abs(wide / cell - 1) < 0.02) return;
      cell = wide;
      uniforms.uCell.value.set(wide, wide * TALL);
      portrait.fit([LEFT, BOTTOM, WIDE, HIGH], Math.round(WIDE / wide), Math.round(HIGH / wide / TALL));
    },
    /**
     * @param face    what the head does, see face.js
     * @param birth   seconds since the rain began that brings the head
     * @param ray     the cursor points along it, or null
     */
    update({ renderer, camera, face, dt, clock, birth, scattered, ray: finger }) {
      const u = uniforms;
      camera.updateMatrixWorld();
      face.group.updateWorldMatrix(true, true);
      face.group.getWorldPosition(world);
      scale = face.group.getWorldScale(eye).x;
      camera.matrixWorld.extractBasis(right, up, back);
      basis.makeBasis(right, up, back).setPosition(world);
      u.uPane.value.copy(basis).scale(eye.setScalar(scale));

      u.uClock.value = calm ? 0 : clock % 600;
      u.uBirth.value = birth;
      u.uScatter.value = scattered;
      u.uTear.value.copy(face.tear);
      u.uGain.value = knobs.symLight;
      u.uStreams.value = calm ? 0 : knobs.symStreams;
      u.uFlip.value = knobs.symFlip;
      u.uFill.value = knobs.symFill;
      u.uDrip.value = calm ? 0 : knobs.symDrip;
      ringed += dt;
      u.uRing.value.z = ringed * 26;
      u.uRing.value.w = ringed < 2 ? Math.exp(-ringed * 2.6) : 0;
      if (finger) {
        const [x, y] = meet(finger);
        const { value } = u.uFinger;
        if (value.z < 0.02) value.set(x, y, value.z);
        value.x += (x - value.x) * (1 - Math.exp(-dt * 14));
        value.y += (y - value.y) * (1 - Math.exp(-dt * 14));
      }
      u.uFinger.value.z += ((finger ? knobs.symPart : 0) - u.uFinger.value.z) * (1 - Math.exp(-dt * 7));

      // from where the visitor stands, but not nearer than a portrait is taken from
      eye.copy(camera.position).applyMatrix4(turned.copy(basis).invert());
      eye.multiplyScalar(Math.max(1, (130 * scale) / eye.length()));
      portrait.paint(renderer, { head: face.head, basis, eye, scale, blink: face.blink, gaze: face.gaze });

      if (birth < 6) {
        // the rain falls over the whole screen
        const half = Math.tan(THREE.MathUtils.degToRad(camera.getEffectiveFOV() / 2)) * ray.copy(camera.position).sub(world).dot(back) / scale * 1.02;
        ray.copy(camera.position).sub(world);
        const [x, y] = [ray.dot(right) / scale, ray.dot(up) / scale];
        const [shiftX, shiftY] = camera.view ? [camera.view.offsetX / camera.view.fullWidth, camera.view.offsetY / camera.view.fullHeight] : [0, 0];
        const wide = half * camera.aspect;
        const [cx, cy] = [x + shiftX * 2 * wide, y - shiftY * 2 * half];
        cover(cx - wide, cy - half, wide * 2, half * 2);
        u.uTop.value = u.uGrid.value.y + u.uGrid.value.w;
      } else cover(LEFT, BOTTOM, WIDE, HIGH);
    },
  };
}
