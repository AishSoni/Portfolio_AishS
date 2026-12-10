export const fpsLocks = [24, 30, 60, 72, 90, 120, 144] as const;
export type FpsLock = (typeof fpsLocks)[number];
export const presetNames = ["Desktop", "Mobile"] as const;
export type PresetName = (typeof presetNames)[number];

export type TuningRange<K extends string = string> =
  readonly [key: K, label: string, min: number, max: number, step: number];

export const celRanges = [
  ["strength", "Cel strength", 0, 1, 0.01],
  ["bands", "Bands", 2, 16, 1],
  ["bandThreshold", "Band threshold", 0, 1, 0.005],
  ["bandSoftness", "Band softness", 0.005, 0.5, 0.005],
  ["saturation", "Saturation", 0, 2, 0.01],
  ["aoStrength", "Ambient occlusion", 0, 2, 0.01],
  ["rimStrength", "Rim light", 0, 0.6, 0.01],
] as const satisfies readonly TuningRange[];

export const inkRanges = [
  ["inkDensity", "Ink density", 0, 1, 0.01],
  ["inkLight", "Scene color in ink", 0, 1, 0.01],
  ["silhouetteWidth", "Silhouette width (px)", 0, 4, 0.05],
  ["silhouetteStrength", "Coverage edge strength", 0, 1, 0.01],
  ["depthThreshold", "Depth edge threshold", 0, 0.25, 0.001],
  ["depthSoftness", "Depth edge softness", 0.001, 0.3, 0.001],
  ["creaseWidth", "Crease width (px)", 0, 4, 0.05],
  ["creaseStrength", "Crease strength", 0, 1, 0.01],
  ["creaseThreshold", "Crease threshold", 0, 1, 0.01],
  ["creaseSoftness", "Crease softness", 0.01, 0.6, 0.01],
  ["wobble", "Ink wobble", 0, 2, 0.01],
] as const satisfies readonly TuningRange[];

export const bloomRanges = [
  ["intensity", "Intensity", 0, 3, 0.01],
  ["threshold", "Emission threshold", 0, 1, 0.01],
  ["knee", "Threshold softness", 0, 1, 0.01],
  ["size", "Size", 0, 5, 0.05],
] as const satisfies readonly TuningRange[];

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
