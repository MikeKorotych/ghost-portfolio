// From the scene to the screen: the glow of the neon, the afterglow of the
// phosphor and the tube over all of it. Full-screen passes are what a weak
// graphics card has the least time for, so there are only two of them: one adds
// both glows, the other is the tube and paints right to the screen.
import * as THREE from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { CRTShader } from "./crt.js";

const vertexShader = `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const half = { type: THREE.HalfFloatType };

export function createPicture(renderer) {
  const target = new THREE.WebGLRenderTarget(1, 1, half);

  // tight radius, high threshold: the glow hugs the geometry instead of
  // smearing across neighbouring towers
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1));

  // What was bright a moment ago is still there, a little darker and greener; a
  // still picture passes through unchanged. Each frame leaves two pictures: the
  // one that is seen, and what the next frame has to remember.
  const kept = [0, 1].map(() => new THREE.WebGLRenderTarget(1, 1, { ...half, depthBuffer: false, count: 2 }));
  let empty = true;
  const glows = {
    tNow: { value: target.texture },
    tBloom: { value: null },
    tOld: { value: null },
    uFade: { value: new THREE.Vector3() },
    uPower: { value: 0.3 },
  };
  const trace = new FullScreenQuad(
    new THREE.ShaderMaterial({
      uniforms: glows,
      vertexShader,
      glslVersion: THREE.GLSL3,
      fragmentShader: `
        in vec2 vUv;
        uniform sampler2D tNow, tBloom, tOld;
        uniform vec3 uFade;
        uniform float uPower;
        layout(location = 0) out vec4 seen;
        layout(location = 1) out vec4 kept;
        void main() {
          vec4 glow = texture(tBloom, vUv);
          vec3 now = texture(tNow, vUv).rgb + glow.rgb * glow.a;
          vec3 all = max(now, texture(tOld, vUv).rgb * uFade - 0.0015);
          seen = vec4(max(now, all * uPower), 1.0);
          kept = vec4(all, 1.0);
        }`,
      depthTest: false,
      depthWrite: false,
    }),
  );

  const uniforms = THREE.UniformsUtils.clone(CRTShader.uniforms);
  const tube = new FullScreenQuad(new THREE.ShaderMaterial({ ...CRTShader, uniforms, depthTest: false, depthWrite: false }));

  return {
    /** The scene is painted into this one, so its programs are compiled for it. */
    target,
    bloom,
    /** What the tube does, see crt.js. */
    uniforms,
    /** Seconds in which a green light falls to a third, and how much of it is seen. */
    tail: 0.07,
    set power(k) {
      glows.uPower.value = k;
    },
    /** Forgets the last frame. */
    forget() {
      empty = true;
    },
    setSize(w, h) {
      for (const each of [target, ...kept]) each.setSize(w, h);
      bloom.setSize(w, h);
      uniforms.uTexel.value.set(1 / w, 1 / h);
      empty = true;
    },

    /** @param afterglow, neon  whether they are on */
    render(scene, camera, dt, { afterglow, neon }) {
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      bloom.blendMaterial.visible = !afterglow; // else its light is added in the next pass
      if (neon) bloom.render(renderer, null, target, dt, false);
      uniforms.tDiffuse.value = target.texture;
      if (afterglow) {
        const [old, next] = kept;
        const fade = (seconds) => (empty ? 0 : Math.exp(-dt / Math.max(0.001, seconds)));
        // red dies first and green last, so a white light leaves a green trail
        glows.uFade.value.set(fade(this.tail * 0.35), fade(this.tail), fade(this.tail * 0.55));
        glows.tBloom.value = neon ? bloom.renderTargetsHorizontal[0].texture : null;
        glows.tOld.value = old.textures[1];
        renderer.setRenderTarget(next);
        trace.render(renderer);
        uniforms.tDiffuse.value = next.textures[0];
        kept.reverse();
      }
      empty = !afterglow;
      renderer.setRenderTarget(null);
      tube.render(renderer);
    },
  };
}
