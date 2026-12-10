import { ShaderMaterial, Vector2, type Texture } from "three";
import vertexShader from "../glsl/fullscreen.vert.glsl";
import bloomShader from "../glsl/bloom.frag.glsl";
import compositeShader from "../glsl/cel-composite.frag.glsl";

export function bloomMaterial(surface: Texture) {
  return new ShaderMaterial({
    name: "Emissive bloom",
    vertexShader,
    fragmentShader: bloomShader,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
    uniforms: {
      uInput: { value: surface }, uSurface: { value: surface },
      uStep: { value: new Vector2() }, uExtract: { value: false },
    },
  });
}

export function compositeMaterial(color: Texture, surface: Texture, depth: Texture, bloom: Texture) {
  return new ShaderMaterial({
    name: "Courtyard cel composite",
    vertexShader,
    fragmentShader: compositeShader,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
    uniforms: {
      uColor: { value: color }, uSurface: { value: surface }, uDepth: { value: depth },
      uBloom: { value: bloom }, uPixel: { value: new Vector2() }, uClip: { value: new Vector2() },
      uUseBloom: { value: false },
    },
  });
}
