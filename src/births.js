// The day each product began. A pillar of light stands on the tower of the first
// commit; in the city it carries the name and the date, and when a screen comes
// into focus the light runs from that tower to the screen and switches it on.
import * as THREE from "three";
import { look } from "./look.js";

const PLATE = 2.3; // height of a plate over the city, about
const MAST = 4.6; // from a roof to the plate, while a screen hangs over it
const HIGHEST = 16; // that far a screen climbs up its mast to be seen over a nearer one
const CLOSE = 8; // two screens nearer than this hang on different sides of their masts, like flags

const GREEN = new THREE.Color("#00ff9f");
const HOT = new THREE.Color("#c9ffe9");

const light = (uniforms, fragmentShader) =>
  new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 vUv; uniform float uClock, uLight; uniform vec3 uGreen, uHot; ${fragmentShader}`,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    blending: THREE.AdditiveBlending,
  });

/** Name and date on a plate with a cut corner. */
function plate(name, date, font) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 150;
  const ctx = canvas.getContext("2d");
  ctx.font = `52px ${font}`;
  const wide = Math.min(500, Math.max(ctx.measureText(name.toUpperCase()).width, 250) + 48);
  const x = (512 - wide) / 2;
  ctx.beginPath();
  ctx.moveTo(x, 4);
  ctx.lineTo(x + wide, 4);
  ctx.lineTo(x + wide, 118);
  ctx.lineTo(x + wide - 26, 144);
  ctx.lineTo(x, 144);
  ctx.closePath();
  ctx.fillStyle = "rgba(3, 15, 12, 0.97)";
  ctx.fill();
  ctx.strokeStyle = "#00c97e";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#dcf1e8";
  ctx.fillText(name.toUpperCase(), 256, 50, 470);
  ctx.font = `38px ${font}`;
  ctx.fillStyle = "#00e08c";
  ctx.fillText(date, 256, 108);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, wide: wide / 512 };
}

/**
 * @param products  [{ name, born }]
 * @param clock     uniform with the seconds
 * @param street    the towers are houses along a road
 */
export function createBirths({ products, font, clock, street, calm }) {
  const group = new THREE.Group();
  group.visible = false;
  const common = { uClock: clock, uGreen: { value: GREEN }, uHot: { value: HOT } };
  const width = street ? 0.34 : 0.13;
  const pillar = new THREE.CylinderGeometry(width * 0.5, width, 1, 12, 1, true).translate(0, 0.5, 0);
  const disc = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

  const marks = products.map(({ name, born }, i) => {
    const uLight = { value: 0 };
    const beam = new THREE.Mesh(
      pillar,
      light({ ...common, uLight }, `
        void main() {
          float up = 1.0 - vUv.y;
          float packets = smoothstep(0.9, 1.0, fract(vUv.y * 3.0 - uClock * 0.7));
          gl_FragColor = vec4(mix(uGreen, uHot, up * up * 0.6) * (up * up * 0.6 + packets * up * 0.6) * uLight, 1.0);
        }`),
    );
    // rings that spread from the foot, like from a drop of rain
    const ripple = new THREE.Mesh(
      disc,
      light({ ...common, uLight }, `
        void main() {
          float r = length(vUv - 0.5) * 2.0;
          float t = fract(uClock * 0.45 + ${(i * 0.21).toFixed(2)});
          gl_FragColor = vec4(uGreen * smoothstep(0.07, 0.0, abs(r - t)) * (1.0 - t) * uLight * 1.4, 1.0);
        }`),
    );
    ripple.scale.setScalar(street ? 9 : 5);
    const { map, wide } = plate(name, born.split("-").reverse().join("."), font);
    const label = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false }));
    label.center.set(0.5, 0);
    label.renderOrder = 5;
    label.userData.index = i;
    // the oldest product is older than the city: its day stands alone before the first week
    const lone = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: "#04251a" }));
    lone.add(new THREE.LineSegments(new THREE.EdgesGeometry(lone.geometry), new THREE.LineBasicMaterial({ color: GREEN })));
    lone.visible = false;
    group.add(beam, ripple, label, lone);
    return { beam, ripple, label, wide, lone, uLight, roof: new THREE.Vector3(), tower: -1, side: 0, aside: 0, low: 0, rise: 0, climb: 0 };
  });

  const point = new THREE.Vector3();
  const row = new THREE.Vector3(); // from above the plates stand on one line of the picture: the one through here
  const lens = new THREE.Matrix4();

  /** How far over a roof the picture shows the height `line`, from -1 to 1. */
  const upTo = (line, { x, y, z }) => {
    const e = lens.elements;
    return (line * (e[3] * x + e[7] * y + e[11] * z + e[15]) - (e[1] * x + e[5] * y + e[9] * z + e[13])) / (e[5] - line * e[7]);
  };

  // the screens over the city, from the nearest one to the farthest
  const queue = marks.map((mark) => ({ mark, far: 0, x: 0, y: 0, half: 0, high: 0, top: 0, up: 0 }));

  /** A screen that would stand behind a nearer one climbs up its mast, until both can be read. */
  function climb(boards, camera, turned) {
    const e = lens.elements;
    for (const board of queue) {
      const { mark } = board;
      point.copy(mark.roof);
      point.y += MAST;
      const wide = boards(point);
      const w = e[3] * point.x + e[7] * point.y + e[11] * point.z + e[15];
      board.far = w;
      const [across, up] = [camera.projectionMatrix.elements[0] / w, camera.projectionMatrix.elements[5] / w];
      board.half = wide * 0.55 * across;
      board.x = (e[0] * point.x + e[4] * point.y + e[8] * point.z + e[12]) / w + (mark.side * turned * wide * across) / 2;
      board.y = (e[1] * point.x + e[5] * point.y + e[9] * point.z + e[13]) / w;
      board.high = wide * 0.92 * up; // the plate and the screen on it
      board.up = e[5] / w; // what one step up the mast is in the picture
    }
    queue.sort((a, b) => a.far - b.far);
    queue.forEach((board, n) => {
      const { mark } = board;
      const air = mark.climb > 0 ? 0.03 : 0.01; // who is up there does not come down at the first chance
      let y = board.y;
      for (let again = true, i = 0; again && i < queue.length; i++) {
        again = false;
        for (const other of queue.slice(0, n)) {
          if (Math.abs(other.x - board.x) > other.half + board.half + air || y > other.top || y + board.high < other.top - other.high - 0.02) continue;
          y = other.top + 0.02;
          again = true;
        }
      }
      const climb = (y - board.y) / board.up;
      // not out of the picture, and not where it is seen from right above
      mark.climb = climb > 0 && climb < HIGHEST && y + board.high < 0.98 ? climb : 0;
      board.top = board.y + mark.climb * board.up + board.high;
    });
  }

  // the light that runs from the tower to the screen
  const run = { uHead: { value: 0 }, uLight: { value: 0 } };
  const cable = new THREE.Mesh(
    new THREE.BufferGeometry(),
    light({ ...common, ...run }, `
      uniform float uHead;
      void main() {
        if (vUv.x > uHead) discard;
        float head = exp(-(uHead - vUv.x) * 14.0) * step(uHead, 0.999);
        float packets = pow(fract(vUv.x * 5.0 - uClock * 0.9), 10.0);
        gl_FragColor = vec4((uGreen * (0.3 + packets * 1.1) + uHot * head * 2.2) * uLight, 1.0);
      }`),
  );
  cable.frustumCulled = false;
  cable.visible = false;
  group.add(cable);

  return {
    group,
    marks,

    /** Puts every mark on its day. */
    place({ days, heights, towerX, towerZ, cell, step, z }) {
      products.forEach(({ born }, i) => {
        const mark = marks[i];
        mark.tower = days.findIndex((day) => day.date === born);
        const early = mark.tower < 0;
        const x = early ? towerX(0) - 4 * step : towerX(mark.tower);
        const at = z + towerZ(early ? 3 : mark.tower % 7);
        const h = early ? 1.6 : heights[mark.tower];
        mark.roof.set(x, h, at);
        mark.beam.position.copy(mark.roof);
        mark.ripple.position.set(x, 0.05, at);
        mark.lone.visible = early;
        mark.lone.position.set(x, 0, at);
        mark.lone.scale.set(cell, h, cell);
        mark.low = (street ? 9 : 4.6) + (i % 2) * (street ? 4 : 2.6);
        mark.rise = mark.low;
        mark.beam.scale.y = mark.low * 1.15;
        mark.label.position.set(x, h + mark.low, at);
      });
      marks.forEach((mark, i) => {
        const near = (other) => other && Math.abs(other.roof.x - mark.roof.x) < CLOSE;
        mark.side = near(marks[i - 1]) && marks[i - 1].side < 0 ? 1 : near(marks[i + 1]) ? -1 : 0;
      });
      // who hangs to the left takes the room of the one before, so that one moves too
      for (let i = marks.length - 2; i >= 0; i--) if (!marks[i].side && marks[i + 1].side < 0 && marks[i + 1].roof.x - marks[i].roof.x < CLOSE * 1.65) marks[i].side = -1;
      row.set(0, 2.7, z + towerZ(0) - cell / 2); // over the far edge of the city, clear of the screen behind it
      group.visible = true;
    },
    /** Where a plate ends when a screen hangs over it. */
    high: (i) => marks[i].roof.y + MAST + PLATE,

    /** The light sets off to `to`, a point under the screen, and comes in from `before`. */
    lay(i, { to, before, thick, leave }) {
      const { roof } = marks[i];
      const curve = new THREE.CubicBezierCurve3(roof.clone(), leave ?? roof.clone().lerp(to, 0.25).setY(Math.max(roof.y, to.y) + (street ? 1.5 : 0.5)), before, to);
      cable.geometry.dispose();
      cable.geometry = new THREE.TubeGeometry(curve, 70, thick, 6);
      cable.visible = true;
      run.uHead.value = calm ? 1 : 0;
    },
    set head(k) {
      run.uHead.value = k;
    },

    /** `until` is the last day that has come: later ones are not lit yet.
     * bare: a faint light and no plates; ceiling: what is higher in the picture, from -1 to 1, is under the name
     * of the author; boards: how wide the screen is that hangs over a plate; roofs: the towers are moving, that high they are */
    update({ mix, stop, camera, boards, hidden, bare, ceiling = 9, roofs, until = Infinity }) {
      const city = stop.kind === "activity";
      const map = !street && stop.kind === "product"; // the city from above, with a product in front
      lens.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      const line = map ? point.copy(row).applyMatrix4(lens).y : 0;
      // whichever way the visitor turns the city, two neighbours hang away from each other
      const turned = Math.min(1, Math.max(-1, camera.matrixWorld.elements[0] * 4));
      if (boards) climb(boards, camera, turned);
      marks.forEach((mark, i) => {
        const own = stop.kind === "product" && stop.product === i;
        const come = mark.tower <= until && !hidden;
        const placed = mark.low > 0;
        if (placed) {
          mark.rise += ((boards ? MAST + mark.climb : map ? Math.max(1.5, upTo(line, mark.roof)) : mark.low) - mark.rise) * mix;
          mark.aside += ((boards ? mark.side * turned : 0) - mark.aside) * mix;
          mark.beam.scale.y = mark.rise * 1.15;
          mark.label.position.y = mark.roof.y + mark.rise;
          mark.beam.position.y = roofs && mark.tower >= 0 ? roofs[mark.tower] : mark.roof.y;
        }
        mark.lone.visible = placed && mark.tower < 0 && !hidden;
        const to = !come ? 0 : look.beams * (city ? (bare ? 0.25 : 0.8) : own ? 1 : map ? 0.55 : stop.kind === "product" ? 0.12 : 0.3);
        mark.uLight.value += (to - mark.uLight.value) * mix;
        mark.beam.visible = mark.ripple.visible = mark.uLight.value > 0.002;
        const { label } = mark;
        const under = point.copy(label.position).project(camera).y < ceiling + (label.visible ? 0.03 : 0);
        const seen = come && !bare && under && (city || (map && !own)) ? 1 : 0;
        label.material.opacity += (seen - label.material.opacity) * mix;
        label.visible = label.material.opacity > 0.02;
        // the same size near and far, or the oldest could not be read
        const size = boards ? boards(label.position) * 1.12 : camera.position.distanceTo(label.position) * (map ? 0.13 : camera.aspect > 1 ? 0.17 : 0.24);
        label.scale.set(size, (size * 150) / 512, 1);
        // from above two plates of the same weeks step aside from each other
        const near = (other) => other && Math.abs(other.roof.x - mark.roof.x) < size;
        const aside = !map ? 0.5 - (mark.aside * mark.wide) / 2 : near(marks[i + 1]) ? 0.95 : near(marks[i - 1]) ? 0.35 : 0.5;
        label.center.x += (aside - label.center.x) * mix;
      });
      run.uLight.value += ((stop.kind === "product" ? look.cable : 0) - run.uLight.value) * mix;
    },
  };
}
