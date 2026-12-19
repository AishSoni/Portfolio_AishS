import type { PerspectiveCamera, Scene, WebGLRenderer, WebGLRenderTarget } from "three";

export function drawWorld(gl: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, target: WebGLRenderTarget | null) {
  gl.setRenderTarget(target);
  gl.render(scene, camera);
}
