import { Color, ShaderMaterial, Vector2, type Texture } from "three";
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
      uThreshold: { value: 0 }, uKnee: { value: 0 },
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
      uBloomTint: { value: new Color() }, uBloomIntensity: { value: 0 },
      uCelStrength: { value: 0 }, uBands: { value: 0 },
      uBandThreshold: { value: 0 }, uBandSoftness: { value: 0 },
      uSaturation: { value: 0 }, uRimStrength: { value: 0 },
      uInkDensity: { value: 0 }, uInkTint: { value: new Color() }, uInkLight: { value: 0 },
      uSilhouetteWidth: { value: 0 }, uCreaseWidth: { value: 0 },
      uSilhouetteStrength: { value: 0 }, uCreaseStrength: { value: 0 },
      uDepthThreshold: { value: 0 }, uDepthSoftness: { value: 0 },
      uCreaseThreshold: { value: 0 }, uCreaseSoftness: { value: 0 },
      uWobble: { value: 0 }, uView: { value: 0 },
    },
  });
}
