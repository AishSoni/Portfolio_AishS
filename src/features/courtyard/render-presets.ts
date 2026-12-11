import type { RailSnapMargins } from "./rail/rail-constants";
import type {
  bloomRanges, celRanges, fpsLocks, inkRanges, ortonRanges, presetNames,
} from "./render-preset-constants";

export type FpsLock = (typeof fpsLocks)[number];
export type PresetName = (typeof presetNames)[number];

type CelValues = Record<(typeof celRanges | typeof inkRanges)[number][0], number> & { inkTint: string };
export type CelTuning = Readonly<CelValues & { view: number }>;
export type BloomTuning = Readonly<Record<(typeof bloomRanges)[number][0], number> & { tint: string }>;
export type BakedLightingTuning = Readonly<{ lampGain: number }>;
export type OrtonTuning = Readonly<Record<(typeof ortonRanges)[number][0], number> & { enabled: boolean }>;

export type RenderSettings = {
  fps: FpsLock;
  dpr: number;
  speed: number;
  verticalFov: number | null;
  snapMargins: RailSnapMargins;
  cel: boolean;
  bloom: boolean;
  bakedLighting: boolean;
  bakedLightingTuning: BakedLightingTuning;
  celTuning: CelTuning;
  bloomTuning: BloomTuning;
  ortonTuning: OrtonTuning;
};

export type RenderPreset = {
  rendering: Pick<RenderSettings, "fps" | "dpr">;
  camera: Pick<RenderSettings, "speed" | "verticalFov" | "snapMargins">;
  effects: {
    cel: CelValues & { enabled: boolean };
    bloom: BloomTuning & { enabled: boolean };
    orton: OrtonTuning;
    bakedLighting: BakedLightingTuning & { enabled: boolean };
  };
};
export type RenderPresets = Record<PresetName, RenderPreset>;

export function loadRenderSettings({ rendering, camera, effects }: RenderPreset): RenderSettings {
  const { enabled: cel, ...celTuning } = effects.cel;
  const { enabled: bloom, ...bloomTuning } = effects.bloom;
  const { enabled: bakedLighting, ...bakedLightingTuning } = effects.bakedLighting;
  return {
    ...rendering, ...camera, cel, bloom, celTuning: { ...celTuning, view: 0 }, bloomTuning,
    ortonTuning: effects.orton, bakedLighting, bakedLightingTuning,
  };
}

export function activePostEffects(settings: RenderSettings) {
  const { celTuning, ortonTuning } = settings;
  const bloom = settings.cel && settings.bloom;
  return {
    bloom,
    orton: bloom && celTuning.view === 0 && ortonTuning.enabled && ortonTuning.opacity > 0 ? ortonTuning : undefined,
  };
}

export function toRenderPreset(settings: RenderSettings): RenderPreset {
  const { fps, dpr, speed, verticalFov, snapMargins, cel, bloom, celTuning, bloomTuning, ortonTuning,
    bakedLighting, bakedLightingTuning } = settings;
  const { view: _preview, ...celValues } = celTuning;
  return {
    rendering: { fps, dpr },
    camera: { speed, verticalFov, snapMargins },
    effects: {
      cel: { enabled: cel, ...celValues },
      bloom: { enabled: bloom, ...bloomTuning },
      orton: ortonTuning,
      bakedLighting: { enabled: bakedLighting, ...bakedLightingTuning },
    },
  };
}
