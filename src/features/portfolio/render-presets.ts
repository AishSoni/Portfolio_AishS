import {
  worldFxDefaults,
  type bloomRanges, type celRanges, type fpsLocks, type inkRanges, type ortonRanges,
  type presetNames, type vignetteRanges, type WorldFxSettings,
} from "./render-preset-constants";

export type FpsLock = (typeof fpsLocks)[number];
export type PresetName = (typeof presetNames)[number];

type CelValues = Record<(typeof celRanges | typeof inkRanges)[number][0], number> & { inkTint: string };
export type CelTuning = Readonly<CelValues & { view: number }>;
export type BloomTuning = Readonly<Record<(typeof bloomRanges)[number][0], number> & { tint: string }>;
export type BakedLightingTuning = Readonly<{ lampGain: number; aoStrength: number }>;
export type OrtonTuning = Readonly<Record<(typeof ortonRanges)[number][0], number> & { enabled: boolean }>;
export type VignetteTuning = Readonly<Record<(typeof vignetteRanges)[number][0], number> & { enabled: boolean }>;

export type RenderSettings = {
  fps: FpsLock;
  dpr: number;
  cel: boolean;
  bloom: boolean;
  bakedLighting: boolean;
  bakedLightingTuning: BakedLightingTuning;
  celTuning: CelTuning;
  bloomTuning: BloomTuning;
  ortonTuning: OrtonTuning;
  vignetteTuning: VignetteTuning;
  /** Scene-specific settings; not shared with other scenes. */
  attributes: WorldFxSettings;
};

export type RenderPreset = {
  rendering: Pick<RenderSettings, "fps" | "dpr">;
  effects: {
    cel: CelValues & { enabled: boolean };
    bloom: BloomTuning & { enabled: boolean };
    orton: OrtonTuning;
    vignette: VignetteTuning;
    bakedLighting: BakedLightingTuning & { enabled: boolean };
  };
  attributes: WorldFxSettings;
};
export type RenderPresets = Record<PresetName, RenderPreset>;

export function loadRenderSettings({ rendering, effects, attributes }: RenderPreset): RenderSettings {
  const { enabled: cel, ...celTuning } = effects.cel;
  const { enabled: bloom, ...bloomTuning } = effects.bloom;
  const { enabled: bakedLighting, ...bakedLightingTuning } = effects.bakedLighting;
  return {
    ...rendering, cel, bloom, celTuning: { ...celTuning, view: 0 }, bloomTuning,
    ortonTuning: effects.orton, vignetteTuning: effects.vignette, bakedLighting, bakedLightingTuning,
    attributes: { ...worldFxDefaults, ...attributes },
  };
}

export function activePostEffects(settings: RenderSettings) {
  const { celTuning, ortonTuning, vignetteTuning } = settings;
  const bloom = settings.cel && settings.bloom;
  const finalPreview = settings.cel && celTuning.view === 0;
  return {
    bloom,
    orton: bloom && celTuning.view === 0 && ortonTuning.enabled && ortonTuning.opacity > 0 ? ortonTuning : undefined,
    vignette: finalPreview && vignetteTuning.enabled && vignetteTuning.strength > 0 ? vignetteTuning : undefined,
  };
}

export function toRenderPreset(settings: RenderSettings): RenderPreset {
  const { fps, dpr, cel, bloom, celTuning, bloomTuning, ortonTuning, vignetteTuning,
    bakedLighting, bakedLightingTuning, attributes } = settings;
  const { view: _preview, ...celValues } = celTuning;
  return {
    rendering: { fps, dpr },
    effects: {
      cel: { enabled: cel, ...celValues },
      bloom: { enabled: bloom, ...bloomTuning },
      orton: ortonTuning,
      vignette: vignetteTuning,
      bakedLighting: { enabled: bakedLighting, ...bakedLightingTuning },
    },
    attributes: { ...attributes },
  };
}
