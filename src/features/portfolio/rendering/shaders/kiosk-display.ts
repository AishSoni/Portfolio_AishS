import { Color, NoBlending, ShaderMaterial, Vector2, Vector3, Vector4, type Texture } from "three";
import palette from "../../../../palettes/in-world.json";
import type { KioskEffect } from "../../kiosk-presets";
import { kioskPosterForeground } from "../kiosk-poster-display";
import { kioskDisplayHeight, kioskDisplayWidth } from "../webgl/kiosk-targets";
import vertexShader from "../glsl/fullscreen.vert.glsl";
import trailSource from "../glsl/kiosk-trail.frag.glsl";
import displaySource from "../glsl/kiosk-display.frag.glsl";

export const kioskSegmentLimit = 12;

function material(fragmentShader: string, uniforms: ShaderMaterial["uniforms"]) {
  return new ShaderMaterial({
    vertexShader, fragmentShader, uniforms, depthTest: false, depthWrite: false,
    blending: NoBlending, toneMapped: false,
  });
}

export function kioskShaders(natural: Texture, solarpunk: Texture, copy: Texture, artwork: Texture, trail: Texture,
  width: number, height: number, byte: boolean, effect: KioskEffect,
) {
  const trailUniforms = {
    uTrail: { value: trail },
    uTexel: { value: new Vector2(1 / width, 1 / height) },
    uDelta: { value: 0 },
    uReset: { value: false },
    uByte: { value: byte },
    uPersistence: { value: effect.persistence },
    uInertia: { value: effect.inertia },
    uCount: { value: 0 },
    uSegments: { value: Array.from({ length: kioskSegmentLimit }, () => new Vector4()) },
    uMotion: { value: Array.from({ length: kioskSegmentLimit }, () => new Vector4()) },
  };
  const displayUniforms = {
    uTrail: { value: trail },
    uNatural: { value: natural },
    uSolarpunk: { value: solarpunk },
    uCopy: { value: copy },
    uArtwork: { value: artwork },
    uArtworkOffset: { value: 0 },
    uArtworkForeground: { value: kioskPosterForeground },
    uPortrait: { value: new Vector4() },
    uSurface: { value: new Color(palette["poster-surface"]) },
    uPrimary: { value: new Color(palette["interaction-primary"]) },
    uSecondary: { value: new Color(palette["interaction-secondary"]) },
    uWake: { value: 0 },
    uCopyMix: { value: 0 },
    uPortraitMix: { value: 0 },
    uDisplayAspect: { value: kioskDisplayWidth / kioskDisplayHeight },
    uSweep: { value: new Vector2() },
    uSyncGlitch: { value: new Vector2() },
    uRaster: { value: new Vector3() },
    uScanlineIntensity: { value: 1 },
    uScanlineDensity: { value: 1 },
    uIridescenceIntensity: { value: effect.iridescenceIntensity },
    uPixelSize: { value: effect.pixelSize },
    uPixelScatter: { value: effect.pixelScatter },
    uPixelSubdivision: { value: effect.pixelSubdivision },
    uPresentationTime: { value: 0 },
    uBootA: { value: new Vector4(0, 0, 0, 0) },
    uBootB: { value: new Vector4(1, 1, 0, 0) },
  };
  return {
    trailUniforms, displayUniforms,
    trailMaterial: material(trailSource, trailUniforms),
    displayMaterial: material(displaySource, displayUniforms),
    setEffect(next: KioskEffect) {
      trailUniforms.uPersistence.value = next.persistence;
      trailUniforms.uInertia.value = next.inertia;
      displayUniforms.uIridescenceIntensity.value = next.iridescenceIntensity;
      displayUniforms.uPixelSize.value = next.pixelSize;
      displayUniforms.uPixelScatter.value = next.pixelScatter;
      displayUniforms.uPixelSubdivision.value = next.pixelSubdivision;
    },
    setScanlines(intensity: number, density: number) {
      if (displayUniforms.uScanlineIntensity.value === intensity &&
        displayUniforms.uScanlineDensity.value === density) return false;
      displayUniforms.uScanlineIntensity.value = intensity;
      displayUniforms.uScanlineDensity.value = density;
      return true;
    },
  };
}
