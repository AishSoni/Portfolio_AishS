import { Color, ShaderMaterial, Vector2, type Texture } from "three";
import vertexShader from "../glsl/fullscreen.vert.glsl";
import bloomShader from "../glsl/bloom.frag.glsl";
import compositeShader from "../glsl/cel-composite.frag.glsl";
import ortonBlurShader from "../glsl/orton-blur.frag.glsl";
import ortonLightenShader from "../glsl/orton-lighten.frag.glsl";
import vignetteShader from "../glsl/vignette.frag.glsl";
import { ortonKernelPairLimit, postBlurDownsampleFactor } from "../rendering-constants";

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
    name: "Cel composite",
    vertexShader,
    fragmentShader: compositeShader,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
    uniforms: {
      uColor: { value: color }, uSurface: { value: surface }, uDepth: { value: depth },
      uBloom: { value: bloom }, uPixel: { value: new Vector2() }, uClip: { value: new Vector2() },
      uUseBloom: { value: false }, uOrtonOutput: { value: false },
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

export function vignetteMaterial(input: Texture) {
  return new ShaderMaterial({
    name: "Vignette",
    vertexShader,
    fragmentShader: vignetteShader,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
    uniforms: {
      uInput: { value: input }, uStrength: { value: 0 }, uRadius: { value: 0 }, uSoftness: { value: 0 },
    },
  });
}

export function ortonMaterials(sharp: Texture, blurred: Texture) {
  const pairs = new Float32Array(ortonKernelPairLimit * 2);
  const blur = new ShaderMaterial({
    name: "Orton Effect blur",
    vertexShader,
    fragmentShader: ortonBlurShader,
    defines: { ORTON_KERNEL_PAIRS: ortonKernelPairLimit },
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
    uniforms: {
      uInput: { value: sharp },
      uStep: { value: new Vector2() }, uSourcePixel: { value: new Vector2() },
      uDownsample: { value: false },
      uCenterWeight: { value: 1 }, uPairCount: { value: 0 }, uPairs: { value: pairs },
    },
  });
  let lastRadius: number | undefined;

  return {
    blur,
    lighten: new ShaderMaterial({
      name: "Orton Effect Lighten",
      vertexShader,
      fragmentShader: ortonLightenShader,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
      uniforms: {
        uSharp: { value: sharp }, uBlurred: { value: blurred }, uOpacity: { value: 0 },
      },
    }),
    setRadius(radius: number) {
      if (radius === lastRadius) return;
      lastRadius = radius;
      const reducedRadius = radius / postBlurDownsampleFactor;
      const taps = Math.ceil(reducedRadius);
      const pairCount = Math.ceil(taps / 2);
      const sigma = reducedRadius / 3;
      const weightAt = (offset: number) => Math.exp(-0.5 * (offset / sigma) ** 2);
      let totalWeight = 1;
      // Linear filtering combines each pair of adjacent Gaussian taps in one sample.
      for (let pair = 0; pair < pairCount; pair++) {
        const offset = pair * 2 + 1;
        const first = weightAt(offset);
        const second = offset < taps ? weightAt(offset + 1) : 0;
        const weight = first + second;
        pairs[pair * 2] = offset + second / weight;
        pairs[pair * 2 + 1] = weight;
        totalWeight += weight * 2;
      }
      for (let pair = 0; pair < pairCount; pair++) pairs[pair * 2 + 1] /= totalWeight;
      blur.uniforms.uCenterWeight.value = 1 / totalWeight;
      blur.uniforms.uPairCount.value = pairCount;
    },
  };
}
