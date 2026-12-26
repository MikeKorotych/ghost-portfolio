// The product screens, drawn in the browser from the names and screenshots in
// content/, so a new screenshot needs no new picture of the whole screen.
import * as THREE from "three";

const image = (src) =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`No picture at ${src}`));
    img.src = src;
  });

/** A screenshot, unpacked away from the main thread. */
async function screenshot(src) {
  const res = await fetch(src);
  if (!res.ok) throw new Error(`No picture at ${src}`);
  return createImageBitmap(await res.blob());
}

const ratio = (img) => img.width / img.height;

function rounded(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}

let small;
/** How bright a picture is on average, 0 to 1. */
function brightness(img) {
  small ??= Object.assign(document.createElement("canvas"), { width: 16, height: 16 }).getContext("2d", { willReadFrequently: true });
  small.drawImage(img, 0, 0, 16, 16);
  const { data } = small.getImageData(0, 0, 16, 16);
  let sum = 0;
  for (let i = 0; i < data.length; i += 4) sum += data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11;
  return sum / 256 / 255;
}

const SANS = '"Inter Tight", "Helvetica Neue", "Segoe UI", Roboto, Arial, sans-serif';

/** Breaks a text into lines no wider than `room`. */
function wrap(ctx, text, room) {
  const lines = [""];
  for (const word of text.split(" ")) {
    const longer = `${lines[lines.length - 1]} ${word}`.trim();
    if (ctx.measureText(longer).width <= room) lines[lines.length - 1] = longer;
    else lines.push(word);
  }
  return lines;
}

/** A colour too dark for a headline on black comes back lighter. */
function readable(colour) {
  const rgb = [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16));
  const light = (rgb[0] * 0.3 + rgb[1] * 0.59 + rgb[2] * 0.11) / 255;
  const up = Math.max(0, 0.78 - light) / (1 - light);
  return light > 0.6 ? colour : `rgb(${rgb.map((part) => Math.round(part + (255 - part) * up)).join(" ")})`;
}

/** The screenshots run off the edge, the way they do on a poster. Tells if they are of a phone. */
function paintShots(over, pictures, upright) {
  const phones = ratio(pictures[0]) < 1;
  // [x, y, width, tilt]: the one behind, then the one in front
  const places = phones
    ? upright
      ? [[500, 700, 380, 0], [80, 590, 390, 0]]
      : [[690, 190, 235, 0], [900, 44, 262, 0]]
    : upright
      ? [[190, 580, 860, -0.035], [70, 850, 800, -0.035]]
      : [[650, 90, 640, -0.035], [560, 330, 680, -0.035]];
  [...pictures].reverse().forEach((img, i, all) => {
    const front = i === all.length - 1;
    const [x, y, w, tilt] = places[i + places.length - all.length];
    const h = w / ratio(img);
    over.save();
    over.translate(x, y);
    over.rotate(tilt);
    over.shadowColor = "#000";
    over.shadowBlur = 50;
    over.fillStyle = "#000";
    rounded(over, 0, 0, w, h, phones ? w * 0.11 : 14);
    over.fill();
    over.shadowColor = "transparent";
    over.save();
    over.clip();
    over.drawImage(img, 0, 0, w, h);
    // the one behind steps back; a white app must not drown the words in bloom
    over.fillStyle = `rgba(0, 0, 0, ${(front ? 0 : 0.3) + Math.max(0, brightness(img) - 0.45) * 0.6})`;
    over.fillRect(0, 0, w, h);
    over.restore();
    over.strokeStyle = "rgba(255, 255, 255, 0.2)";
    over.lineWidth = 2;
    over.stroke();
    over.restore();
  });
  return phones;
}

/** A canvas for one layer of a screen, and its size in units of the drawing. */
function layer(upright) {
  const [W, H] = upright ? [960, 1200] : [1200, 630];
  const dense = upright ? 1 : 1.3;
  const ctx = Object.assign(document.createElement("canvas"), { width: W * dense, height: H * dense }).getContext("2d");
  ctx.scale(dense, dense);
  return { ctx, W, H };
}

const texture = ({ canvas }) => new THREE.CanvasTexture(canvas); // send.js takes care of its colours

/** The screenshots of a product two by two: the first pair, and the one that
 * comes after it. With only two pictures they change places. */
export const pairsOf = ({ shots }) => [shots.slice(0, 2), shots.length > 3 ? shots.slice(2, 4) : shots.slice(0, 2).reverse()];

/** Two screenshots as they lie on the poster, on glass of their own. */
export async function drawShots(product, upright, pair) {
  const { ctx } = layer(upright);
  paintShots(ctx, await Promise.all(pair.map(screenshot)), upright);
  return texture(ctx);
}

/** Draws one screen, a small poster on black, as two textures: the poster, and
 * the screenshots that lie on it. `better` takes care of dark icons and words. */
export async function drawScreen(product, upright, better) {
  const { name, tag, hook, line, accent, icon } = product;
  const [mark, ...pictures] = await Promise.all([
    image(icon), // may be an SVG, which has no bitmap
    ...pairsOf(product)[0].map(screenshot),
  ]);
  const { ctx, W, H } = layer(upright);
  const { ctx: over } = layer(upright);
  const phones = paintShots(over, pictures, upright);
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, W, H);
  const haze = ctx.createRadialGradient(W * 0.1, 0, 0, W * 0.1, 0, W * 0.5);
  haze.addColorStop(0, `${accent}2e`);
  haze.addColorStop(1, `${accent}00`);
  ctx.fillStyle = haze;
  ctx.fillRect(0, 0, W, H);

  const left = upright ? 80 : 86;
  const room = upright ? W - 160 : phones ? 575 : 440;
  const spread = (px) => {
    if ("letterSpacing" in ctx) ctx.letterSpacing = `${px}px`;
  };
  let y = upright ? 76 : 88;
  ctx.save();
  rounded(ctx, left, y, 58, 58, 14);
  ctx.clip();
  ctx.drawImage(mark, left, y, 58, 58);
  ctx.restore();
  if (better) {
    rounded(ctx, left, y, 58, 58, 14);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.4)";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fff";
  ctx.font = `700 32px ${SANS}`;
  ctx.fillText(name, left + 76, y + 30);
  y += 104;
  ctx.fillStyle = "#9aa5a1";
  ctx.font = `500 18px ${SANS}`;
  spread(2.5);
  ctx.fillText(tag.toUpperCase(), left, y, room);
  let size = upright ? 104 : 84;
  spread(-2.5);
  const headline = () => (ctx.font = `800 ${size}px ${SANS}`);
  for (headline(); Math.max(...hook.map((part) => ctx.measureText(part).width)) > room; headline()) size -= 2;
  y += size * 0.5 + 36;
  hook.forEach((part, i) => {
    ctx.fillStyle = !i ? "#fff" : better ? readable(accent) : accent;
    ctx.fillText(part, left, y);
    y += size * 1.08;
  });
  if (!upright) {
    spread(0);
    ctx.font = `400 25px ${SANS}`;
    ctx.fillStyle = "#a3adaa";
    for (const part of wrap(ctx, line, phones ? 520 : 420)) {
      ctx.fillText(part, left, y + 6);
      y += 36;
    }
  }

  return [ctx, over].map(texture);
}
