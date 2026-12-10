import type { bloomRanges, celRanges, fpsLocks, inkRanges, presetNames } from "./render-preset-constants";

export type FpsLock = (typeof fpsLocks)[number];
export type PresetName = (typeof presetNames)[number];

type CelValues = Record<(typeof celRanges | typeof inkRanges)[number][0], number> & { inkTint: string };
export type CelTuning = Readonly<CelValues & { view: number }>;
export type BloomTuning = Readonly<Record<(typeof bloomRanges)[number][0], number> & { tint: string }>;

export type RenderSettings = {
  fps: FpsLock;
  dpr: number;
  speed: number;
  verticalFov: number | null;
  cel: boolean;
  bloom: boolean;
  celTuning: CelTuning;
  bloomTuning: BloomTuning;
};

export type RenderPreset = {
  rendering: Pick<RenderSettings, "fps" | "dpr">;
  camera: Pick<RenderSettings, "speed" | "verticalFov">;
  effects: {
    cel: CelValues & { enabled: boolean };
    bloom: BloomTuning & { enabled: boolean };
  };
};
export type RenderPresets = Record<PresetName, RenderPreset>;

export function loadRenderSettings({ rendering, camera, effects }: RenderPreset): RenderSettings {
  const { enabled: cel, ...celTuning } = effects.cel;
  const { enabled: bloom, ...bloomTuning } = effects.bloom;
  return { ...rendering, ...camera, cel, bloom, celTuning: { ...celTuning, view: 0 }, bloomTuning };
}

export function toRenderPreset(settings: RenderSettings): RenderPreset {
  const { fps, dpr, speed, verticalFov, cel, bloom, celTuning, bloomTuning } = settings;
  const { view: _preview, ...celValues } = celTuning;
  return {
    rendering: { fps, dpr },
    camera: { speed, verticalFov },
    effects: { cel: { enabled: cel, ...celValues }, bloom: { enabled: bloom, ...bloomTuning } },
  };
}
