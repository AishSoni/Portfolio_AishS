import { FrontSide, Mesh, NormalBlending, ShaderMaterial, type Scene } from "three";
import glassVertex from "../rendering/glsl/kiosk-glass.vert.glsl";
import glassFragment from "../rendering/glsl/kiosk-glass.frag.glsl";
import surfaceSource from "../rendering/glsl/surface.glsl";
import { measureScreenFrame, type WorldFx } from "./world-fx";
import type { KioskBindings } from "./kiosk-bindings";

/**
 * A transparent quad sitting just in front of the display mesh. It shares the screen geometry,
 * lives on the scene root (so it never becomes a kiosk raycast target or occluder), and owns
 * only the glass sheen; the display shader keeps the image, grading, and wake effects.
 */
export function createKioskGlass(scene: Scene, bindings: KioskBindings, fx: WorldFx) {
  const frame = measureScreenFrame(bindings.screen);
  const material = new ShaderMaterial({
    name: "Kiosk glass overlay",
    vertexShader: glassVertex,
    fragmentShader: `${surfaceSource}\n${glassFragment}`,
    uniforms: {
      ...fx.uniforms,
      uFxGlassOffset: { value: 0.012 },
    },
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: NormalBlending,
    side: FrontSide,
    toneMapped: false,
  });
  const mesh = new Mesh(bindings.screen.geometry, material);
  mesh.name = "Kiosk glass sheen";
  mesh.matrixAutoUpdate = false;
  mesh.matrix.copy(bindings.screen.matrixWorld);
  mesh.renderOrder = 3;
  mesh.userData.kioskGlass = true;
  scene.add(mesh);
  return {
    mesh,
    frame,
    dispose() {
      scene.remove(mesh);
      material.dispose();
    },
  };
}
