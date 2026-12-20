import { DepthTexture, NearestFilter, UnsignedIntType, WebGLRenderTarget } from "three";
import { postBlurDownsampleFactor } from "../rendering-constants";

export function createOrtonTarget() {
  const target = new WebGLRenderTarget(1, 1, { depthBuffer: false });
  target.texture.name = "Orton Effect sharp cel image";
  return target;
}

export function createVignetteTarget() {
  const target = new WebGLRenderTarget(1, 1, { depthBuffer: false });
  target.texture.name = "Vignette source cel image";
  return target;
}

export function createTargets() {
  const world = new WebGLRenderTarget(1, 1, {
    count: 2,
    depthTexture: new DepthTexture(1, 1, UnsignedIntType),
  });
  world.textures[0].name = "World color";
  const surface = world.textures[1];
  surface.name = "Surface normals, emission and coverage";
  surface.minFilter = surface.magFilter = NearestFilter;
  const blurA = new WebGLRenderTarget(1, 1, { depthBuffer: false });
  const blurB = blurA.clone();
  return {
    world, blurA, blurB,
    resize(width: number, height: number, blur: boolean) {
      world.setSize(width, height);
      if (!blur) return;
      blurA.setSize(
        Math.max(1, Math.ceil(width / postBlurDownsampleFactor)),
        Math.max(1, Math.ceil(height / postBlurDownsampleFactor)),
      );
      blurB.setSize(blurA.width, blurA.height);
    },
    dispose() {
      world.dispose();
      blurA.dispose();
      blurB.dispose();
    },
  };
}
