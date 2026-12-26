// A gate of light that runs through the year and carries the date of the day it
// stands on: from one product to the next, and ahead of the city while the
// whole year is played again.
import * as THREE from "three";

const day = (time) => new Date(time).toISOString().slice(0, 10).split("-").reverse().join(".");

/** @param city { z, deep, cell } of the year; `flat` for the road of the street */
export function createRunner({ font, z, deep, cell, tall }) {
  const group = new THREE.Group();
  group.visible = false;
  const uLight = { value: 0 };
  const gate = new THREE.Mesh(
    new THREE.BoxGeometry(cell, tall, deep).translate(0, tall / 2, 0),
    new THREE.ShaderMaterial({
      uniforms: { uLight },
      vertexShader: `varying float vUp; varying vec3 vN; void main() { vUp = position.y / ${tall.toFixed(1)}; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `varying float vUp; varying vec3 vN; uniform float uLight;
        void main() {
          if (abs(vN.y) > 0.5) discard;
          float up = 1.0 - vUp;
          gl_FragColor = vec4((vec3(0.0, 0.75, 0.46) * up * up + vec3(0.6, 1.0, 0.8) * smoothstep(0.06, 0.0, vUp) * 0.8) * uLight * 0.55, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      forceSinglePass: true,
      blending: THREE.AdditiveBlending,
    }),
  );
  gate.position.z = z;

  const canvas = Object.assign(document.createElement("canvas"), { width: 384, height: 96 });
  const ctx = canvas.getContext("2d");
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.generateMipmaps = false;
  map.minFilter = THREE.LinearFilter;
  const label = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false }));
  label.center.set(0.5, 1);
  label.position.set(0, 0, z + deep / 2 + 2.6);
  label.renderOrder = 6;
  group.add(gate, label);

  let written = "";
  function write(text) {
    if (text === written) return;
    written = text;
    ctx.clearRect(0, 0, 384, 96);
    ctx.fillStyle = "rgba(3, 15, 12, 0.9)";
    ctx.strokeStyle = "#00ff9f";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(20, 20);
    ctx.lineTo(178, 20);
    ctx.lineTo(192, 4);
    ctx.lineTo(206, 20);
    ctx.lineTo(364, 20);
    ctx.lineTo(364, 92);
    ctx.lineTo(20, 92);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#dcf1e8";
    ctx.font = `50px ${font}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 192, 58);
    map.needsUpdate = true;
  }

  return {
    group,
    /** Stands at `x`, on the day `time`. `moving` 0 to 1 lights the gate, `shown` the date. */
    set({ x, time, moving, shown, camera }) {
      group.visible = shown > 0.01 || moving > 0.01;
      if (!group.visible) return;
      write(day(time));
      group.position.x = x;
      uLight.value = moving;
      gate.visible = moving > 0.01;
      label.material.opacity = shown;
      const size = camera.position.distanceTo(group.position) * 0.12;
      label.scale.set(size, size / 4, 1);
    },
  };
}
