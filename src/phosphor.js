// The afterglow of the tube: what was bright a moment ago is still there, a
// little darker and greener. A still picture passes through unchanged.
import * as THREE from "three";
import { FullScreenQuad, Pass } from "three/addons/postprocessing/Pass.js";

const vertexShader = `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

export class Phosphor extends Pass {
  constructor() {
    super();
    const options = { type: THREE.HalfFloatType, depthBuffer: false };
    this.old = new THREE.WebGLRenderTarget(1, 1, options);
    this.now = new THREE.WebGLRenderTarget(1, 1, options);
    this.tail = 0.07; // seconds in which a green light falls to a third
    this.power = 0.3; // how much of it is seen
    this.empty = true;
    this.uniforms = { tNow: { value: null }, tOld: { value: null }, uFade: { value: new THREE.Vector3() } };
    this.mix = new FullScreenQuad(
      new THREE.ShaderMaterial({
        uniforms: this.uniforms,
        vertexShader,
        fragmentShader: `
          varying vec2 vUv;
          uniform sampler2D tNow, tOld;
          uniform vec3 uFade;
          void main() {
            vec3 past = texture2D(tOld, vUv).rgb * uFade - 0.0015;
            gl_FragColor = vec4(max(texture2D(tNow, vUv).rgb, past), 1.0);
          }`,
        depthTest: false,
        depthWrite: false,
      }),
    );
    this.shot = { tNow: { value: null }, tPast: { value: null }, uPower: { value: 1 } };
    this.copy = new FullScreenQuad(
      new THREE.ShaderMaterial({
        uniforms: this.shot,
        vertexShader,
        fragmentShader: `
          varying vec2 vUv;
          uniform sampler2D tNow, tPast;
          uniform float uPower;
          void main() { gl_FragColor = vec4(max(texture2D(tNow, vUv).rgb, texture2D(tPast, vUv).rgb * uPower), 1.0); }`,
        depthTest: false,
        depthWrite: false,
      }),
    );
  }

  setSize(w, h) {
    this.old.setSize(w, h);
    this.now.setSize(w, h);
    this.empty = true;
  }

  render(renderer, writeBuffer, readBuffer, dt) {
    const fade = (seconds) => (this.empty ? 0 : Math.exp(-dt / Math.max(0.001, seconds)));
    this.empty = false;
    // red dies first and green last, so a white light leaves a green trail
    this.uniforms.uFade.value.set(fade(this.tail * 0.35), fade(this.tail), fade(this.tail * 0.55));
    this.uniforms.tNow.value = readBuffer.texture;
    this.uniforms.tOld.value = this.old.texture;
    renderer.setRenderTarget(this.now);
    this.mix.render(renderer);
    this.shot.tNow.value = readBuffer.texture;
    this.shot.tPast.value = this.now.texture;
    this.shot.uPower.value = this.power;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.copy.render(renderer);
    [this.old, this.now] = [this.now, this.old];
  }
}
