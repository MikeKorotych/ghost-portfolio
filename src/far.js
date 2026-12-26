// What lies around the year: the outlines of a bigger city on the horizon, the
// finer grid that a lamp finds on the ground, and the wave from a click.
import * as THREE from "three";

/** The same "chance" every time, so the skyline is always the one that was chosen. */
function dice(seed) {
  let a = seed;
  return (from = 0, to = 1) => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return from + (((t ^ (t >>> 14)) >>> 0) / 4294967296) * (to - from);
  };
}

/** Dark blocks with edges of light, lower in the middle: there the head stands.
 * `along` is the axis the visitor looks down: "z" for the wide city, "x" for the street. */
export function farCity({ along, clock, light }) {
  const roll = dice(90);
  const blocks = [];
  while (blocks.length < 260) {
    const across = roll(-150, 150);
    const deep = roll(38, 150);
    const gap = Math.min(1, Math.max(0, (Math.abs(across) - 10) / 46));
    // towers stand in clusters, like in any real city
    const cluster = 0.5 + 0.5 * Math.sin(across * 0.085 + 1.3) * Math.cos(deep * 0.06);
    const h = (3 + 30 * cluster ** 2 * roll(0.35, 1)) * (0.16 + 0.84 * gap * gap * (3 - 2 * gap));
    blocks.push({ across, deep, h, w: roll(3, 8), d: roll(3, 8) });
  }
  const mesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
    new THREE.ShaderMaterial({
      uniforms: { uLight: light, uClock: clock },
      vertexShader: `
        varying vec3 vAt, vSize, vFace;
        varying float vFar, vOwn;
        void main() {
          vSize = vec3(instanceMatrix[0][0], instanceMatrix[1][1], instanceMatrix[2][2]);
          vAt = position * vSize;
          vFace = abs(normal);
          vOwn = fract(instanceMatrix[3][0] * 0.37 + instanceMatrix[3][2] * 0.73);
          vec4 view = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
          vFar = -view.z;
          gl_Position = projectionMatrix * view;
        }`,
      fragmentShader: `
        varying vec3 vAt, vSize, vFace;
        varying float vFar, vOwn;
        uniform float uLight, uClock;
        // light of a line one pixel wide where \`at\` is 0
        float line(float at) { return 1.0 - smoothstep(0.6, 1.5, at / max(fwidth(at), 1e-5)); }
        void main() {
          vec3 rim = vec3(vSize.x * 0.5 - abs(vAt.x), vSize.y - vAt.y, vSize.z * 0.5 - abs(vAt.z));
          float edge = vFace.y > 0.5 ? max(line(rim.x), line(rim.z)) : max(line(vFace.x > 0.5 ? rim.z : rim.x), line(rim.y));
          float up = vAt.y / vSize.y;
          // the feet are lost in the haze, and so is what stands further away
          float haze = exp(-vFar * 0.012);
          vec3 colour = vec3(0.0, 0.42, 0.27) * edge * (0.12 + 0.88 * up) * haze;
          colour += vec3(0.0, 0.020, 0.014) * up * haze;
          // a lamp on a few roofs, for the pilots
          float mast = step(0.86, vOwn) * vFace.y * smoothstep(0.34, 0.2, length(vAt.xz));
          colour += vec3(0.25, 1.0, 0.65) * mast * smoothstep(0.55, 1.0, sin(uClock * 1.7 + vOwn * 40.0)) * 0.9;
          gl_FragColor = vec4(vec3(0.0009, 0.0024, 0.0021) + colour * uLight, 1.0);
        }`,
    }),
    blocks.length,
  );
  const place = new THREE.Matrix4();
  blocks.forEach(({ across, deep, h, w, d }, i) => {
    place.makeScale(w, h, d).setPosition(along === "z" ? across : deep + 14, 0, along === "z" ? -deep : across);
    mesh.setMatrixAt(i, place);
  });
  mesh.frustumCulled = false;
  return mesh;
}

/** The ground under the lamp of the visitor: between the lines there are finer ones. */
export function lampGround(lamp) {
  const size = 26;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms: { uLamp: lamp },
      vertexShader: `
        uniform vec3 uLamp;
        varying vec2 vAt;
        void main() {
          vAt = position.xz + uLamp.xy;
          gl_Position = projectionMatrix * viewMatrix * vec4(vAt.x, 0.012, vAt.y, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 uLamp;
        varying vec2 vAt;
        float lines(vec2 at) {
          vec2 off = abs(fract(at - 0.5) - 0.5) / fwidth(at);
          return 1.0 - min(1.0, min(off.x, off.y));
        }
        void main() {
          float far = length(vAt - uLamp.xy);
          float glow = exp(-far * far * 0.035) * smoothstep(${(size / 2).toFixed(1)}, ${(size / 2 - 3).toFixed(1)}, far);
          float ink = lines(vAt) * 0.35 + lines(vAt / 4.0) * 0.8 + 0.035;
          gl_FragColor = vec4(vec3(0.0, 0.8, 0.5) * ink * glow * uLamp.z, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = -3.5;
  return mesh;
}

/** The edge of the wave on the ground. */
export function pingRing(ping) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms: { uPing: ping },
      vertexShader: `
        uniform vec4 uPing;
        varying vec2 vAt;
        void main() {
          vAt = position.xz * (uPing.z + 1.0);
          gl_Position = projectionMatrix * viewMatrix * vec4(vAt.x + uPing.x, 0.016, vAt.y + uPing.y, 1.0);
        }`,
      fragmentShader: `
        uniform vec4 uPing;
        varying vec2 vAt;
        void main() {
          float off = length(vAt) - uPing.z;
          float edge = smoothstep(1.3, 0.2, abs(off) / max(fwidth(off), 1e-5)) + (off < 0.0 ? exp(off * 1.1) * 0.05 : 0.0);
          gl_FragColor = vec4(vec3(0.0, 0.75, 0.47) * edge * uPing.w, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = -3.4;
  return mesh;
}
