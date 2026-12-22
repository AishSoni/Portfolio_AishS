import type { TuningRange } from "./render-preset-constants";
import type { PresetName } from "./render-presets";

export const kioskEffectRanges = [
  ["iridescenceIntensity", "Iridescence intensity", 0, 2.5, 0.05],
  ["aoeRadius", "Effect radius", 0.35, 2.5, 0.05],
  ["persistence", "Persistence", 0.2, 3, 0.1],
  ["inertia", "Fluid drift", 0, 1, 0.05],
  ["pixelSize", "Pixel size", 6, 32, 1],
  ["pixelScatter", "Pixel scatter", 0, 2.5, 0.05],
  ["pixelSubdivision", "Pixel subdivision", 0, 0.85, 0.05],
] as const satisfies readonly TuningRange[];

export type KioskEffect = Record<(typeof kioskEffectRanges)[number][0], number>;
export type KioskPresets = Record<PresetName, KioskEffect>;
