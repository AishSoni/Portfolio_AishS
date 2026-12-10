import {
  Camera, Float32BufferAttribute, Mesh, BufferGeometry, Scene,
  type PerspectiveCamera, type ShaderMaterial, type WebGLRenderer, type WebGLRenderTarget,
} from "three";
import { bloomMaterial, compositeMaterial } from "../shaders/post";
import type { createTargets } from "../webgl/targets";

export function createPostPasses(targets: ReturnType<typeof createTargets>) {
  const { world, bloomA, bloomB } = targets;
  const bloom = bloomMaterial(world.textures[1]);
  const composite = compositeMaterial(world.textures[0], world.textures[1], world.depthTexture!, bloomA.texture);
  const camera = new Camera();
  const scene = new Scene();
  const triangle = new BufferGeometry();
  triangle.setAttribute("position", new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const mesh = new Mesh(triangle, composite);
  mesh.frustumCulled = false;
  scene.add(mesh);

  function draw(gl: WebGLRenderer, material: ShaderMaterial, target: WebGLRenderTarget | null) {
    mesh.material = material;
    gl.setRenderTarget(target);
    gl.render(scene, camera);
  }

  return {
    scene,
    bloom(gl: WebGLRenderer) {
      const { uExtract, uInput, uStep } = bloom.uniforms;
      uExtract.value = true;
      uInput.value = world.textures[0];
      uStep.value.set(1 / bloomA.width, 0);
      draw(gl, bloom, bloomB);
      uExtract.value = false;
      uInput.value = bloomB.texture;
      uStep.value.set(0, 1 / bloomB.height);
      draw(gl, bloom, bloomA);
    },
    composite(gl: WebGLRenderer, view: PerspectiveCamera, width: number, height: number, enableBloom: boolean) {
      composite.uniforms.uPixel.value.set(1 / width, 1 / height);
      composite.uniforms.uClip.value.set(view.near, view.far);
      composite.uniforms.uUseBloom.value = enableBloom;
      draw(gl, composite, null);
    },
    dispose() {
      triangle.dispose();
      bloom.dispose();
      composite.dispose();
    },
  };
}
