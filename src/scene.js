// The world behind the HUD: the product screens, the head they belong to, and
// the city of GitHub days. main.js decides which stop is shown;
// this file flies there and reports what the visitor touched.
import * as THREE from "three";
import { createActs } from "./acts.js";
import { bend, reach, tuneTube, unbend } from "./crt.js";
import { extra } from "./extras.js";
import { farCity, lampGround, pingRing } from "./far.js";
import { createPace } from "./pace.js";
import { createPicture } from "./picture.js";
import { createPlate } from "./plate.js";
import { createRunner } from "./runner.js";
import { createSite } from "./site.js";
import { drawScreen, drawShots, pairsOf } from "./screens.js";
import { createSender } from "./send.js";
import { createFace } from "./face.js";
import { createQueue, lastStanding, risen } from "./growth.js";
import { createPortrait, unpack } from "./portrait.js";
import { createSymbols } from "./symbols.js";
import { codeRain, codeWalls, glyphAtlas, waveWalls, wetGround } from "./code.js";
import { createBirths } from "./births.js";
import { look as knobs } from "./look.js";
import { cornersOf, plan } from "./plan.js";
import { drawCalendar, drawRoad } from "./street.js";

const PHOS = new THREE.Color("#00ff9f");
const PHOS_SOFT = new THREE.Color("#35d0ba");
const BOARD = { w: 6.4, h: 3.36 }; // a screen over the city, while the whole year is in sight
const ONE_BY_ONE = 0.13; // seconds between two screens that light up over the city
const HOT = new THREE.Color("#c9ffe9"); // the same phosphor, burning
const WARM = new THREE.Color("#ff6a39"); // over flat neon only another colour shows

const FLIP = new THREE.Vector3(1, -1, 1);

const v = (x, y, z) => new THREE.Vector3(x, y, z);
const { clamp, lerp, mapLinear, smoothstep } = THREE.MathUtils;
const easeOutCubic = (k) => 1 - (1 - k) ** 3;
const { degToRad } = THREE.MathUtils;
const easeOutBack = (k) => 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2;

/**
 * @param canvas    where to draw
 * @param products  what screens.js draws, and the day each was `born`
 * @param font      CSS font-family for the text on the screens
 * @param calm      the visitor prefers reduced motion
 * @param touch     the main pointer is a finger
 * @param layout    "wide" or "street": see plan.js
 * @param months    twelve short names for the road of the street
 * @param locale    how numbers are written
 * @param on        { step(dir), product(i), open(i), day(day | null, x, y),
 *                    over(i, x, y): a screen under the cursor or -1,
 *                    replay(days that have come | null),
 *                    faced(): the opening is over and the face is whole,
 *                    plate(mix, glitch): asked in every frame where the card is, see plate.js }
 */
