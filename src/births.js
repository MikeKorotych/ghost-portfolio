// The day each product began. A pillar of light stands on the tower of the first
// commit; in the city it carries the name and the date, and when a screen comes
// into focus the light runs from that tower to the screen and switches it on.
import * as THREE from "three";
import { fitBoard } from "./plan.js";
import { look } from "./look.js";

const PLATE = 2.3; // height of a plate over the city, about
const MAST = 4.6; // from a roof to the plate, while a screen hangs over it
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
    return { beam, ripple, label, wide, lone, uLight, roof: new THREE.Vector3(), tower: -1, side: 0, aside: 0, low: 0, rise: 0, offset: new THREE.Vector3() };
  });

  const point = new THREE.Vector3();
  const row = new THREE.Vector3(); // from above the plates stand on one line of the picture: the one through here
  const lens = new THREE.Matrix4();

  /** How far over a roof the picture shows the height `line`, from -1 to 1. */
  const upTo = (line, { x, y, z }) => {
    const e = lens.elements;
    return (line * (e[3] * x + e[7] * y + e[11] * z + e[15]) - (e[1] * x + e[5] * y + e[9] * z + e[13])) / (e[5] - line * e[7]);
  };

  const vertical = new THREE.Vector3(0, 1, 0);
  const across = new THREE.Vector3();
  const up = new THREE.Vector3();
  const packed = [];
  const gap = 0.07; // in widths of a label texture

  // Slide in the plane of the camera, so the apparent size stays the same.
  // The beam still starts on the real day, even when two beams start there.
  function arrange(camera, boards, map, bounds, mix) {
    across.setFromMatrixColumn(camera.matrixWorld, 0);
    up.setFromMatrixColumn(camera.matrixWorld, 1);
    const projection = camera.projectionMatrix.elements;
    packed.length = 0;
    let right = bounds.right;
    // All the visible plates must fit in one row in the product view.
    let units = map ? marks.reduce((sum, m) => sum + (m.label.visible ? m.wide + gap : 0), 0) : 0;
    const scale = map ? Math.min(0.13, (right - bounds.left) / (Math.max(1, units) * projection[0])) : camera.aspect > 1 ? 0.17 : 0.24;
    for (let i = marks.length - 1; i >= 0; i--) {
      const mark = marks[i];
      const { label, offset, beam } = mark;
      const at = point.copy(label.position).applyMatrix4(camera.matrixWorldInverse);
      const depth = -at.z;
      const size = boards ? boards(label.position) * 1.12 : Math.max(0, depth) * scale;
      label.scale.set(size, (size * 150) / 512, 1);
      if (depth <= camera.near || !label.visible) {
        offset.setScalar(0);
        beam.scale.y = mark.rise * 1.15;
        beam.quaternion.identity();
        continue;
      }
      at.applyMatrix4(camera.projectionMatrix);
      const px = projection[0] / depth, py = projection[5] / depth;
      const width = label.scale.x / 1.12;
      const x = at.x + (boards ? mark.aside * width * px / 2 : 0);
      const y = at.y;
      const w = (boards ? width * 1.3 : label.scale.x * (mark.wide + gap)) * px;
      const h = (boards ? width * 1.04 : label.scale.y * 1.15) * py;
      const board = { x, y, w, h };
      if (map) {
        // Read the dates from left to right, keeping the newest at its tower.
        units -= mark.wide + gap;
        const left = bounds.left + units * scale * projection[0];
        board.x = THREE.MathUtils.clamp(x, left + w / 2, right - w / 2);
        right = board.x - w / 2;
      } else {
        fitBoard(board, packed, bounds);
        packed.push(board);
      }
      point.copy(across).multiplyScalar((board.x - x) / px).addScaledVector(up, (board.y - y) / py);
      offset.lerp(point, mix);
      label.position.add(offset);
      point.subVectors(label.position, beam.position);
      beam.scale.y = point.length() * 1.15;
      beam.quaternion.setFromUnitVectors(vertical, point.normalize());
    }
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
     * bare: a faint light and no plates; bounds: room between the navigation, head and card;
     * boards: how wide the screen is that hangs over a plate; roofs: the towers are moving, that high they are */
    update({ mix, stop, camera, boards, hidden, bare, bounds, roofs, until = Infinity }) {
      const city = stop.kind === "activity";
      const map = !street && stop.kind === "product"; // the city from above, with a product in front
      lens.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      const line = map ? point.copy(row).applyMatrix4(lens).y : 0;
      // whichever way the visitor turns the city, two neighbours hang away from each other
      const turned = Math.min(1, Math.max(-1, camera.matrixWorld.elements[0] * 4));

      marks.forEach((mark, i) => {
        const own = stop.kind === "product" && stop.product === i;
        const come = mark.tower <= until && !hidden;
        const placed = mark.low > 0;
        if (placed) {
          mark.rise += ((boards ? MAST : map ? Math.max(1.5, upTo(line, mark.roof)) : mark.low) - mark.rise) * mix;
          mark.aside += ((boards ? mark.side * turned : 0) - mark.aside) * mix;
          mark.label.position.copy(mark.roof).y += mark.rise;
          mark.beam.position.y = roofs && mark.tower >= 0 ? roofs[mark.tower] : mark.roof.y;
        }
        mark.lone.visible = placed && mark.tower < 0 && !hidden;
        const to = !come ? 0 : look.beams * (city ? (bare ? 0.25 : 0.8) : own ? 1 : map ? 0.55 : stop.kind === "product" ? 0.12 : 0.3);
        mark.uLight.value += (to - mark.uLight.value) * mix;
        mark.beam.visible = mark.ripple.visible = mark.uLight.value > 0.002;
        const { label } = mark;
        const seen = come && !bare && (city || (map && !own)) ? 1 : 0;
        label.material.opacity += (seen - label.material.opacity) * mix;
        label.visible = label.material.opacity > 0.02;
        label.center.x = 0.5 - mark.aside * mark.wide / 2;
      });
      arrange(camera, boards, map, bounds, mix);
      run.uLight.value += ((stop.kind === "product" ? look.cable : 0) - run.uLight.value) * mix;
    },
  };
}
