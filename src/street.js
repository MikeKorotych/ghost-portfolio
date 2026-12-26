// The road of the phone: the months lie on it, so the flight reads as a year.
import * as THREE from "three";

/** The year written on the ground in front of the city: a mark and a name where
 * every month begins. */
export function drawCalendar({ days, step, months, font, z }) {
  const dense = 100; // pixels for a unit of the scene
  const wide = (days.length / 7) * step;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(wide * dense);
  canvas.height = 150;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.font = `96px ${font}`;
  ctx.textBaseline = "middle";
  days.forEach(({ date }, i) => {
    if (!date.endsWith("-01")) return;
    const x = Math.floor(i / 7) * step * dense;
    ctx.fillRect(x, 0, 5, 150);
    if (x + 200 < canvas.width) ctx.fillText(months[Number(date.slice(5, 7)) - 1].toUpperCase(), x + 24, 92, 230);
  });
  const map = new THREE.CanvasTexture(canvas);
  map.anisotropy = 8;
  const calendar = new THREE.Mesh(
    new THREE.PlaneGeometry(wide, 1.5).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: "#00c97e", map, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  calendar.position.set(0, 0.03, z);
  calendar.renderOrder = -2;
  return calendar;
}

/** The road: a glowing curb on both sides, dashes, and the name of every month
 * lying where its first day stands. One mesh, one texture. */
export function drawRoad({ days, towerX, months, font, width }) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 13 * 128; // a row for each month, the last one is solid for the lines
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.font = `104px ${font}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  months.forEach((name, i) => ctx.fillText(name.toUpperCase(), 256, i * 128 + 68, 500));
  ctx.fillRect(0, 12 * 128, 512, 128);
  const map = new THREE.CanvasTexture(canvas);
  map.anisotropy = 4;

  const position = [];
  const uv = [];
  const color = [];
  const index = [];
  // the reader looks along +x, so the top of a letter points to +x and its right side to +z
  const lay = (x, z, long, wide, row, light) => {
    const n = position.length / 3;
    const [v1, v2] = row === 12 ? [0.03, 0.04] : [1 - (row + 1) / 13, 1 - row / 13];
    position.push(x, 0.03, z - wide / 2, x, 0.03, z + wide / 2, x + long, 0.03, z + wide / 2, x + long, 0.03, z - wide / 2);
    uv.push(0, v1, 1, v1, 1, v2, 0, v2);
    for (let i = 0; i < 4; i++) color.push(0, light, light * 0.62);
    index.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  const from = towerX(0) - 26;
  const to = towerX(days.length - 1) + 4;
  for (const z of [-width / 2, width / 2]) lay(from, z, to - from, 0.07, 12, 0.9);
  const names = [];
  days.forEach(({ date }, i) => date.endsWith("-01") && names.push([towerX(i), Number(date.slice(5, 7)) - 1]));
  for (let x = from; x < to; x += 2.4) if (!names.some(([at]) => x + 1.4 > at - 0.6 && x < at + 3)) lay(x, 0, 1.1, 0.07, 12, 0.5);
  names.forEach(([x, month]) => lay(x, 0, 2.4, 3.6, month, 1));

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(color, 3));
  geometry.setIndex(index);
  const road = new THREE.Mesh(
    geometry,
    new THREE.MeshBasicMaterial({ map, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.AdditiveBlending }),
  );
  road.frustumCulled = false;
  road.renderOrder = -2;
  return road;
}
