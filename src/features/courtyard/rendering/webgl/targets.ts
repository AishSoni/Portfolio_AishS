import { DepthTexture, NearestFilter, UnsignedIntType, WebGLRenderTarget } from "three";
import { bloomDownsampleFactor } from "../rendering-constants";

export function createTargets() {
  const world = new WebGLRenderTarget(1, 1, {
    count: 2,
    depthTexture: new DepthTexture(1, 1, UnsignedIntType),
  });
  world.textures[0].name = "Courtyard color";
  const surface = world.textures[1];
  surface.name = "Courtyard normals, emission and coverage";
  surface.minFilter = surface.magFilter = NearestFilter;
  const bloomA = new WebGLRenderTarget(1, 1, { depthBuffer: false });
  const bloomB = bloomA.clone();
  return {
    world, bloomA, bloomB,
    resize(width: number, height: number, bloom: boolean) {
      world.setSize(width, height);
      if (!bloom) return;
      bloomA.setSize(
        Math.max(1, Math.ceil(width / bloomDownsampleFactor)),
        Math.max(1, Math.ceil(height / bloomDownsampleFactor)),
      );
      bloomB.setSize(bloomA.width, bloomA.height);
    },
    dispose() {
      world.dispose();
      bloomA.dispose();
      bloomB.dispose();
    },
  };
}