export function createWorld({ canvas, products, font, calm, touch, layout, months, locale, on }) {
  const street = layout === "street";
  const { CITY, SCREEN, SKY, SITE, HUB, FOV, INTRO, VIEWS, spots, towerZ, DRAG } = plan(layout, products.map((p) => p.born));

  // ── tweens, driven from the frame loop ────────────────────────────────────
  const tweens = [];
  let now = 0;

  function tween({ delay = 0, dur = 1, ease = easeOutCubic, update, done }) {
    tweens.push({ start: now + (calm ? 0 : delay), dur: calm ? 0.001 : dur, ease, update, done });
  }

  function stepTweens() {
    for (let i = tweens.length - 1; i >= 0; i--) {
      const tw = tweens[i];
      if (now < tw.start) continue;
      const k = Math.min(1, (now - tw.start) / tw.dur);
      tw.update(tw.ease(k), k);
      if (k >= 1) {
        tweens.splice(i, 1);
        tw.done?.();
      }
    }
  }

  // ── renderer and scene ────────────────────────────────────────────────────
  const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: "high-performance" });
  // without a graphics card the processor would paint three frames a second: the plain page serves better
  const about = renderer.getContext().getExtension("WEBGL_debug_renderer_info");
  if (about && /swiftshader|llvmpipe|softpipe|basic render/i.test(renderer.getContext().getParameter(about.UNMASKED_RENDERER_WEBGL))) throw new Error("No graphics card");
  renderer.debug.checkShaderErrors = import.meta.env.DEV; // asking makes the browser wait for the compiler
  // beyond some four million pixels a big sharp screen costs speed and shows no more
  const sharpest = () => Math.max(1, Math.min(window.devicePixelRatio, 2, Math.sqrt(4.4e6 / (innerWidth * innerHeight))));
  const pace = createPace(sharpest);
  let pixels = sharpest();

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#030807");
  scene.fog = new THREE.FogExp2("#030807", knobs.fog);

  const camera = new THREE.PerspectiveCamera(FOV, innerWidth / innerHeight, 0.1, 400);
  camera.position.copy(INTRO.position);

  scene.add(new THREE.AmbientLight("#0c2a22", 2.2));
  const key = new THREE.PointLight("#19ffb0", knobs.lamp, 120, 1.9);
  key.position.set(0, 26, 8);
  const rim = new THREE.PointLight("#ff6a39", knobs.warm, 80, 2);
  rim.position.set(-24, 8, -18);
  scene.add(key, rim);

  // everything that is code flows on one clock
  const code = { uGlyphs: { value: glyphAtlas() }, uFlow: { value: 0 }, uWave: { value: -999 }, uWaveLight: { value: 1 }, uGlyphLight: { value: 0 }, uBorn: { value: -30 }, uBefore: { value: 0 }, uLamp: { value: new THREE.Vector3() }, uPing: { value: new THREE.Vector4() }, uRun: { value: new THREE.Vector3() }, uSoak: { value: 0 }, uToday: { value: new THREE.Vector4(0, 0, 0, 99) } };
  const rainLight = { value: 0 };
  let lit = 0; // the world comes up from the dark, 0 to 1
  const clockwork = { value: 0 };
  const any = (from, to) => from + Math.random() * (to - from);
  const rain = codeRain({
    ...(street
      ? { count: 170, axis: "x", size: 0.42, place: (i) => [any(-52, 75), any(0, 9), (i % 2 ? 1 : -1) * any(3.6, 19), any(14, 34)] }
      : { count: 150, axis: "z", size: 0.4, place: () => [any(-52, 52), any(-2, 6), any(-48, -18), any(16, 34)] }),
    code,
    light: rainLight,
  });

  // what lies around the year
  const farLight = { value: 0 };
  const far = farCity({ along: street ? "x" : "z", clock: clockwork, light: farLight });
  const lampLight = lampGround(code.uLamp);
  const waveLine = pingRing(code.uPing);
  scene.add(far, lampLight, waveLine);

  // the street is wet; the wide city stands on dark metal, as it always did
  const wetness = { value: 0 };
  const ground = street
    ? wetGround(wetness)
    : new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), new THREE.MeshStandardMaterial({ color: "#04100d", roughness: 0.55, metalness: 0.8 }));
  if (!street) {
    ground.renderOrder = -5;
    // all of the metal, plus as much of the reflection as its opacity leaves
    Object.assign(ground.material, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  }
  const grid = new THREE.GridHelper(400, 100, 0x0d5f4a, 0x07271f);
  grid.material.transparent = true;
  grid.material.opacity = 0;
  grid.renderOrder = -4;
  scene.add(ground, grid, rain);

  const moteAt = new Float32Array(700 * 3).map((_, i) => (i % 3 === 1 ? Math.random() * 42 : (Math.random() - 0.5) * 130));
  const motes = new THREE.Points(
    new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(moteAt, 3)),
    new THREE.PointsMaterial({ color: 0x2fd8a4, size: 0.09, transparent: true, opacity: 0 }),
  );
  const moteSize = { value: 999 }; // one right at the lens would cover a corner, or draw a caterpillar into the afterglow
  motes.material.onBeforeCompile = (shader) => {
    shader.uniforms.uMost = moteSize;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uMost;")
      .replace("#include <fog_vertex>", "#include <fog_vertex>\ngl_PointSize = min(gl_PointSize, uMost);");
  };
  scene.add(motes);

  // ── the globe and the ring the screens ride on ────────────────────────────
  const hub = new THREE.Group();
  hub.position.copy(HUB.at);
  hub.scale.setScalar(0.001);
  scene.add(hub);

  // the head turns to where the visitor comes from
  const neck = new THREE.Group();
  neck.rotation.y = HUB.facing;
  hub.add(neck);
  const under = { half: (CITY.weeks * CITY.step) / 2, deep: CITY.days * CITY.step * 0.5, z: CITY.z };
  const face = createFace({ calm, code, size: !street ? 1 : innerWidth < innerHeight ? 0.78 : 0.66, city: under });
  neck.add(face.group);
  // the same head made of signs; if its model does not come, the lines stay
  let symbols = null;
  const modelled = fetch("/art/face/head.bin")
    .then((answer) => (answer.ok ? answer.arrayBuffer() : Promise.reject(new Error(`head ${answer.status}`))))
    .then((buffer) => {
      symbols = createSymbols({ portrait: createPortrait(unpack(buffer)), city: under, calm });
      scene.add(symbols.group);
      sizeSigns();
    })
    .catch(console.warn);
  const signed = () => symbols !== null && extra.symbols;
  /** The head of signs is bigger, its shoulders need room over the towers. */
  const seat = () => (signed() ? HUB.high : HUB.at);
  /** At the first stop a sign takes as many pixels as the slider says, but a
   * small head keeps enough of them across to stay a face. */
  function sizeSigns() {
    if (!symbols) return;
    const { position, look: at } = framed(VIEWS.identity, free);
    const far = at.sub(position).normalize().dot(corner.copy(HUB.high).sub(position));
    const seen = (2 * Math.tan(degToRad(FOV / 2)) * far) / innerHeight; // a pixel of the page out there
    const coarse = pixels < 1.5 ? 1.35 : 1; // on a plain screen a small sign would be a blot
    symbols.fit(knobs.symSize * Math.min(0.11, (coarse * seen) / (face.unit * neck.scale.x * knobs.symHead)));
  }

  // painted before the head, so no ring ever runs across the face
  const torus = (radius, opacity) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.02, 8, 160), new THREE.MeshBasicMaterial({ color: 0x11aa7f, transparent: true, opacity, depthWrite: false }));
    ring.renderOrder = -4;
    return ring;
  };
  const track = torus(HUB.track, 0.5);
  track.rotation.x = Math.PI / 2;
  const gyros = [torus(7.5, 0.5), torus(8.4, 0.38), torus(11.7, 0.26)].slice(0, street ? 1 : 3);
  gyros.forEach((ring, i) => (ring.rotation.x = Math.PI / 2 + (i - 1) * 0.28));
  const rings = [track, ...gyros].map((ring) => [ring.material, ring.material.opacity]);
  const halo = new THREE.Group();
  halo.add(track, ...gyros);
  hub.add(halo);

  // ── product screens ───────────────────────────────────────────────────────
  const STEP = (Math.PI * 2) / products.length; // from one screen of the ring to the next
  const carousel = new THREE.Group();
  if (!street) carousel.position.copy(hub.position);
  scene.add(carousel);

  /** Lines of one pixel that belong to corners. `draw` pulls them out of their
   * corner, `fly` carries the corner away from the screen. */
  function cornered(w, h, long, tall) {
    const position = [];
    const corner = [];
    for (const sx of [-1, 1])
      for (const sy of [-1, 1]) {
        const [x, y] = [(sx * w) / 2, (sy * h) / 2];
        position.push(x, y, 0, x - sx * long, y, 0, x, y, 0, x, y - sy * tall, 0);
        for (let i = 0; i < 4; i++) corner.push(x, y);
      }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute("corner", new THREE.Float32BufferAttribute(corner, 2));
    return geometry;
  }
  const [fw, fh] = [SCREEN.w + 0.3, SCREEN.h + 0.3];
  const frameLines = cornered(fw, fh, fw / 2, fh / 2);
  const tickLines = cornered(SCREEN.w + 0.9, SCREEN.h + 0.9, 0.55, 0.55);
  const thin = () => {
    const material = new THREE.LineBasicMaterial({ color: PHOS, transparent: true, opacity: 0, depthWrite: false });
    const move = { uDraw: { value: 1 }, uFly: { value: 0 } };
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, move);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nattribute vec2 corner;\nuniform float uDraw, uFly;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed.xy = corner + (transformed.xy - corner) * uDraw + sign(corner) * vec2(1.0, 0.7) * uFly;");
    };
    return Object.assign(material, { move });
  };

  // one pass: for two sides three.js would rebuild the material twice in every frame
  const glowing = (color) =>
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, side: THREE.DoubleSide, forceSinglePass: true, depthWrite: false });

  const statics = { uRest: { value: 0 }, uBurst: { value: 0 } };
  const panels = products.map((_, i) => {
    const group = new THREE.Group();
    const base = spots[i].at.y;
    group.position.copy(spots[i].at);
    group.rotation.y = spots[i].turn;

    // a little under full white: bright screenshots must not drown in bloom
    const noise = { value: 1 }; // static on the glass, 1 while the screen tunes in
    // how many pixels one pixel of the poster and of the screenshots takes
    const blocks = [{ value: 1 }, { value: 1 }];
    // code that runs down over the screenshots and leaves the next ones behind it
    const pour = { uWas: { value: null }, uPour: { value: 1 }, uCells: { value: new THREE.Vector2(1, 1) } };
    const tuned = (block) => (shader) => {
      Object.assign(shader.uniforms, { uTuning: noise, uBlock: block, uClock: clockwork, uGlyphs: code.uGlyphs, ...pour, ...statics });
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>
          uniform float uTuning, uBlock, uClock, uRest, uBurst;
          float staticHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
          #ifdef POURS
            uniform sampler2D uWas, uGlyphs;
            uniform vec2 uCells;
            uniform float uPour;
          #endif`)
        .replace("#include <map_fragment>", `
          #ifdef USE_MAP
            vec2 tv = vMapUv;
            vec2 px = dFdx(vMapUv);
            vec2 py = dFdy(vMapUv);
            vec2 middle = (floor(gl_FragCoord.xy / uBlock) + 0.5) * uBlock - gl_FragCoord.xy;
            tv += px * middle.x + py * middle.y;
            px *= uBlock;
            py *= uBlock;
            // the screen has static of its own only if look.js says so
            float uNoise = uTuning * uBurst;
            float all = uRest + uNoise;
            float tick = floor(uClock * 18.0);
            float torn = step(1.0 - 0.02 * step(0.001, all) - 0.2 * all, staticHash(vec2(floor(tv.y * 46.0), tick)));
            tv.x += torn * (staticHash(vec2(tick, floor(tv.y * 46.0))) - 0.5) * 0.2 * all;
            tv.x += sin(tv.y * 21.0 + uClock * 9.0) * 0.012 * uNoise;
            float split = 0.0125 * all;
            vec4 picture = textureGrad(map, tv, px, py);
            if (all > 0.001) {
              picture.r = textureGrad(map, tv + vec2(split, 0.0), px, py).r;
              picture.b = textureGrad(map, tv - vec2(split, 0.0), px, py).b;
              picture.rgb *= 1.0 - all * 0.25 * (1.0 - sin(tv.y * 620.0));
              float grain = staticHash(floor(tv * 420.0) + fract(uClock) * 61.0);
              picture.rgb += (grain - 0.42) * vec3(0.8, 1.1, 0.95) * 0.55 * all;
            }
            #ifdef POURS
              if (uPour < 1.0) {
                vec2 at = vMapUv * uCells;
                vec2 id = floor(at);
                float own = staticHash(vec2(id.x, 3.7));
                // how long ago the code has passed here, in heights of the screen
                float behind = uPour * 1.95 - own * 0.45 - 1.0 + (id.y + 0.5) / uCells.y;
                if (behind < 0.0) picture = textureGrad(uWas, tv, px, py);
                else if (behind < 0.46 - 0.2 * staticHash(id + 1.3)) {
                  vec2 one = 1.0 / uCells;
                  vec4 then_ = textureGrad(uWas, (id + 0.5) * one, vec2(one.x, 0.0), vec2(0.0, one.y));
                  vec4 next = textureGrad(map, (id + 0.5) * one, vec2(one.x, 0.0), vec2(0.0, one.y));
                  float glyph = floor(staticHash(id + floor(uClock * (4.0 + 9.0 * own)) * 0.37) * 64.0);
                  vec2 cell = (vec2(mod(glyph, 8.0), floor(glyph / 8.0)) + 0.06 + fract(at) * 0.88) / 8.0;
                  float ink = textureGrad(uGlyphs, cell, dFdx(at) / 8.0, dFdy(at) / 8.0).r;
                  float fresh = exp(-behind * 16.0);
                  vec3 tone = mix(then_.rgb, next.rgb, smoothstep(0.02, 0.2, behind));
                  picture = vec4(tone * (0.1 + 1.7 * ink) + vec3(0.58, 1.0, 0.8) * fresh * (0.12 + ink), max(then_.a, next.a));
                }
              }
            #endif
            diffuseColor *= vec4(max(picture.rgb, 0.0), picture.a);
          #endif`);
    };
    // the poster, and the screenshots that may float in front of it
    const [glass, shots] = blocks.map((block) => Object.assign(glowing("#07130f"), { onBeforeCompile: tuned(block) }));
    const [screen, front] = [glass, shots].map((material) => new THREE.Mesh(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h), material));
    shots.defines = { POURS: "" };
    screen.userData.index = i;
    front.visible = false;

    const frame = thin();
    const tick = thin();
    const body = new THREE.Group(); // turns after the cursor
    body.add(screen, front, new THREE.LineSegments(frameLines, frame), new THREE.LineSegments(tickLines, tick));
    group.add(body);
    carousel.add(group);
    // the wet street shows every screen once more, upside down
    const mirror = street ? new THREE.Group() : null;
    if (mirror) {
      body.children.forEach((part) => {
        const twin = new part.constructor(part.geometry, part.material);
        twin.renderOrder = -6;
        mirror.add(twin);
      });
      mirror.rotation.y = group.rotation.y;
      carousel.add(mirror);
    }
    const leaf = { maps: [], at: Infinity, n: 0, part: 1, asked: false, pour, poured: false };
    return { mirror, group, body, base, screen, front, glass, shots, leaf, deep: 0, frame, tick, noise, blocks, place: street ? "street" : "ring", placeSeq: 0, rise: 1, open: 1, power: 0, flicker: 1, on: false, seq: 0, lock: 1, lockSeq: 0, hover: 1, hoverTo: 1 };
  });

  const send = createSender(renderer);

  /** The second pair of screenshots: loaded for the product in front, and a little ahead for the next one. */
  function nextShots(i) {
    const { leaf } = panels[i];
    if (leaf.asked || leaf.maps.length !== 1 || !extra.slides || calm) return;
    leaf.asked = true;
    const { maps } = leaf;
    drawShots(products[i], SCREEN.w < SCREEN.h, pairsOf(products[i])[1])
      .then((map) => leaf.maps === maps && maps.push(send(map))) // or the screen was drawn anew meanwhile
      .catch(console.warn);
  }

  /** The screen in front shows its next screenshots: code runs down over them and
   * leaves the others, or they fall apart into big pixels and come out of those. */
  function turnPages(panel, i, own, dt) {
    const { leaf, blocks } = panel;
    const turn = () => {
      leaf.n = (leaf.n + 1) % leaf.maps.length;
      panel.shots.map = leaf.maps[leaf.n];
    };
    if (leaf.part < 1) {
      const was = leaf.part;
      leaf.part = Math.min(1, leaf.part + dt / (leaf.poured ? knobs.cipherTime : 0.9));
      if (leaf.poured) leaf.pour.uPour.value = leaf.part;
      else {
        if (was < 0.5 && leaf.part >= 0.5) turn();
        blocks[1].value = Math.max(1, Math.round(34 ** (1 - Math.abs(leaf.part * 2 - 1) ** 1.6)));
      }
    }
    if (!own || !extra.slides || calm) {
      leaf.at = now + knobs.slideFirst;
      return;
    }
    nextShots(i);
    if (now < leaf.at || panel.open < 1 || leaf.maps.length < 2) return;
    Object.assign(leaf, { at: now + knobs.slideEvery + 0.9, part: 0, poured: extra.cipher });
    if (!leaf.poured) return;
    const across = knobs.cipherCells * (street ? 0.62 : 1);
    leaf.pour.uCells.value.set(across, (across * SCREEN.h) / SCREEN.w).round();
    leaf.pour.uWas.value = panel.shots.map;
    leaf.pour.uPour.value = 0;
    turn();
  }

  /** The first screens load at once, the ones behind the globe a bit later. */
  async function loadScreens(first) {
    const order = panels.map((_, i) => (first + i) % panels.length);
    for (const batch of [order.slice(0, 1), order.slice(1)]) {
      await Promise.all(
        batch.map(async (i) => {
          try {
            const maps = (await drawScreen(products[i], SCREEN.w < SCREEN.h, extra.poster)).map(send);
            const { glass, shots, leaf } = panels[i];
            for (const old of [glass.map, ...leaf.maps]) old?.dispose();
            [glass.map, shots.map] = maps;
            glass.needsUpdate = shots.needsUpdate = true;
            Object.assign(leaf, { maps: [maps[1]], n: 0, asked: false, part: 1 });
            leaf.pour.uPour.value = 1;
          } catch (error) {
            console.warn(error); // the frame stays, the card has all the links
          }
        }),
      );
    }
  }

  // three.js brings everything back after a lost context, but not what was painted on the card
  canvas.addEventListener("webglcontextrestored", () => loadScreens(stop.kind === "product" ? stop.product : 0));

  /** CRT power: a thin bright line snaps open into the full screen, or falls
   * back into it. A newer call always wins over a tween that is still waiting. */
  function power(panel, on, delay = 0) {
    if (panel.on === on) return;
    panel.on = on;
    const seq = ++panel.seq;
    const from = panel.power;
    tween({
      delay,
      dur: on ? 0.55 : 0.3,
      ease: on ? easeOutBack : easeOutCubic,
      update: (e, k) => {
        if (panel.seq !== seq) return;
        panel.power = lerp(from, on ? 1 : 0, e);
        panel.flicker = on && k < 0.75 ? 0.55 + 0.45 * Math.sin(k * 46) : 1;
      },
    });
  }

  /** The corners come in from afar and take the screen, or let it go and fly off. */
  function lock(panel, on, delay = 0) {
    const seq = ++panel.lockSeq;
    const from = panel.lock;
    tween({
      delay,
      dur: knobs.cornersTime * (on ? 1 : 0.8),
      update: (e) => {
        if (panel.lockSeq === seq) panel.lock = lerp(from, on ? 1 : 0, e);
      },
    });
  }

  /** Where a screen belongs right now: "ring", "street", "sky" above the city, or
   * "map": small, over the tower of its first day. */
  function settle(panel, place) {
    panel.place = place;
    if (street) return;
    (place === "ring" ? carousel : scene).add(panel.group);
    for (const material of [panel.glass, panel.shots, panel.frame, panel.tick]) material.depthTest = place !== "map";
    panel.group.rotation.set(place === "sky" ? -SKY.lean : 0, 0, 0);
  }
  const skySpot = (i) => SKY.spot(i, knobs.aboveSize);
  /** What is far away hangs there a little bigger, or it could not be read: as it will be seen in the end, not on the way. */
  const boardSize = (at) => knobs.billSize * (goal.position.distanceTo(at) / orbit.radius) ** 0.7;
  /** The screens hang over the city while the whole year is looked at. */
  const hanging = () => !street && extra.billboards && stop.kind === "activity" && !guest;

  /** The screen in front: it is switched on, sharpens from big pixels, and over
   * the city it also rises from the tower of its first day. */
  function present(panel, delay = 0) {
    const seq = ++panel.placeSeq;
    settle(panel, street ? "street" : "sky");
    panel.leaf.at = now + delay + knobs.slideFirst;
    Object.assign(panel, { lock: 0, power: 0, on: false, open: 0, rise: 0 });
    if (!calm) panel.noise.value = 1;
    power(panel, true, delay + 0.42);
    lock(panel, true, delay + 0.3);
    const own = (key) => (e) => {
      if (panel.placeSeq === seq) panel[key] = e;
    };
    tween({ delay: delay + 0.42, dur: knobs.openTime, ease: (k) => k, update: own("open") });
    tween({ delay: delay + 0.3, dur: 0.95, update: own("rise") });
  }

  const lightUp = (panel, delay) => [power, lock].forEach((put) => put(panel, true, delay));
  /** A screen goes dark where it is and stands in another place a moment later. */
  function move(panel, place, there, wait = knobs.cornersTime + 0.05) {
    const seq = ++panel.placeSeq;
    power(panel, false);
    lock(panel, false);
    tween({
      delay: wait,
      dur: 0.01,
      update: () => {},
      done: () => {
        if (panel.placeSeq !== seq) return;
        settle(panel, place);
        there();
      },
    });
  }
  const toRing = (panel) => move(panel, "ring", () => stop.kind === "identity" && lightUp(panel));
  const toMap = (panel, i, late = 0) => move(panel, "map", () => overCity(panel, i), 0.7 + late + i * ONE_BY_ONE);
  const inTurn = createQueue(ONE_BY_ONE);
  /** The last day that has come: in the replay, or in the city that still grows. */
  const lastDay = () => (play ? play.day : (city?.risen ?? -Infinity));
  /** A screen lights up over the city as soon as the tower stands that it hangs over. */
  function overCity(panel, i) {
    if (panel.place === "map" && !panel.on && !near && hanging() && births.marks[i].tower <= lastDay()) lightUp(panel, inTurn(now));
  }

  // ── the days the products were born ───────────────────────────────────────
  const births = createBirths({ products, font, clock: clockwork, street, calm });
  scene.add(births.group);

  /** The way of the light from the tower of the first commit to the screen in front. */
  function route(i) {
    if (city?.grown !== 1) return;
    const under = SCREEN.h / 2 + 0.16;
    if (street) {
      const to = spots[i].at.clone().add(v(0, -under, 0));
      // When the tower is beside the poster, lead the cable below its screenshots.
      const { roof } = births.marks[i];
      const leave = Math.abs(roof.x - to.x) < SCREEN.w ? roof.clone().setY(to.y - 3) : undefined;
      return births.lay(i, { to, leave, before: to.clone().add(v(0, -2.4, 0)), thick: 0.03 });
    }
    const to = skySpot(i).addScaledVector(SKY.up, -under * knobs.aboveSize);
    births.lay(i, { to, before: to.clone().addScaledVector(SKY.up, -4), leave: births.marks[i].roof.clone().add(v(0, 4, 0)), thick: 0.05 });
  }

  /** The light sets off, and with it everything the city does for this product. */
  function lay(i, delay = 0) {
    if (city?.grown !== 1) return;
    route(i);
    if (!calm) tween({ delay, dur: 0.75, ease: (k) => k, update: (e) => (births.head = e) });
    acts.play(products[i].id, delay + 1.7);
    // the day the light comes from shakes the city a little
    const { roof } = births.marks[i];
    ping(roof.x, roof.z, 0.8);
  }

  // a wave over the city: { x, z } where it began, and when
  let wave = { from: -99, power: 0 };
  function ping(x, z, power = 1) {
    if (!extra.ping || calm) return;
    wave = { from: now, power };
    code.uPing.value.set(x, z, 0, 0);
  }

  // ── the city: one tower per day, 52 weeks by 7 days ───────────────────────
  const count = CITY.weeks * CITY.days;
  const towerX = (i) => (Math.floor(i / CITY.days) - (CITY.weeks - 1) / 2) * CITY.step;

  let city = null; // { days, heights, colors, mesh, edges, grown, growing }
  let mayGrow = false;
  let built = () => {};
  const grown = new Promise((resolve) => (built = resolve));

  // what the city plays for the product in front
  const acts = createActs({
    weeks: CITY.weeks,
    peak: CITY.peak,
    place: (i) => [towerX(i), CITY.z + towerZ(i % CITY.days)],
    frame: { half: (CITY.weeks * CITY.step) / 2 + CITY.step, near: CITY.z + towerZ(6) + CITY.step * 1.1, far: CITY.z + towerZ(0) - CITY.step * 1.1 },
    font,
    locale,
    tall: street ? 40 : 26,
    ping: (x, z) => ping(x, z, 0.7),
  });
  scene.add(acts.group);

  /** How high the days stand and how they glow, for the year of anybody. */
  function measure(days) {
    const max = Math.max(1, ...days.map((d) => d.count));
    return {
      heights: days.map((d) => 0.06 + (d.count / max) * CITY.peak),
      colors: days.map((day, i) => {
        const glow = street ? (day.count ? 0.3 + 0.7 * (day.count / max) ** 0.55 : 0.07) : day.count ? 0.12 + 0.42 * (day.count / max) ** 0.75 : 0.04;
        const own = PHOS.clone();
        // the order matters to the last digit: this is the picture of the first version
        return street ? own.lerp(PHOS_SOFT, (i % CITY.days) / CITY.days / 3).multiplyScalar(glow) : own.multiplyScalar(glow).lerp(PHOS_SOFT, (i % CITY.days) / CITY.days / 3);
      }),
    };
  }

  async function setDays(days) {
    const box = new THREE.BoxGeometry(CITY.cell, 1, CITY.cell).translate(0, 0.5, 0);
    // light and heat of every tower, for what the city plays
    const act = new THREE.InstancedBufferAttribute(new Float32Array(count * 2).map((_, i) => (i % 2 ? 0 : 1)), 2);
    box.setAttribute("act", act);
    // in the wide city every tower is the same flat neon, up close in the street the
    // quiet days have to stay quiet
    const walls = (below) => {
      const material = new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.25, emissive: street ? 0xffffff : PHOS });
      material.onBeforeCompile = (shader) => {
        if (street) codeWalls(shader, { cell: CITY.cell, columns: 5, code });
        else waveWalls(shader, { cell: CITY.cell, columns: 4, code, below });
      };
      return material;
    };
    const deep = { value: 1 };
    const material = walls({ value: 0 });
    const skins = [material, street ? material : walls(deep)]; // above the ground and under it
    const mesh = new THREE.InstancedMesh(box, material, count);
    mesh.position.z = CITY.z;
    mesh.frustumCulled = false; // the towers are still flat when bounds are taken
    mesh.renderOrder = -2.6; // towers of glass too belong behind the head and the screens

    const { heights, colors } = measure(days);
    colors.forEach((color, i) => mesh.setColorAt(i, color));

    // Dark edges on every tower: without them the busy weeks bloom into one
    // solid glow. Each has 8 lines: four around the roof, then four posts
    // from the ground (y = 0) to a corner of the roof.
    const reach = CITY.cell / 2 + 0.006; // just off the faces, against z-fighting
    const corners = [[-reach, -reach], [reach, -reach], [reach, reach], [-reach, reach]];
    const ends = [...corners.flatMap((from, i) => [from, corners[(i + 1) % 4]]), ...corners.flatMap((post) => [post, post])];
    const lines = new THREE.BufferGeometry();
    lines.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * ends.length * 3), 3));
    const place = new THREE.Matrix4();
    for (let i = 0; i < count; i++) {
      mesh.setMatrixAt(i, place.setPosition(towerX(i), 0, towerZ(i % CITY.days)));
      ends.forEach(([x, z], n) => lines.attributes.position.setXYZ(i * ends.length + n, towerX(i) + x, 0, towerZ(i % CITY.days) + z));
    }
    const edges = new THREE.LineSegments(lines, new THREE.LineBasicMaterial({ color: street ? 0x1fd79a : 0x02150e, transparent: true, opacity: 0 }));
    edges.position.z = CITY.z;
    edges.frustumCulled = false;
    edges.renderOrder = -2.5;

    const road = street ? [drawRoad({ days, towerX, months, font, width: 5.4 })] : [];
    const calendar = street ? null : drawCalendar({ days, step: CITY.step, months, font, z: CITY.z + (CITY.days / 2) * CITY.step + 1.1 });
    if (calendar) road.push(calendar);
    // the same towers, upside down under the ground
    const mirror = new THREE.Group();
    const twin = new THREE.InstancedMesh(box, skins[1], count);
    twin.renderOrder = -6;
    twin.instanceMatrix = mesh.instanceMatrix;
    twin.instanceColor = mesh.instanceColor;
    twin.position.z = CITY.z;
    twin.frustumCulled = false;
    mirror.scale.y = -1;
    mirror.add(twin);

    await compile(new THREE.Group().add(mesh, edges, mirror, ...road));
    city = { days, heights, tall: knobs.tall, colors, mesh, edges, mirror, skins, deep, calendar, act, grown: 0, growing: false, risen: -Infinity, seq: 0 };
    acts.days = days;
    raiseCity(0);
    scene.add(mesh, edges, mirror, ...road);
    // it is known where everything will stand, so the camera flies to the right place at once
    markBirths();
    if (stop.kind === "activity") reframe();
    if (mayGrow) growCity();
  }

  /** The reveal sweeps across the weeks, oldest first. */
  const raiseCity = (growth) => raise((i) => risen(growth, Math.floor(i / CITY.days), CITY.weeks));

  const own = (i) => city.heights[i] * city.tall;
  /** `part(day)` says how much of its tower stands. */
  const raise = (part) => stand((i) => own(i) * part(i));

  /** Only heights change in the city, so only they are written. */
  function stand(height) {
    const at = city.edges.geometry.attributes.position;
    const matrices = city.mesh.instanceMatrix.array;
    for (let i = 0; i < count; i++) {
      const h = height(i);
      matrices[i * 16 + 5] = Math.max(0.001, h); // the y scale
      for (let n = 0; n < 16; n++) if (n < 8 || n % 2) at.array[(i * 16 + n) * 3 + 1] = h + 0.006;
    }
    at.needsUpdate = true;
    city.mesh.instanceMatrix.needsUpdate = true;
    city.mesh.boundingSphere = null; // raycasts must see the real heights
  }

  function growCity() {
    mayGrow = true;
    if (!city || city.growing || city.grown === 1) return;
    city.growing = true;
    tween({ dur: 0.5, update: (e) => (city.edged = e) });
    tween({
      dur: 2.2,
      update: (e) => {
        raiseCity(e);
        city.risen = lastStanding(e, CITY.weeks, CITY.days);
        panels.forEach(overCity);
      },
      done: () => {
        city.growing = false;
        city.grown = 1;
        built();
        if (stop.kind !== "product") return;
        lay(stop.product);
        runTo(stop.product);
      },
    });
  }

  function markBirths() {
    births.place({ days: city.days, heights: city.heights.map((h) => h * city.tall), towerX, towerZ, cell: CITY.cell, step: CITY.step, z: CITY.z });
  }

  // today is still being built
  const today = v(0, 0, 0); // the roof of its tower
  const site = createSite({
    code,
    cell: CITY.cell,
    layout: SITE,
    font,
    clock: clockwork,
    calm,
    // what is done today is felt in the whole year
    landed: () => now - wave.from > 5 && ping(today.x, today.z, 0.7),
  });
  scene.add(site.group, site.board);
  let live = false; // the last tower is really today, and the board says so
  let near = false; // the visitor has come up to the building site
  let nearly = 0; // the same, 0 to 1
  function comeUp(on) {
    if (near === on || (on && !site.group.visible)) return;
    near = on;
    lastTouched = now;
    pick(-1);
    // the screens over the city make way
    for (const panel of panels) if (panel.place === "map") [power, lock].forEach((put) => put(panel, !on));
    reframe();
  }
  /** How far the site is along the ray; Infinity if the ray misses it or a tower is in front. */
  function siteAt(x, y) {
    if (!site.group.visible) return Infinity;
    aim(x, y);
    const far = ray.intersectObject(site.board)[0] ? 0 : site.hit(ray.ray);
    const tower = far < Infinity ? ray.intersectObject(city.mesh)[0] : null;
    return tower && tower.distance < far && tower.instanceId !== count - 1 ? Infinity : far;
  }

  function buildToday(dt) {
    const last = count - 1;
    today.set(towerX(last), own(last), CITY.z + towerZ(last % CITY.days));
    const open = extra.site && live && stop.kind === "activity" && city.risen >= last && !play;
    site.update({ dt, shown: open ? 1 : 0, foot: today, camera, pixels });
    if (near && !open) comeUp(false);
    nearly += ((near ? 1 : 0) - nearly) * mix(dt, 3);
  }

  // ── the date that runs through the year ───────────────────────────────────
  const runner = street ? null : createRunner({ font, z: CITY.z, deep: CITY.days * CITY.step, cell: CITY.cell, tall: 9 });
  if (runner) scene.add(runner.group);
  const run = { x: 0, time: 0, moving: 0, shown: 0, going: false, seq: 0 };

  /** From where the date stands now, or from today, to the first day of a product. */
  function runTo(i) {
    if (street || city?.grown !== 1) return;
    const seq = ++run.seq;
    const to = { x: births.marks[i].roof.x, time: Date.parse(products[i].born) };
    if (run.shown < 0.05) Object.assign(run, { x: towerX(count - 1) + CITY.step, time: Date.parse(city.days[count - 1].date) });
    const from = { x: run.x, time: run.time };
    run.going = true;
    tween({
      dur: 0.55 + Math.min(0.6, Math.abs(to.x - from.x) / 40),
      ease: (k) => k * k * (3 - 2 * k),
      update: (e) => {
        if (run.seq !== seq) return;
        run.x = lerp(from.x, to.x, e);
        run.time = lerp(from.time, to.time, e);
      },
      done: () => {
        if (run.seq === seq) run.going = false;
      },
    });
  }

  let pointed = null; // the week under the cursor in the chart of a card
  /** The light of the date stands on this week; null sends it home. */
  function week(w) {
    if (street || play || city?.grown !== 1 || pointed === w) return;
    pointed = w;
    if (w === null && stop.kind === "product") runTo(stop.product);
  }
  function followWeek(dt) {
    if (pointed === null) return;
    run.seq += 1;
    run.going = true;
    run.x += (towerX(pointed * CITY.days) - run.x) * mix(dt, 16);
    run.time = Date.parse(city.days[pointed * CITY.days].date);
  }

  // ── the whole year once more, day by day ──────────────────────────────────
  let play = null; // { part: 0 to 1, day, free: the visitor took the camera, held: they hold the date }

  async function replay() {
    await grown; // the button may be pressed before the towers stand
    if (city.grown !== 1 || stop.kind !== "activity") return;
    pick(-1);
    run.seq += 1;
    play = { part: 0, day: -1, free: false, held: false };
    if (hanging()) for (const panel of panels) if (panel.place === "map") power(panel, false);
  }

  function stopReplay() {
    if (!play) return;
    const { free: taken } = play;
    play = null;
    run.going = false;
    raiseCity(1);
    if (hanging()) for (const panel of panels) if (panel.place === "map") [power, lock].forEach((put) => put(panel, true));
    lastTouched = now; // the camera has just been flying, let it rest
    if (!taken) reframe();
    on.replay?.(null);
  }

  function playOn(dt) {
    if (!play.held) play.part += dt / knobs.playTime;
    const day = lerp(-4, count + 9, play.part);
    raise((i) => (day <= i ? 0 : easeOutBack(clamp((day - i) / 9, 0, 1))));
    const last = clamp(Math.floor(day), 0, count - 1);
    Object.assign(run, { x: towerX(last), time: Date.parse(city.days[last].date), going: play.part < 0.97 });
    births.marks.forEach((mark, i) => {
      const come = mark.tower <= last;
      if (come && mark.tower > play.day) ping(mark.roof.x, mark.roof.z, 1);
      const panel = panels[i];
      if (hanging() && panel.place === "map" && panel.on !== come) [power, lock].forEach((put) => put(panel, come));
    });
    if (last !== play.day) {
      play.day = last;
      on.replay?.(city.days.slice(0, last + 1));
    }
    if (!play.free) reframe();
    if (play.part >= 1 && !play.held) stopReplay();
  }

  let picked = -1;
  /** Lights up one day and reports it; -1 clears. */
  function pick(i, x, y) {
    if (i !== picked) {
      if (picked >= 0) city.mesh.setColorAt(picked, city.colors[picked]);
      if (i >= 0) city.mesh.setColorAt(i, street ? HOT : WARM);
      city.mesh.instanceColor.needsUpdate = true;
      picked = i;
    }
    on.day(i < 0 ? null : city.days[i], x, y);
  }

  // ── the city of somebody else ─────────────────────────────────────────────
  let guest = false;
  let homeDays = null;

  /** The towers grow into the year `days`; null brings the author's own back. */
  function become(days) {
    if (city?.grown !== 1 || (!days && !guest)) return;
    stopReplay();
    pick(-1);
    homeDays ??= city.days;
    guest = Boolean(days);
    const next = days ?? homeDays;
    const to = measure(next);
    const from = { heights: city.heights, colors: city.colors };
    city.days = next;
    city.colors = from.colors.map((color) => color.clone());
    const seq = ++city.seq;
    tween({
      dur: 1.6,
      ease: (k) => k,
      update: (e) => {
        if (city.seq !== seq) return;
        // the change sweeps across the weeks like the first growth
        const part = (i) => easeOutCubic(clamp(e * 1.8 - (Math.floor(i / CITY.days) / CITY.weeks) * 0.8, 0, 1));
        city.heights = to.heights.map((h, i) => lerp(from.heights[i], h, part(i)));
        for (let i = 0; i < count; i++) city.mesh.setColorAt(i, city.colors[i].lerpColors(from.colors[i], to.colors[i], part(i)));
        city.mesh.instanceColor.needsUpdate = true;
        raiseCity(1);
      },
    });
    if (stop.kind === "activity") go(stop);
  }

  // ── bloom and the tube ────────────────────────────────────────────────────
  const picture = createPicture(renderer);
  const { bloom, uniforms: glass } = picture;

  function resize() {
    pixels = pace.pixels * knobs.sharp;
    renderer.setPixelRatio(pixels);
    renderer.setSize(innerWidth, innerHeight, false);
    picture.setSize(canvas.width, canvas.height);
    glass.uRes.value.set(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
  }
  resize();

  /** Compiles shaders off the main thread. The render target is part of their key. */
  function compile(what) {
    renderer.setRenderTarget(picture.target);
    const ready = renderer.compileAsync(what, camera, scene);
    renderer.setRenderTarget(null);
    return ready;
  }

  /** The next frame; a page in the background gets none, so it does not wait for it. */
  const painted = () => Promise.race([new Promise((resolve) => requestAnimationFrame(resolve)), new Promise((resolve) => setTimeout(resolve, 400))]);

  /** Some frames behind the boot screen with everything in them, so that the
   * first ones in sight find their programs and pictures on the card. */
  let begun = false; // the visitor sees the scene: what comes after that must not disturb it
  let hidden = [];
  const hide = () => {
    for (const part of hidden) part.visible = false;
    hidden = [];
  };
  async function warmUp() {
    await compile(scene);
    if (begun) return;
    scene.traverse((part) => {
      // what the first camera does not see is not painted here, but its picture has to be on the card too
      if (part.material?.map) renderer.initTexture(part.material.map);
      if (part.visible) return;
      part.visible = true;
      hidden.push(part);
    });
    symbols?.update({ renderer, camera, face, dt: 0, clock: 0, birth: 9, scattered: 0, ray: null });
    for (let i = 0; i < 2; i++) {
      paint(0);
      await painted();
      if (begun) return;
    }
    hide();
    const ms = cardTime();
    if (ms > 160) throw new Error(`The graphics card is too slow: ${Math.round(ms)} ms`);
    pace.begin(ms);
    resize();
  }

  /** How many milliseconds the graphics card works on one frame. Three are sent
   * at once: what is left to wait for after that is the card, not the processor. */
  function cardTime() {
    const gl = renderer.getContext();
    const dot = new Uint8Array(4);
    let best = Infinity;
    // the first rounds only wake it up
    for (let round = 0; round < 4 && !(round > 1 && best > 60); round++) {
      const from = performance.now();
      for (let i = 0; i < 3; i++) paint(0);
      const sent = performance.now();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot);
      const waited = performance.now() - sent;
      best = Math.min(best, waited < 2 ? 0 : (sent - from) / 4.5 + waited / 3);
    }
    if (import.meta.env.DEV || location.search.includes("tune")) console.info(`a frame takes the card ${best.toFixed(1)} ms`);
    return best;
  }

  const paint = (dt) => picture.render(scene, camera, dt, { afterglow: extra.phosphor && !calm && pace.trace, neon: pace.glow });

  // ── framing: every stop fills whatever the HUD leaves free ────────────────
  let free = { left: 0, top: 0, width: innerWidth, height: innerHeight };
  let stop = { kind: "identity" };
  const goal = { position: INTRO.position.clone(), look: INTRO.look.clone(), shift: new THREE.Vector2() };
  const look = INTRO.look.clone();
  const shift = new THREE.Vector2();
  const orbit = new THREE.Spherical();
  const probe = new THREE.PerspectiveCamera();
  const corner = v(0, 0, 0);
  const side = v(0, 0, 0);
  const before = v(0, 0, 0);

  /** The screen rectangle that `points` take when seen from `distance`. */
  function outline(view, points, dir, distance) {
    probe.position.copy(view.look).addScaledVector(dir, distance);
    probe.lookAt(view.look);
    probe.updateMatrixWorld();
    let [l, r, t, b] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const point of points) {
      corner.copy(point).applyMatrix4(probe.matrixWorldInverse);
      if (corner.z > -1) return null; // too close, a corner is behind us
      corner.applyMatrix4(probe.projectionMatrix);
      l = Math.min(l, ((corner.x + 1) / 2) * innerWidth);
      r = Math.max(r, ((corner.x + 1) / 2) * innerWidth);
      t = Math.min(t, ((1 - corner.y) / 2) * innerHeight);
      b = Math.max(b, ((1 - corner.y) / 2) * innerHeight);
    }
    return { l, r, t, b };
  }

  /** While the year is built again the camera walks around it and ends where it
   * always stands; in the street it follows the houses. */
  function walk(view) {
    const part = clamp(play.part, 0, 1);
    if (!street) return { ...view, theta: lerp(view.theta - 52, view.theta, part * part * (3 - 2 * part)) };
    const back = Math.min(0, run.x + 6 - view.look.x);
    const along = v(Math.max(-(CITY.weeks * CITY.step) / 2 - view.box.min.x, back), 0, 0);
    return { ...view, box: view.box.clone().translate(along), look: view.look.clone().add(along) };
  }

  /** Everything the camera has to keep in sight. */
  function wanted(view) {
    if (view === VIEWS.above) return SKY.points(knobs.aboveSize);
    const points = cornersOf(view.box);
    if (stop.kind === "activity" && view !== VIEWS.site && extra.site && live) points.push(...site.claims().map((point) => point.add(v(towerX(count - 1), 0, CITY.z + towerZ(6)))));
    // The first product may stand just before the year, behind the street camera.
    if (street && view === VIEWS.activity && !guest && births.group.visible) points.push(births.marks[0].roof);
    if (view === VIEWS.site || !hanging() || !births.group.visible) return points;
    // the screens over the city, as they will stand in this view
    const turn = degToRad(view.theta);
    const right = v(Math.cos(turn), 0, -Math.sin(turn));
    const up = v(0, 0, 0).setFromSphericalCoords(1, degToRad(view.phi), turn).cross(right);
    const [w, h] = [BOARD.w, BOARD.h].map((size) => size * knobs.billSize * 1.12);
    births.marks.forEach(({ roof, side: hung }, i) => {
      for (const edge of [-1, 1]) points.push(v(roof.x, births.high(i), roof.z).addScaledVector(right, ((hung + edge) * w) / 2).addScaledVector(up, h));
    });
    return points;
  }

  /** From where a view fills a rectangle of the page, and how far its middle lies from that of the page. */
  function framed(view, rect) {
    const dir = v(0, 0, 0).setFromSphericalCoords(1, degToRad(view.phi), degToRad(view.theta));
    probe.fov = FOV;
    probe.aspect = innerWidth / innerHeight;
    probe.updateProjectionMatrix();
    const points = wanted(view);

    // what lies away from the middle is moved and made smaller by the bent glass
    const [x, y] = [rect.left + rect.width / 2 - innerWidth / 2, rect.top + rect.height / 2 - innerHeight / 2];
    const bent = bend(x / innerWidth, y / innerHeight);

    let [near, far] = [2, 140];
    for (let i = 0; i < 22; i++) {
      const middle = (near + far) / 2;
      const o = outline(view, points, dir, middle);
      if (o && o.r - o.l < rect.width * 0.97 * bent && o.b - o.t < rect.height * 0.97 * bent) far = middle;
      else near = middle;
    }
    const o = outline(view, points, dir, far);
    return { look: view.look.clone(), position: dir.multiplyScalar(far).add(view.look), shift: [(o.l + o.r - innerWidth) / 2 - x * bent, (o.t + o.b - innerHeight) / 2 - y * bent] };
  }

  function reframe(rect = free) {
    if (dive) return;
    free = rect;
    if (play) rect = { ...rect, top: rect.top + 66, height: rect.height - 66 }; // there the date runs
    // down the avenue the screens over the city and the crane would cover it, so they want the wide view sooner
    const tall = rect.width < rect.height * (hanging() || (extra.site && live) ? 0.95 : 1.15);
    const still = stop.kind === "activity" ? (near && VIEWS.site) || (tall && VIEWS.activityTall) || VIEWS.activity : stop.kind !== "product" ? VIEWS.identity : street ? VIEWS.product(stop.product) : VIEWS.above;
    const { look: at, position, shift: aside } = framed(play ? walk(still) : still, rect);
    goal.look.copy(at);
    goal.position.copy(position);
    goal.shift.set(...aside);
    orbit.setFromVector3(goal.position.clone().sub(goal.look));
    sizeSigns();
  }

  // ── the card ──────────────────────────────────────────────────────────────
  const plate = createPlate({ calm });
  scene.add(plate.group);
  const subject = v(0, 0, 0);
  /** What the card speaks about, as a point of the picture. */
  function pointOut() {
    if (dive || play || guest || city?.grown !== 1) return null;
    if (stop.kind === "product" && !street) {
      const panel = panels[stop.product];
      if (panel.open < 0.7) return null;
      subject.set(fw / 2, -SCREEN.h * 0.14, 0);
      panel.group.localToWorld(subject);
    } else return null;
    return subject.project(camera);
  }

  // ── stops ─────────────────────────────────────────────────────────────────
  let spin = STEP / 2; // two screens flank the globe
  let spinTo = spin;
  let opened = 0; // how far the screens of the ring stepped aside, 0 to 1
  let pull = 0; // how far the finger drags the ring, or the visitor along the street

  let arranged = -99; // when the view changed: the card is still unfolding, and the room beside it is not final yet

  const falling = () => extra.scatter && !street && !calm;
  function go(next) {
    stopReplay();
    near = false;
    const fell = stop.kind === "identity" && falling();
    if (stop.kind !== next.kind) arranged = now;
    stop = next;
    if (stop.kind !== "activity") become(null);
    pointed = null;
    pull = 0;
    dive = null;
    pick(-1);
    const product = stop.kind === "product";
    const late = fell ? 0.5 : 0; // first the head falls into the city, then the screen covers it
    if (!product) acts.play(null);
    panels.forEach((panel, i) => {
      const own = product && stop.product === i;
      // in the ring the others go dark; along the street they wait for the visitor
      if (own) {
        tween({ delay: 3.4, dur: 0.01, update: () => {}, done: () => stop === next && nextShots((i + 1) % panels.length) });
        return present(panel, late);
      }
      if (hanging()) return panel.place === "map" && panel.on ? undefined : toMap(panel, i);
      if (panel.place === "sky" || panel.place === "map") return toRing(panel);
      power(panel, stop.kind !== "activity" && (street || !product), i * 0.08);
      lock(panel, !product);
    });
    if (product) {
      lay(stop.product, late);
      runTo(stop.product);
    }
    if (stop.kind !== "activity") {
      const target = stop.kind === "product" ? -stop.product * STEP : (Math.round(spin / STEP - 0.5) + 0.5) * STEP;
      const turn = target - spin;
      spinTo = spin + Math.atan2(Math.sin(turn), Math.cos(turn)); // the short way round
    }
    reframe();
    burst(0.9);
  }

  // ── into the screen ───────────────────────────────────────────────────────
  let dive = null;
  /** The camera flies into the screen in front, and then its site opens. */
  function diveInto(i, open = true) {
    if (!extra.dive || calm || dive) return open && on.open(i);
    const { group } = panels[i];
    const { position, look: at } = goal;
    group.updateWorldMatrix(true, false);
    group.getWorldPosition(at);
    position.set(0, 0, 1).transformDirection(group.matrixWorld).multiplyScalar(SCREEN.h * 0.3 * group.scale.y).add(at);
    goal.shift.set(0, 0);
    on.over?.(-1);
    const mine = (dive = {});
    // a timer and not a tween: only so may a click still open a window in Safari
    setTimeout(() => {
      if (dive !== mine) return;
      if (open) on.open(i);
      dive = null;
      burst(1.4);
      reframe();
    }, knobs.diveTime * 1000);
  }

  let glitch = 0;
  function burst(strength) {
    if (!calm) glitch = Math.max(glitch, strength * knobs.glitch);
  }

  // ── touch and mouse ───────────────────────────────────────────────────────
  const ray = new THREE.Raycaster();
  const cursor = new THREE.Vector2();
  const mouse = new THREE.Vector2(); // eased by the camera, only for a real mouse
  let hovering = null; // last mouse position, null once it left
  let press = null;
  let swiped = false;

  const aim = (x, y) => {
    // the same way through the glass as the picture, only backwards
    const [cx, cy] = [x / innerWidth - 0.5, 0.5 - y / innerHeight];
    cursor.set(cx, cy).multiplyScalar((2 * bend(cx, cy)) / reach());
    ray.setFromCamera(cursor, camera);
  };
  /** How high a line of the page lies in the picture, from -1 to 1. */
  const heightOf = (y) => ((1 - (2 * y) / innerHeight) * bend(0, 0.5 - y / innerHeight)) / reach();
  const widthOf = (x) => ((2 * x / innerWidth - 1) * bend(x / innerWidth - 0.5, 0)) / reach();
  const plateAt = (x, y) => {
    if (!births.group.visible) return -1;
    aim(x, y);
    const plates = births.marks.map((mark) => mark.label).filter((label) => label.material.opacity > 0.4);
    // Transparent padding around a short name must not steal its neighbour’s click.
    const plate = ray.intersectObjects(plates, false).find(({ uv, object }) => Math.abs(uv.x - 0.5) <= births.marks[object.userData.index].wide / 2)?.object;
    if (!plate) return -1;
    // a screen that stands nearer covers it
    const { index } = plate.userData;
    const front = ray.intersectObjects(panels.filter((panel, i) => i !== index && panel.on && panel.place === "map").map((panel) => panel.screen), false);
    return front.some(({ object }) => object.renderOrder > plate.renderOrder) ? -1 : index;
  };
  /** The pointer is on the head; what hangs behind it cannot be touched through it. */
  const headUnder = (x, y) => {
    if (!symbols?.group.visible || stop.kind !== "identity") return false;
    aim(x, y);
    return symbols.hit(ray.ray);
  };
  const screenAt = (x, y) => {
    if (headUnder(x, y)) return -1;
    aim(x, y);
    // a screen the visitor has flown past is still there, only not to be seen
    const seen = panels.filter((panel) => panel.on && (panel.glass.opacity > 0.05 || (stop.kind === "product" && panels[stop.product] === panel)));
    if (stop.kind === "activity" && !hanging()) return -1;
    return ray.intersectObjects(seen.map((panel) => panel.screen), false)[0]?.object.userData.index ?? -1;
  };
  const soil = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const towerAt = (x, y) => {
    if (city?.grown !== 1) return -1;
    aim(x, y);
    const hit = ray.intersectObject(city.mesh)[0]?.instanceId ?? -1;
    if (hit >= 0 || street || !ray.ray.intersectPlane(soil, corner)) return hit;
    // a gap between two towers belongs to the nearer one, or the day would blink
    const near = CITY.step / 2;
    return city.days.findIndex((_, i) => Math.abs(towerX(i) - corner.x) <= near && Math.abs(CITY.z + towerZ(i % CITY.days) - corner.z) <= near);
  };
  const inspect = (x, y) => {
    if (!play) pick(towerAt(x, y), x, y);
  };

  /** Where the pointer touches the ground or a tower; false if it points at the sky. */
  const touching = v(0, 0, 0);
  function touchGround(x, y) {
    aim(x, y);
    const tower = city?.grown === 1 && !play ? ray.intersectObject(city.mesh)[0] : null;
    if (tower) touching.copy(tower.point);
    else if (!ray.ray.intersectPlane(soil, touching)) return false;
    return touching.distanceTo(camera.position) < 130;
  }

  // the lamp the visitor carries
  const lamp = { on: false, at: 0, covered: false };
  function carryLamp(dt) {
    const at = hovering ?? (press && { x: press.lastX, y: press.lastY });
    if (now - lamp.at > 0.05) {
      lamp.at = now;
      lamp.on = Boolean(at) && extra.lantern && !lamp.covered && touchGround(at.x, at.y);
      if (lamp.on && code.uLamp.value.z < 0.02) Object.assign(code.uLamp.value, { x: touching.x, y: touching.z });
    }
    const to = code.uLamp.value;
    if (lamp.on) {
      to.x += (touching.x - to.x) * mix(dt, 11);
      to.y += (touching.z - to.y) * mix(dt, 11);
    }
    to.z += ((lamp.on ? knobs.lantern : 0) - to.z) * mix(dt, 6);
    lampLight.visible = to.z > 0.01;
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (!e.isPrimary) return;
    press = { x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY };
    swiped = false;
    canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!e.isPrimary) return;
    if (e.pointerType === "mouse") {
      hovering = { x: e.clientX, y: e.clientY };
      mouse.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
    }
    if (!press) return;
    if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > 8 && !swiped) {
      swiped = true;
      pick(-1);
    }
    if (!swiped) return;
    if (stop.kind === "activity") {
      if (play) play.free = true;
      orbit.theta -= (e.clientX - press.lastX) * 0.006;
      orbit.phi = clamp(orbit.phi - (e.clientY - press.lastY) * 0.004, 0.2, 1.42);
      goal.position.setFromSpherical(orbit).add(goal.look);
    } else {
      if (!street) pull = clamp((e.clientX - press.x) / innerWidth, -0.8, 0.8) * STEP * 1.2;
      else pull = clamp((press.y - e.clientY) / innerHeight, -0.6, 0.6) * DRAG;
    }
    press.lastX = e.clientX;
    press.lastY = e.clientY;
  });

  canvas.addEventListener("pointerup", (e) => {
    if (!press || !e.isPrimary) return;
    const [dx, dy] = [e.clientX - press.x, e.clientY - press.y];
    press = null;
    pull = 0;
    if (!swiped || stop.kind === "activity") return;
    if (Math.abs(dx) > 44 && Math.abs(dx) >= Math.abs(dy)) on.step(dx < 0 ? 1 : -1);
    else if (Math.abs(dy) > 60) on.step(dy < 0 ? 1 : -1);
  });
  canvas.addEventListener("pointercancel", () => {
    press = null;
    pull = 0;
  });
  canvas.addEventListener("pointerleave", (e) => {
    if (e.pointerType !== "mouse") return; // a tapped tower stays lit
    hovering = null;
    pick(-1);
    on.over?.(-1);
    for (const panel of panels) panel.hoverTo = 1;
  });

  canvas.addEventListener("click", (e) => {
    if (swiped) return;
    const plate = plateAt(e.clientX, e.clientY);
    if (plate >= 0) {
      on.product(plate);
      return;
    }
    if (headUnder(e.clientX, e.clientY)) {
      symbols.ring(ray.ray);
      return burst(0.5);
    }
    const i = screenAt(e.clientX, e.clientY);
    if (i < 0 && (near || siteAt(e.clientX, e.clientY) < Infinity)) {
      if (!near) inspect(-1);
      return comeUp(!near);
    }
    if (i < 0) {
      if (touchGround(e.clientX, e.clientY)) ping(touching.x, touching.z);
      if (stop.kind === "activity") inspect(e.clientX, e.clientY);
      return;
    }
    if (stop.kind === "product" && stop.product === i) diveInto(i);
    else on.product(i);
  });

  let lastHover = 0;
  function hover(t) {
    if (!hovering || press || dive || t - lastHover < 0.08) return;
    lastHover = t;
    const plate = plateAt(hovering.x, hovering.y) >= 0;
    const over = plate ? -1 : screenAt(hovering.x, hovering.y);
    let building = false;
    // from above, and in the city, the days are in sight too
    if (stop.kind === "activity" || (!street && stop.kind === "product")) {
      building = over < 0 && !plate && siteAt(hovering.x, hovering.y) < Infinity;
      if (building && !near) pick(count - 1, hovering.x, hovering.y);
      else if (over < 0 && !plate) inspect(hovering.x, hovering.y);
      else pick(-1);
    }
    lamp.covered = plate || over >= 0;
    on.over?.(over, hovering.x, hovering.y);
    panels.forEach((panel, i) => (panel.hoverTo = i === over ? knobs.hoverScale : 1));
    canvas.style.cursor = near ? "zoom-out" : building ? "zoom-in" : plate || over >= 0 ? "pointer" : stop.kind === "activity" ? "grab" : "crosshair";
  }

  /** The camera as it will stand when it has arrived. */
  const landed = new THREE.PerspectiveCamera();
  function arrival() {
    landed.fov = FOV;
    landed.aspect = camera.aspect;
    landed.zoom = 1 / reach();
    landed.position.copy(goal.position);
    landed.lookAt(goal.look);
    landed.setViewOffset(innerWidth, innerHeight, goal.shift.x / reach(), goal.shift.y / reach(), innerWidth, innerHeight);
    landed.updateMatrixWorld();
    return landed;
  }

  /** The screens over the city hang on their plates, once those know their places. */
  function hangUp() {
    const [right, up] = [side, corner];
    right.setFromMatrixColumn(camera.matrixWorld, 0);
    up.setFromMatrixColumn(camera.matrixWorld, 1);
    panels.forEach(({ place, group, hover }, i) => {
      if (place !== "map") return;
      const { label, aside } = births.marks[i];
      const size = label.scale.x / (1.12 * BOARD.w);
      const bob = calm ? 0 : Math.sin(now * 0.8 + i * 1.4) * 0.056;
      group.quaternion.copy(camera.quaternion);
      group.position.copy(label.position).addScaledVector(up, label.scale.y * 0.97 + 0.3 + (BOARD.h * size) / 2 + bob).addScaledVector(right, (aside * BOARD.w * size) / 2);
      group.scale.setScalar((BOARD.w / SCREEN.w) * size * hover);
    });
  }

  /** Over the city everything that can be read is painted from far to near: a
   * plate never lies over a screen that stands in front of it. */
  const boards = [...panels.map(({ body }, i) => ({ parts: [births.marks[i].label, ...body.children], at: births.marks[i].label })), { parts: [site.board], at: site.board }];
  let piled = false;
  function pile() {
    const over = panels.some(({ place }) => place === "map");
    if (!over && !piled) return;
    piled = over;
    for (const board of boards) board.far = board.at.position.distanceTo(camera.position);
    boards.sort((a, b) => b.far - a.far);
    boards.forEach(({ parts }, n) => parts.forEach((part) => (part.renderOrder = over ? 5 + n * 0.1 : part.isSprite ? 5 : 0)));
  }

  // ── frame loop ────────────────────────────────────────────────────────────
  const clock = new THREE.Clock(false);
  const mix = (dt, speed) => (calm ? 1 : 1 - Math.exp(-dt * speed));
  let watched = Infinity; // from then on the speed is watched

  /** A device that is too slow loses some of the picture, but never the speed. */
  function watchSpeed(raw) {
    if (now < watched || !pace.tick(raw)) return;
    resize();
    sizeSigns();
  }

  let storm = 0;
  // with nobody there the camera begins to float
  let lastTouched = 0;
  let adrift = 0;
  for (const name of ["pointermove", "pointerdown", "wheel", "keydown"]) addEventListener(name, () => (lastTouched = now), { passive: true });

  let woken = 1; // the light of the towers: they wake up when the rain reaches them
  let raining = false; // the head comes out of a rain of signs
  let came = -99; // when that rain began
  let unfolded = 0; // the head and its rings, or only the rings: 0 to 1 in the first seconds
  let shown = 1; // and how much of them is there now
  let scattered = 0; // how much of the head has fallen into the city
  let hushed = 0; // from above everything around the product steps back: 0 to 1
  let nextBurst = 4;
  let drawn = 0;
  function frame(time) {
    // twice as many frames as anybody sees only make a phone hot
    if (touch && time - drawn < 9.5) return;
    drawn = time;
    const raw = clock.getDelta();
    const dt = Math.min(raw, 0.05);
    now += dt;
    stepTweens();
    watchSpeed(raw);
    hover(now);
    if (play) playOn(dt);
    followWeek(dt);
    carryLamp(dt);
    const since = now - wave.from;
    code.uPing.value.z = since * 22;
    code.uPing.value.w = since < 5 ? wave.power * knobs.pingLight * Math.exp(-since * 1.7) : 0;
    waveLine.visible = code.uPing.value.w > 0.005;

    // parallax would fight the orbit, so it rests in the city
    const sway = calm || stop.kind === "activity" || dive ? 0 : 1;
    // while the head takes shape the camera comes closer without haste
    const k = mix(dt, 2.8 * knobs.flight * (dive ? 2.4 : raining ? lerp(0.3, 1, smoothstep(now - came, 1.6, 3.6)) : 1));
    corner.copy(goal.position);
    if (street) corner.x += pull; // the finger pushes the visitor down the street
    side.setFromMatrixColumn(camera.matrixWorld, 0);
    corner.addScaledVector(side, mouse.x * 1.6 * sway * knobs.sway);
    corner.y += mouse.y * 0.9 * sway * knobs.sway;
    adrift += ((extra.drift && !calm && !play && !dive && now - lastTouched > 10 ? 1 : 0) - adrift) * mix(dt, 0.6);
    if (stop.kind !== "activity") {
      const wide = adrift * (street ? 0.8 : stop.kind === "product" ? 5 : 2.4);
      corner.addScaledVector(side, Math.sin(now * 0.23) * wide);
      corner.y += Math.sin(now * 0.17) * wide * 0.4;
    } else if (adrift > 0.01 && !press) {
      // to and fro, so that today stays in the picture
      orbit.theta += dt * 0.055 * adrift * Math.sin((now - lastTouched) * 0.22);
      goal.position.setFromSpherical(orbit).add(goal.look);
    }
    before.copy(camera.position);
    camera.position.lerp(corner, k);
    if (street && !calm && dt > 0) {
      // the faster the flight, the wider the street
      const speed = before.distanceTo(camera.position) / dt;
      camera.fov += (FOV + Math.min(16, speed * 0.35) - camera.fov) * mix(dt, 6);
    }
    look.lerp(goal.look, k);
    shift.lerp(goal.shift, k);
    camera.lookAt(look);
    camera.zoom = 1 / reach();
    camera.setViewOffset(innerWidth, innerHeight, shift.x / reach(), shift.y / reach(), innerWidth, innerHeight);
    camera.updateMatrixWorld(); // the plates and the screens turn to where it looks now

    if (!calm) {
      gyros.forEach((ring, i) => (ring.rotation.z = now * (0.05 + i * 0.03)));
      motes.rotation.y = now * 0.008;
      if (now > nextBurst) {
        nextBurst = now + 3.4;
        if (Math.random() < knobs.glitchOften) burst(0.3 + Math.random() * 0.4);
      }
    }
    // over the city and beside the crane the head folds up, or falls into the
    // towers and rises from them when the visitor is back
    const map = !street && stop.kind === "product";
    const falls = falling();
    const gone = map || near || (falls && stop.kind === "activity");
    shown += ((gone ? 0 : 1) - shown) * mix(dt, 5);
    scattered = clamp(scattered + (gone && falls ? dt : -dt) / knobs.scatterTime, 0, 1);
    // what falls into the towers comes out on their walls as code
    code.uSoak.value = Math.sin(Math.PI * clamp((scattered - 0.3) / 0.7, 0, 1)) * 0.55;
    hub.scale.setScalar(Math.max(0.001, (raining ? 1 : unfolded) * (falls ? 1 : shown)));
    halo.scale.setScalar(Math.max(0.001, (raining ? unfolded : 1) * (falls ? shown : 1)));
    neck.visible = !(falls && scattered === 1);
    hub.position.lerp(stop.kind === "activity" && !falls ? HUB.away : street && stop.kind === "product" ? HUB.lead[stop.product] : seat(), mix(dt, street ? 3.4 : 2.4));
    if (!street) {
      if (stop.kind !== "activity") carousel.position.y = hub.position.y;
      spin += (spinTo + pull - spin) * mix(dt, press ? 14 : 4.2);
      opened += ((stop.kind === "identity" ? 1 : 0) - opened) * mix(dt, 3);
      carousel.rotation.y = spin + (calm ? 0 : opened * Math.sin(now * 0.4) * 0.07);
      // at the first stop the screens step aside, so nothing covers the head
      panels.forEach(({ group, place }, i) => {
        if (place !== "ring") return;
        const turn = spots[i].turn + opened * 0.34 * Math.sin(spots[i].turn + spin);
        group.position.set(Math.sin(turn) * HUB.radius, group.position.y, Math.cos(turn) * HUB.radius);
        group.rotation.y = turn;
      });
    }
    const age = now - came;
    const signs = signed();
    face.update({ dt, camera, glitch, pixels, scattered, signs, asleep: age < 2.4, size: signs ? knobs.symHead : knobs.headSize });
    if (symbols) symbols.group.visible = signs && neck.visible && hub.scale.x > 0.01;
    if (symbols?.group.visible) {
      if (hovering && !press && stop.kind === "identity") aim(hovering.x, hovering.y);
      symbols.update({ renderer, camera, face, dt, clock: now, birth: age, scattered, ray: hovering && !press && stop.kind === "identity" ? ray.ray : null });
    }

    panels.forEach((panel, i) => {
      const facing = Math.cos(i * STEP + spin); // 1 in front, -1 behind the globe
      const ahead = spots[i].at.x - camera.position.x;
      const own = stop.kind === "product" && stop.product === i;
      const seen = panel.place === "map" ? 1 : street ? (stop.kind === "identity" ? 0 : own ? smoothstep(ahead, 1, 4) : 0.6 * smoothstep(ahead, 4, 9)) : own ? 1 : 0.1 + 0.9 * smoothstep(facing, -0.3, 0.75);
      const light = clamp(panel.power, 0, 1) * seen;
      // a glitch of the tube shakes the screens too
      const still = calm ? 0 : Math.min(0.35, glitch * 0.3);
      panel.noise.value = Math.max(still, panel.noise.value * Math.exp(-dt * 2.6));
      panel.glass.opacity = light * panel.flicker * knobs.glass;
      if (panel.glass.map) panel.glass.color.setScalar(knobs.glassLight);
      panel.shots.opacity = panel.glass.opacity;
      panel.shots.color.copy(panel.glass.color);
      // the corners leave even after the picture is gone
      const held = Math.min(1, panel.lock * 1.6);
      panel.frame.opacity = seen * knobs.frame * panel.lock * Math.min(1, panel.power * 4);
      panel.tick.opacity = seen * held * knobs.frame * (stop.kind === "activity" ? clamp(panel.power, 0, 1) : 1);
      panel.frame.move.uDraw.value = panel.lock;
      // and step back a little for a screen that grows under the cursor
      panel.tick.move.uFly.value = (1 - panel.lock) * knobs.corners + (panel.hover - 1) * 2.4;
      panel.group.visible = panel.power > 0.002 || panel.tick.opacity > 0.01;
      // what cannot be seen is not drawn: there are twenty such parts, and as many in the wet street
      const [, , frame, tick] = panel.body.children;
      panel.screen.visible = panel.glass.opacity > 0.002;
      panel.front.visible = panel.screen.visible && panel.leaf.maps.length > 0;
      frame.visible = panel.frame.opacity > 0.002;
      tick.visible = panel.tick.opacity > 0.002;
      panel.hover += (panel.hoverTo - panel.hover) * mix(dt, 9);
      for (const block of panel.blocks) block.value = Math.max(1, Math.round(knobs.openFrom ** (panel.open - 1)));
      turnPages(panel, i, own, dt);
      panel.screen.scale.y = Math.max(0.001, panel.power);
      // the screenshots leave the poster, and the screen looks at the cursor
      panel.deep += ((extra.depth && !calm ? (own ? 1 : 0.7) : 0) - panel.deep) * mix(dt, 3);
      panel.front.position.z = panel.deep * knobs.depthSize * clamp(panel.power, 0, 1);
      panel.front.scale.set(1 - panel.deep * 0.02, panel.screen.scale.y * (1 - panel.deep * 0.02), 1);
      const lean = own ? panel.deep * knobs.turn * (street ? 0.6 : 1) : 0;
      panel.body.rotation.y += (mouse.x * 0.16 * lean - panel.body.rotation.y) * mix(dt, 5);
      panel.body.rotation.x += (-mouse.y * 0.1 * lean - panel.body.rotation.x) * mix(dt, 5);
      const bob = calm ? 0 : Math.sin(now * 0.8 + i * 1.4) * 0.14;
      if (panel.place === "sky") {
        panel.group.position.lerpVectors(births.marks[i].roof, skySpot(i), panel.rise).addScaledVector(SKY.up, bob * 2);
        panel.group.scale.setScalar(knobs.aboveSize * lerp(0.04, 1, panel.rise) * panel.hover);
      } else if (panel.place !== "map") {
        panel.group.scale.set(panel.hover, panel.hover, 1);
        panel.group.position.y = panel.base + bob;
      }
      if (panel.mirror) {
        panel.mirror.visible = panel.group.visible;
        panel.mirror.position.copy(panel.group.position).multiply(FLIP);
        panel.mirror.scale.copy(panel.group.scale).multiply(FLIP);
        panel.mirror.children.forEach((twin, n) => {
          const part = panel.body.children[n];
          twin.position.copy(part.position);
          twin.scale.copy(part.scale);
          twin.visible = part.visible;
        });
      }
    });

    // The closer the camera is to the city, the more of the picture its bright
    // faces take; easing the glow with distance keeps the edges readable.
    if (city) {
      const nearness = clamp(mapLinear(camera.position.distanceTo(city.mesh.position), 12, 40, 0, 1), 0, 1);
      const pulse = calm ? 0.9 : 0.9 + Math.sin(now * 1.6) * knobs.breath;
      for (const material of city.skins) {
        material.emissiveIntensity = knobs.houses * pulse * woken * (1 - 0.45 * nearly) * (street ? (stop.kind === "identity" ? 0.8 : 0.55) : 0.45 + 0.55 * nearness);
        material.opacity = knobs.solid;
        if (material.transparent === knobs.solid < 1) continue;
        material.transparent = knobs.solid < 1;
        material.needsUpdate = true;
      }
      city.mirror.visible = knobs.mirror > 0;
      city.deep.value = knobs.mirrorDeep;
      if (city.calendar) {
        const to = stop.kind === "activity" || map ? knobs.months : 0;
        const { material } = city.calendar;
        material.opacity += (to - material.opacity) * mix(dt, 3);
      }
      // the light of the year starts with the day of the product
      if (map && extra.runner && run.shown > 0.05) code.uBorn.value = run.x;
      else if (map) code.uBorn.value += (births.marks[stop.product].roof.x - code.uBorn.value) * mix(dt, 3.5);
      code.uBefore.value += ((map ? knobs.before : 0) - code.uBefore.value) * mix(dt, 4);
      bloom.strength = knobs.bloom * (street ? (stop.kind === "product" ? 0.8 : 1) : 0.45 + 0.55 * nearness);
      city.edges.material.opacity = knobs.edges * (street ? 0.45 : 1) * (city.edged ?? 0);
      if (city.grown === 1 && city.tall !== knobs.tall) {
        city.tall = knobs.tall;
        raiseCity(1);
        markBirths();
        if (stop.kind === "product") lay(stop.product);
      }
      // the wave runs from the oldest week to today, then the city rests
      const half = (CITY.weeks * CITY.step) / 2;
      code.uWave.value = calm || city.grown !== 1 ? -999 : -half + ((now % knobs.waveEvery) / 5) * (half * 2 + 12);
      code.uWaveLight.value = knobs.wave;
      code.uGlyphLight.value = knobs.glyphs;
      // the city plays for the product in front, and the tower its light comes from stands still
      const live = extra.acts && !calm && !play && city.grown === 1 && stop.kind === "product";
      const playing = city.grown === 1 && !play && acts.update({ dt, heights: own, fixed: stop.kind === "product" ? births.marks[stop.product].tower : -1, power: knobs.actPower, every: knobs.actEvery, live });
      if (playing) {
        stand((i) => acts.height[i]);
        for (let i = 0; i < count; i++) city.act.setXY(i, acts.light[i], acts.heat[i]);
        city.act.needsUpdate = true;
      }
      births.update({
        mix: mix(dt, 4), stop, camera, hidden: guest, bare: near,
        boards: hanging() ? (at) => BOARD.w * boardSize(at) : null,
        target: arrival(),
        ready: calm || now - arranged > 0.25,
        busy: (i) => panels[i].place === "map" && panels[i].group.visible,
        bounds: {
          left: widthOf(free.left + 5), right: widthOf(free.left + free.width - 5),
          bottom: heightOf(free.top + free.height - 5), top: heightOf(free.top + 5),
        },
        roofs: playing ? acts.height : null,
        until: lastDay(),
      });
      buildToday(dt);
      const dated = map && extra.runner && run.time;
      run.moving += (((dated || play || pointed !== null) && run.going ? 1 : 0) - run.moving) * mix(dt, run.going ? 14 : 4);
      run.shown += ((dated ? 1 : 0) - run.shown) * mix(dt, 7);
      runner?.set({ ...run, camera });
      const { value: front } = code.uRun;
      front.set(run.x, run.moving * 1.2, front.z + ((play ? 0.85 : 0) - front.z) * mix(dt, 4));
    }
    hangUp();
    pile();
    const ease = (speed) => mix(dt, speed);
    plate.update({ state: on.plate?.(ease, glitch) ?? null, dt, to: pointOut(), mix: ease, pixels });
    if (!calm) code.uFlow.value = (now * 0.22) % 400;

    if (!calm) clockwork.value = now % 600;
    wetness.value = knobs.mirror;
    if (!street) ground.material.opacity = 1 - knobs.mirror;
    scene.fog.density = knobs.fog;
    key.intensity = knobs.lamp;
    rim.intensity = knobs.warm;
    grid.material.opacity = knobs.grid * lit;
    motes.material.opacity = knobs.motes * lit;
    hushed += ((map && extra.calmer ? 1 : 0) - hushed) * mix(dt, 3);
    rainLight.value = (knobs.rain * (1 - hushed) + storm) * lit * (street ? 2 : 1);
    farLight.value = knobs.farLight * lit * lerp(1, knobs.farAbove, hushed);
    far.visible = extra.far && farLight.value > 0;
    picture.tail = knobs.glowTail;
    picture.power = knobs.glowPower;
    moteSize.value = (extra.phosphor && !calm && pace.trace ? 2.5 : 9) * pixels;
    glass.uCrisp.value = extra.crisp ? knobs.crispness : 0;
    glass.uGlass.value = extra.glass ? knobs.glassShine : 0;
    glass.uMouse.value.lerp(mouse, mix(dt, 3));
    rings.forEach(([material, opacity]) => (material.opacity = Math.min(1, opacity * knobs.rings)));
    statics.uRest.value = knobs.glassNoise;
    statics.uBurst.value = knobs.glassBurst;
    bloom.radius = knobs.bloomSize;
    bloom.threshold = knobs.bloomFrom;
    tuneTube(glass);

    glitch = Math.max(0, glitch - dt * 2.2);
    glass.uTime.value = now % 600; // big numbers break the noise on phones
    glass.uGlitch.value = glitch;
    paint(dt);
  }

  /** The dive: called once. Resolves when the first frames are drawn: the slowest ones stay behind the boot screen. */
  async function start(first) {
    begun = true;
    hide();
    clock.start();
    stop = first;
    reframe();
    renderer.setAnimationLoop(frame);
    burst(1);
    tween({
      delay: 0.1,
      dur: 1.4,
      update: (e) => (lit = e),
    });
    raining = signed() && extra.birth && !calm && first.kind === "identity";
    hub.position.copy(seat());
    if (raining) {
      came = now;
      woken = 0;
      tween({ delay: 1.3, dur: 1.2, ease: (k) => k, update: (e) => (woken = e) });
      // near enough to read the signs
      camera.position.copy(goal.position).sub(goal.look).multiplyScalar(1.22).add(goal.look).add(v(0, street ? 0 : 2.4, 0));
      look.copy(goal.look);
      shift.copy(goal.shift);
    }
    tween({ delay: raining ? 1.5 : 0.4, dur: 1.1, ease: easeOutBack, update: (e) => (unfolded = e) });
    if (first.kind === "product") {
      spin = spinTo = -first.product * STEP;
    }
    // who comes to a product or to the city by a link has not seen the head yet
    if (!street && first.kind !== "identity") scattered = 1;
    panels.forEach((panel, i) => {
      if (first.kind === "product" && first.product === i) return present(panel, 0.6);
      if (first.kind === "identity" || (street && first.kind === "product")) power(panel, true, 0.9 + i * 0.28);
      if (first.kind !== "identity") panel.lock = 0;
      if (hanging()) toMap(panel, i, 0.4);
    });
    tween({ delay: raining ? 1.9 : 1.3, dur: 0.01, update: () => {}, done: growCity });
    tween({ delay: raining ? 3.4 : 2.5, dur: 0.01, update: () => {}, done: on.faced });
    tween({ delay: 5, dur: 0.01, update: () => {}, done: () => stop.kind !== "product" && nextShots(0) });
    watched = now + 2;
    for (let i = 0; i < 6; i++) await painted();
  }

  return {
    /** The phone is tilted: from -1 to 1 on both axes. */
    tilt: (x, y) => mouse.set(x, y),
    start,
    go,
    setDays,
    /** The year is built once more; `on.replay` tells how far it is. */
    replay,
    get playing() {
      return Boolean(play);
    },
    stopReplay,
    /** The visitor holds the date of the replay, and lets it go. True while it is held. */
    hold(on) {
      if (play) play.held = on;
      return Boolean(play?.held);
    },
    get held() {
      return Boolean(play?.held);
    },
    /** Winds the replay to a part of the year, 0 to 1. */
    seek(part) {
      if (play) play.part = clamp(mapLinear(part * count, -4, count + 9, 0, 1), 0, 1);
    },
    week,
    /** One day lights up without a cursor; -1 clears. */
    spot(i) {
      if (city?.grown !== 1 || play) return;
      if (i < 0) return pick(-1);
      corner.set(towerX(i), own(i), CITY.z + towerZ(i % CITY.days)).project(camera);
      const [x, y] = unbend((corner.x / 2) * reach(), (corner.y / 2) * reach());
      if (picked !== i) ping(towerX(i), CITY.z + towerZ(i % CITY.days), 0.8);
      pick(i, (x + 0.5) * innerWidth, (0.5 - y) * innerHeight);
    },
    /** Resolves when the towers stand. */
    grown,
    /** The city of another year, or the author's again. */
    become,
    /** What the board of the building site says: { title, count, text }; null if the last day is not today. */
    today(text) {
      live = Boolean(text);
      if (text) site.write(text);
      if (stop.kind === "activity") reframe();
    },
    /** The camera at the building site: true, false. */
    comeUp,
    get near() {
      return near;
    },
    /** Some improvement was switched: what stands elsewhere now goes there. */
    refit() {
      if (stop.kind === "activity" && !play && panels.some(({ place }) => place === "map") !== hanging()) go(stop);
      else reframe();
      if (stop.kind !== "product" || city?.grown !== 1) return;
      route(stop.product);
      births.head = 1;
    },
    act: () => acts.again(),
    /** The screen in front shows its next screenshots, or takes the visitor in and gives them back. */
    turnPage: () => stop.kind === "product" && (panels[stop.product].leaf.at = now),
    dive: () => stop.kind === "product" && diveInto(stop.product, false),
    burst,
    /** Half a minute nobody touched anything. */
    drift: () => (lastTouched = -99),
    /** It pours code for a while. */
    storm() {
      tween({ dur: 9, ease: (k) => k, update: (e) => (storm = Math.sin(Math.PI * Math.min(1, e * 1.4)) * 1.6 * (e < 0.72 ? 1 : 0)) });
      burst(1);
    },
    /** A wave from a point of the ground; without one, from the middle of the city. */
    ping: (x = 0, z = CITY.z) => ping(x, z),
    /** How much bigger the head is than the layout asks for. */
    get headSize() {
      return signed() ? knobs.symHead : 1;
    },
    /** Where a point of the head, in centimetres of the drawing, is on the screen. */
    headAt(x, y, z) {
      face.head.updateWorldMatrix(true, false);
      corner.set(x, y, z).applyMatrix4(face.head.matrixWorld).project(camera);
      const [cx, cy] = unbend((corner.x / 2) * reach(), (corner.y / 2) * reach());
      return { x: (cx + 0.5) * innerWidth, y: (0.5 - cy) * innerHeight };
    },
    loadScreens,
    /** Resolves when the head has come, or will not. */
    modelled,
    warmUp,
    reframe,
    resize() {
      resize();
      reframe();
    },
  };
}
