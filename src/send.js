// The way of a drawn canvas to the graphics card. Sent straight into a picture
// that knows its colours, Chrome reads the canvas back first and the scene stands
// still for some fifty milliseconds. So it goes there as it is, and the card
// itself paints it over into the right kind of picture, with all the small sizes.
import * as THREE from "three";

/** @returns {(map: THREE.CanvasTexture) => THREE.Texture} what comes back owns its memory: dispose() frees it */
export function createSender(renderer) {
  const map = { value: null };
  const material = new THREE.ShaderMaterial({
    uniforms: { map },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `uniform sampler2D map; varying vec2 vUv; void main() { gl_FragColor = sRGBTransferEOTF(texture2D(map, vUv)); }`,
    blending: THREE.NoBlending,
    depthTest: false,
    depthWrite: false,
  });
  const scene = new THREE.Scene();
  scene.add(Object.assign(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material), { frustumCulled: false }));
  const camera = new THREE.Camera();
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  return (raw) => {
    const { width, height } = raw.image;
    const target = new THREE.WebGLRenderTarget(width, height, { colorSpace: THREE.SRGBColorSpace, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy, depthBuffer: false });
    map.value = Object.assign(raw, { minFilter: THREE.LinearFilter, generateMipmaps: false });
    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(before);
    raw.dispose();
    return Object.assign(target.texture, { dispose: () => target.dispose() });
  };
}
