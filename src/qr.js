// QR codes for the cards, drawn while the page is built. Bytes only, error
// correction M, versions 1 to 5: enough for an address of 84 characters.

// for every version: codewords in a block, how many of them are data, blocks, the middle of the small square
const VERSIONS = [[26, 16, 1, 0], [44, 28, 1, 18], [70, 44, 1, 22], [50, 32, 2, 26], [67, 43, 2, 30]];

const EXP = [];
const LOG = [];
for (let i = 0, x = 1; i < 255; i++) {
  EXP[i] = x;
  LOG[x] = i;
  x = x < 128 ? x * 2 : (x * 2) ^ 0x11d;
}
const times = (a, b) => (a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0);

/** The Reed-Solomon codewords that follow `data`. */
function correction(data, n) {
  let generator = [1];
  for (let i = 0; i < n; i++) generator = [...generator, 0].map((c, at) => c ^ times(generator[at - 1] ?? 0, EXP[i]));
  const rest = [...data, ...Array(n).fill(0)];
  for (let i = 0; i < data.length; i++) {
    const lead = rest[i];
    generator.forEach((c, at) => (rest[i + at] ^= times(c, lead)));
  }
  return rest.slice(data.length);
}

/** All codewords in the order in which they are drawn. */
function codewords(bytes, [all, own, blocks]) {
  const bits = [[4, 4], [bytes.length, 8], ...[...bytes].map((byte) => [byte, 8])].map(([value, size]) => value.toString(2).padStart(size, "0")).join("");
  const room = own * blocks;
  const whole = bits.padEnd(Math.min(room * 8, bits.length + 4), "0");
  const data = whole.padEnd(Math.ceil(whole.length / 8) * 8, "0").match(/.{8}/g).map((byte) => parseInt(byte, 2));
  for (let i = 0; data.length < room; i++) data.push(i % 2 ? 0x11 : 0xec);
  const parts = Array.from({ length: blocks }, (_, i) => data.slice(i * own, (i + 1) * own));
  const checks = parts.map((part) => correction(part, all - own));
  const mix = (lists) => lists[0].flatMap((_, i) => lists.map((list) => list[i]));
  return [...mix(parts), ...mix(checks)];
}

const MASKS = [
  (x, y) => (x + y) % 2,
  (x, y) => y % 2,
  (x) => x % 3,
  (x, y) => (x + y) % 3,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2,
  (x, y) => ((x * y) % 2) + ((x * y) % 3),
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2,
];

/** How hard a pattern is for a camera; the mask with the least wins. */
function trouble(rows) {
  const columns = rows.map((_, x) => rows.map((row) => row[x]));
  let sum = 0;
  for (const line of [...rows, ...columns]) {
    const text = line.map(Number).join("");
    for (const run of text.match(/0{5,}|1{5,}/g) ?? []) sum += run.length - 2;
    for (const finder of ["10111010000", "00001011101"]) for (let at = text.indexOf(finder); at >= 0; at = text.indexOf(finder, at + 1)) sum += 40;
  }
  rows.slice(1).forEach((row, y) => row.slice(1).forEach((dark, x) => dark === rows[y][x] && dark === rows[y][x + 1] && dark === row[x] && (sum += 3)));
  const dark = rows.flat().filter(Boolean).length / rows.length ** 2;
  return sum + Math.floor(Math.abs(dark - 0.5) * 20) * 10;
}

/** The modules of a code, row by row; true is dark. */
export function encode(text, wanted) {
  const bytes = new TextEncoder().encode(text);
  const n = VERSIONS.findIndex(([, own, blocks]) => bytes.length <= own * blocks - 2);
  if (n < 0) throw new Error(`Too long for a QR code: ${text}`);
  const size = 21 + n * 4;
  const rows = Array.from({ length: size }, () => Array(size).fill(false));
  const fixed = Array.from({ length: size }, () => Array(size).fill(false));
  const put = (x, y, dark) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    rows[y][x] = Boolean(dark);
    fixed[y][x] = true;
  };
  for (let i = 0; i < size; i++) [put(6, i, i % 2 === 0), put(i, 6, i % 2 === 0)];
  const square = (cx, cy, reach, light) => {
    for (let dy = -reach; dy <= reach; dy++) for (let dx = -reach; dx <= reach; dx++) put(cx + dx, cy + dy, !light.includes(Math.max(Math.abs(dx), Math.abs(dy))));
  };
  for (const [x, y] of [[3, 3], [size - 4, 3], [3, size - 4]]) square(x, y, 4, [2, 4]);
  const [, , , middle] = VERSIONS[n];
  if (middle) square(middle, middle, 2, [1]);

  /** Which mask was used, twice. */
  const sign = (mask) => {
    let rest = mask;
    for (let i = 0; i < 10; i++) rest = (rest << 1) ^ ((rest >>> 9) * 0x537);
    const bits = ((mask << 10) | rest) ^ 0x5412;
    const bit = (i) => (bits >>> i) & 1;
    for (let i = 0; i < 15; i++) {
      if (i < 8) [put(8, i < 6 ? i : i + 1, bit(i)), put(size - 1 - i, 8, bit(i))];
      else [put(i === 8 ? 7 : 14 - i, 8, bit(i)), put(8, size - 15 + i, bit(i))];
    }
    put(8, size - 8, true);
  };
  sign(0); // only to keep its place

  const bits = codewords(bytes, VERSIONS[n]).flatMap((byte) => [7, 6, 5, 4, 3, 2, 1, 0].map((i) => (byte >>> i) & 1));
  let at = 0;
  for (let right = size - 1; right > 0; right -= right === 8 ? 3 : 2)
    for (let i = 0; i < size; i++)
      for (const x of [right, right - 1]) {
        const y = (right + 1) & 2 ? i : size - 1 - i;
        if (!fixed[y][x]) rows[y][x] = Boolean(bits[at++]);
      }

  const plain = rows.map((row) => [...row]);
  const draw = (mask) => {
    plain.forEach((row, y) => row.forEach((dark, x) => !fixed[y][x] && (rows[y][x] = dark !== (MASKS[mask](x, y) === 0))));
    sign(mask);
    return rows.map((row) => [...row]);
  };
  if (wanted !== undefined) return draw(wanted);
  return MASKS.map((_, mask) => draw(mask)).reduce((best, next) => (trouble(next) < trouble(best) ? next : best));
}

/** The code as an SVG: its dark modules as one path, with a light rim around them. */
export function qr(text) {
  const rows = encode(text);
  const path = rows.map((row, y) => [...row.map(Number).join("").matchAll(/1+/g)].map(({ index, 0: run }) => `M${index} ${y}h${run.length}v1h-${run.length}z`).join("")).join("");
  return `<svg viewBox="-3 -3 ${rows.length + 6} ${rows.length + 6}" shape-rendering="crispEdges" aria-hidden="true"><path d="${path}"/></svg>`;
}
