export const fpsLocks = [24, 30, 60, 72, 90, 120, 144, "auto"] as const;
export const presetNames = ["Desktop", "Mobile"] as const;

export const autoFpsRange = {
  Desktop: { min: 45, max: 72 },
  Mobile: { min: 30, max: 60 },
} as const;

export const presetLimits = {
  dpr: { min: 0.5, max: 3, step: 0.1 },
} as const;

export const celPreviewModes = [
  "Final", "Surface normals", "View depth", "Ink mask", "Silhouette mask",
  "Crease mask", "Cel bands", "Emission mask", "Bloom only",
] as const;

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

export const bakedLightmapResolution = 512;
export const bakedLightingRanges = [
  ["lampGain", "Lamp spill", 0, 1, 0.01],
  ["aoStrength", "AO strength", 0, 1.25, 0.01],
] as const satisfies readonly TuningRange[];
export const defaultBakedLighting = { enabled: false, lampGain: 0.18, aoStrength: 0.27 } as const;

export const ortonRadiusLimit = 64;
export const ortonRanges = [
  ["radius", "Blur radius (buffer px)", 2, ortonRadiusLimit, 1],
  ["opacity", "Lighten opacity (%)", 0, 100, 1],
] as const satisfies readonly TuningRange[];

export const defaultOrtonTuning = {
  enabled: false,
  radius: 16,
  opacity: 45,
} as const;

export const vignetteRanges = [
  ["strength", "Strength", 0, 1, 0.01],
  ["radius", "Clear radius", 0, 1, 0.01],
  ["softness", "Edge softness", 0.01, 1, 0.01],
] as const satisfies readonly TuningRange[];

export const defaultVignetteTuning = {
  enabled: false,
  strength: 0.45,
  radius: 0.65,
  softness: 0.45,
} as const;

// Scene-specific world effects stored under `attributes` in the graphics presets.
export const worldFxRanges = [
  ["screenSpill", "Screen spill", 0, 1.5, 0.01],
  ["screenSpillRadius", "Spill radius", 0.4, 3, 0.05],
  ["dappleStrength", "Dapple strength", 0, 1, 0.01],
  ["dappleScale", "Dapple scale", 1, 5, 0.05],
  ["dappleRadius", "Dapple radius", 3, 14, 0.5],
  ["foliageTip", "Foliage warm tips", 0, 1, 0.01],
  ["windStrength", "Wind", 0, 0.12, 0.002],
  ["glassStrength", "Glass veil", 0, 1.2, 0.01],
  ["glassHighlight", "Glass highlight", 0, 1.2, 0.01],
  ["glassEdge", "Glass dark edge", 0, 1, 0.01],
  ["scanlineIntensity", "Scanline intensity", 0, 2, 0.01],
  ["scanlineDensity", "Scanline density", 0.25, 2, 0.05],
  ["petalAmount", "Drifting petals", 0, 1, 0.01],
] as const satisfies readonly TuningRange[];

export type WorldFxKey = (typeof worldFxRanges)[number][0];
export type WorldFxSettings = Record<WorldFxKey, number>;

export const worldFxDefaults: WorldFxSettings = {
  screenSpill: 0.55,
  screenSpillRadius: 1.35,
  dappleStrength: 0.55,
  dappleScale: 2.4,
  dappleRadius: 8.5,
  foliageTip: 0.65,
  windStrength: 0.045,
  glassStrength: 0.6,
  glassHighlight: 0.5,
  glassEdge: 0.35,
  scanlineIntensity: 1,
  scanlineDensity: 1,
  petalAmount: 0.8,
};
